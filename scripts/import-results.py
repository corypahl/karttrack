#!/usr/bin/env python3
"""Prepare an operator-reviewed historical identity map and private SQL for migration 0004.
Requires openpyxl. This script never writes remotely and never modifies source workbooks.
"""
import argparse
import collections
import csv
import datetime
import hashlib
import json
import re
from pathlib import Path
from openpyxl import load_workbook
from openpyxl.utils.datetime import from_excel

def stable(*parts):
    return hashlib.sha256(json.dumps(parts, ensure_ascii=False).encode()).hexdigest()[:32]

def sql(value):
    if value is None:
        return "NULL"
    if isinstance(value, int):
        return str(value)
    return "'" + str(value).replace("'", "''") + "'"

def insert(table, cols, *values):
    return "INSERT OR IGNORE INTO " + table + "(" + ",".join(cols) + ") VALUES(" + ",".join(map(sql, values)) + ");"

def display(value):
    if isinstance(value, (datetime.datetime, datetime.date)):
        return value.strftime("%Y-%m-%d")
    return "" if value is None else str(value)

def integer(value):
    return int(value) if isinstance(value, (int, float)) and not isinstance(value, bool) and value >= 0 and int(value) == value else None

def norm(name):
    return " ".join(name.casefold().split())

def source_date(value, year, epoch):
    if isinstance(value, (datetime.date, datetime.datetime)):
        return display(value)
    if isinstance(value, (int, float)) and 30000 < value < 60000:
        return display(from_excel(value, epoch))
    if isinstance(value, str):
        for fmt in ("%Y-%m-%d", "%m/%d/%Y", "%m/%d/%y", "%m/%d"):
            try:
                d = datetime.datetime.strptime(value.strip(), fmt)
                return (d.replace(year=year) if fmt == "%m/%d" else d).strftime("%Y-%m-%d")
            except ValueError:
                pass
    return None

def load(year, path, audit):
    workbook = load_workbook(path, data_only=True)
    result = []
    for ws in workbook:
        header = [c.value for c in ws[1]]
        if header[:2] != ["#", "Name"] or "Total" not in header:
            continue
        total_col = header.index("Total")+1
        if total_col != (15 if year == 2022 else 16):
            raise ValueError(f"{year} {ws.title}: unexpected scoring column count")
        name = ws.title.strip()
        cid = stable("class", name.casefold())
        group = {"year":year,"class":name,"class_id":cid,"count":10 if year==2022 else 11,"rounds":[],"entries":[]}
        for col in range(3,total_col):
            value=header[col-1]
            label=display(value) or f"Round {col-2}"
            date=source_date(value,year,workbook.epoch)
            if date and not date.startswith(str(year)+"-"):
                audit["warnings"].append(f"{year} {name} round {col-2}: source date {date} is outside season")
                date=None
            group["rounds"].append({"id":stable("round",year,ws.title,col),"ordinal":col-2,"label":label,"date":date})
        for row in range(2,ws.max_row+1):
            driver=ws.cell(row,2).value
            if driver is None or not str(driver).strip():
                continue
            total=ws.cell(row,total_col).value
            entry={"entry_id":stable("entry",year,ws.title,row),"year":year,"class":name,"class_id":cid,"source_row":row,"name":str(driver).strip(),"kart":display(ws.cell(row,1).value),"total":integer(total),"raw_total":display(total) or None,"scores":[]}
            for col,round_ in enumerate(group["rounds"],3):
                v=ws.cell(row,col).value
                if v is None or v=="":
                    continue
                points=integer(v)
                entry["scores"].append((round_["id"],points,display(v)))
                if points is None and isinstance(v,str) and v.isdigit():
                    audit["warnings"].append(f"{year} {name} row {row} column {col}: numeric text preserved as text")
            calculated=sum(sorted((p for _,p,_ in entry["scores"] if p is not None),reverse=True)[:group["count"]])
            if entry["total"]!=calculated:
                audit["warnings"].append(f"{year} {name} row {row}: published {entry['raw_total']!r}; calculated {calculated}")
            group["entries"].append(entry)
        result.append(group)
    return result

def review_rows(groups):
    entries=[e for g in groups for e in g["entries"]]
    repeats=collections.Counter((e["year"],e["class_id"],norm(e["name"])) for e in entries)
    ambiguous={name for (_,_,name),n in repeats.items() if n>1}
    name_count=collections.Counter(norm(e["name"]) for e in entries)
    rows=[]
    for e in sorted(entries,key=lambda e:(norm(e["name"]),e["year"],e["class"],e["source_row"])):
        normalized=norm(e["name"])
        proposed=stable("driver-name",normalized) if normalized not in ambiguous else stable("driver-entry",e["entry_id"])
        rows.append({"entry_id":e["entry_id"],"year":e["year"],"class":e["class"],"source_row":e["source_row"],"name":e["name"],"kart":e["kart"],"driver_id":proposed,"review_note":"SAME-CLASS COLLISION: review separately" if normalized in ambiguous else "Exact normalized-name candidate: confirm identity" if name_count[normalized]>1 else "Single source row"})
    return rows

def approved_map(path, entries):
    with path.open(encoding="utf-8-sig",newline="") as f:
        rows=list(csv.DictReader(f))
    by_id={}
    seen=set()
    for row in rows:
        eid=row.get("entry_id","")
        driver=row.get("driver_id","").strip()
        if eid in by_id or eid not in entries or not re.fullmatch(r"[A-Za-z0-9_-]{1,80}",driver):
            raise ValueError("Identity map contains invalid or duplicate entry/driver ID")
        entry=entries[eid]
        if any(row.get(k)!=str(entry[k]) for k in ("year","class","source_row","name","kart")):
            raise ValueError(f"Identity map does not match source row {eid}")
        unique=(entry["year"],entry["class_id"],driver)
        if unique in seen:
            raise ValueError(f"Two rows map to the same driver in {entry['year']} {entry['class']}")
        seen.add(unique)
        by_id[eid]=driver
    if set(by_id)!=set(entries):
        raise ValueError("Identity map is missing source rows")
    return by_id

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("workbooks",nargs="+",help="YEAR=path.xlsx")
    parser.add_argument("--output",type=Path,default=Path("results-import.local"))
    parser.add_argument("--identity-map",type=Path,help="Reviewed driver-review.csv; identical IDs mean the same person")
    parser.add_argument("--approve-identities",action="store_true",help="Explicitly confirm all identity assignments were reviewed")
    args=parser.parse_args()
    audit={"warnings":[]}
    groups=[]
    years=set()
    batch_ids={}
    for spec in args.workbooks:
        y,p=spec.split("=",1)
        year=int(y)
        if year not in range(2022,2027) or year in years:
            raise ValueError("Supply each year 2022–2026 at most once")
        years.add(year)
        path=Path(p)
        batch_ids[year]=stable("import",year,hashlib.sha256(path.read_bytes()).hexdigest())
        groups.extend(load(year,path,audit))
    entries={e["entry_id"]:e for g in groups for e in g["entries"]}
    if not groups or not entries:
        raise ValueError("No results found")
    args.output.mkdir(parents=True,exist_ok=True)
    rows=review_rows(groups)
    review_path=args.output/"driver-review.csv"
    if not args.identity_map:
        with review_path.open("w",encoding="utf-8-sig",newline="") as f:
            writer=csv.DictWriter(f,fieldnames=list(rows[0]))
            writer.writeheader()
            writer.writerows(rows)
    audit.update({"classes":len(groups),"entries":len(entries),"cells":sum(len(e["scores"]) for e in entries.values()),"proposed_drivers":len({r["driver_id"] for r in rows})})
    (args.output/"audit.json").write_text(json.dumps(audit,indent=2),encoding="utf-8")
    if not args.identity_map or not args.approve_identities:
        print("Review driver-review.csv and audit.json. SQL is not generated until --identity-map and --approve-identities are supplied.")
        return
    identities=approved_map(args.identity_map,entries)
    by_driver=collections.defaultdict(list)
    for eid,did in identities.items():
        by_driver[did].append(entries[eid])
    statements=[]
    for year,bid in batch_ids.items():
        statements.extend([insert("seasons",["year"],year),insert("import_batches",["id","source"],bid,f"{year} Race Results")])
    for did,records in sorted(by_driver.items()):
        preferred=max(records,key=lambda e:(e["year"],-e["source_row"]))["name"]
        statements.append(insert("drivers",["id","name"],did,preferred))
        for alias in sorted({e["name"] for e in records}-{preferred}):
            statements.append(insert("driver_aliases",["driver_id","alias"],did,alias))
    for g in groups:
        year,cid=g["year"],g["class_id"]
        statements.extend([insert("classes",["id","name"],cid,g["class"]),insert("season_classes",["year","class_id","scores_counted","historical","published"],year,cid,g["count"],1,0)])
        date_counts=collections.Counter(r["date"] for r in g["rounds"])
        for r in g["rounds"]:
            # Only link to a single matching scheduled points event; preserve the source label regardless.
            if r["date"] and date_counts[r["date"]]==1:
                date=sql(r["date"])
                event=f"(SELECT CASE WHEN COUNT(*)=1 THEN MIN(id) ELSE NULL END FROM events WHERE date={date} AND type='points' AND status='scheduled')"
            else:
                event="NULL"
            fields=[r["id"],year,cid,r["ordinal"],r["label"]]
            statements.append("INSERT OR IGNORE INTO scoring_rounds(id,year,class_id,ordinal,label,event_id) VALUES("+",".join(map(sql,fields))+","+event+");")
        for e in g["entries"]:
            statements.append(insert("season_entries",["id","year","class_id","driver_id","kart_number","source_row","published_total","published_total_raw","source_name","import_batch_id"],e["entry_id"],year,cid,identities[e["entry_id"]],e["kart"],e["source_row"],e["total"],e["raw_total"],e["name"],batch_ids[year]))
            for rid,p,raw in e["scores"]:
                statements.append(insert("race_results",["round_id","entry_id","points","raw"],rid,e["entry_id"],p,raw))
    (args.output/"results.sql").write_text("\n".join(statements)+"\n",encoding="utf-8")
    audit["approved_drivers"]=len(by_driver)
    (args.output/"audit.json").write_text(json.dumps(audit,indent=2),encoding="utf-8")
    print(json.dumps({k:v for k,v in audit.items() if k!="warnings"}))
    print("Review local D1 import and published totals before remote import. No classes are published by this script.")

if __name__=="__main__":
    main()
