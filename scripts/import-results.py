#!/usr/bin/env python3
"""Read downloaded ELKT XLSX workbooks; generate private, repeat-safe D1 SQL and an audit.
Requires openpyxl. No credentials, spreadsheet edits, or remote database writes.
"""
import argparse
import datetime
import hashlib
import json
import re
from pathlib import Path
from openpyxl import load_workbook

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

def formula_count(formula):
    # Google exports ARRAY_CONSTRAIN with an optional namespace.
    m = re.search(r"ARRAY_CONSTRAIN\s*\(.*?,\s*(\d+)\s*,\s*1\s*\)", str(formula), re.I)
    return int(m.group(1)) if m else None

def convert(year, path, statements, audit):
    values = load_workbook(path, data_only=True)
    formulas = load_workbook(path, data_only=False)
    expected = 10 if year == 2022 else 11
    statements.append(insert("seasons", ["year"], year))
    for ws in values:
        header = [display(c.value).strip() for c in ws[1]]
        if len(header) < 3 or header[:2] != ["#", "Name"] or "Total" not in header:
            continue
        total_col = header.index("Total")+1
        name = ws.title.strip()
        class_id = stable("class", name.casefold())
        counts = set()
        rows = []
        for row in range(2, ws.max_row+1):
            driver = ws.cell(row, 2).value
            if driver is None or not str(driver).strip():
                continue
            formula = formulas[ws.title].cell(row,total_col).value
            if isinstance(formula,str) and formula.startswith("="):
                n = formula_count(formula)
                if n is None:
                    audit["warnings"].append(f"{year} {name} row {row}: unrecognized total formula")
                else:
                    counts.add(n)
            rows.append(row)
        if len(counts)>1 or (counts and counts != {expected}):
            raise ValueError(f"{year} {name}: unexpected scoring rules {counts}")
        if not counts:
            audit["warnings"].append(f"{year} {name}: no recognizable formulas; manually verify best {expected}")
        statements.extend([
            insert("classes", ["id","name"], class_id,name),
            insert("season_classes", ["year","class_id","scores_counted","historical","published"], year,class_id,expected,1,0)
        ])
        round_ids=[]
        for col in range(3,total_col):
            label=header[col-1]
            if not label:
                label=f"Round {col-2}"
                audit["warnings"].append(f"{year} {name} column {col}: empty cached header; label substituted")
            rid=stable("round",year,ws.title,col)
            round_ids.append(rid)
            statements.append(insert("scoring_rounds",["id","year","class_id","ordinal","label"],rid,year,class_id,col-2,label))
        for row in rows:
            eid=stable("entry",year,ws.title,row)
            driver=str(ws.cell(row,2).value).strip()
            total=ws.cell(row,total_col).value
            published=integer(total)
            statements.extend([
                insert("drivers",["id","name"],eid,driver),
                insert("season_entries",["id","year","class_id","driver_id","kart_number","source_row","published_total","published_total_raw"],eid,year,class_id,eid,display(ws.cell(row,1).value),row,published,display(total) or None)
            ])
            scores=[]
            for col,rid in enumerate(round_ids,3):
                v=ws.cell(row,col).value
                if v is None or v=="":
                    continue
                p=integer(v)
                if p is not None:
                    scores.append(p)
                else:
                    audit["markers"]+=1
                statements.append(insert("scoring_cells",["round_id","entry_id","points","raw"],rid,eid,p,display(v)))
                audit["cells"]+=1
            calculated=sum(sorted(scores,reverse=True)[:expected])
            if published is None or calculated!=published:
                audit["warnings"].append(f"{year} {name} row {row}: published {display(total)!r}; calculated {calculated}")
            audit["entries"]+=1
        audit["classes"]+=1

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("workbooks",nargs="+",help="YEAR=path.xlsx")
    parser.add_argument("--output",type=Path,default=Path("results-import.local"))
    args=parser.parse_args()
    statements=[]
    audit={"classes":0,"entries":0,"cells":0,"markers":0,"warnings":[]}
    years=set()
    for spec in args.workbooks:
        y,path=spec.split("=",1)
        year=int(y)
        if year not in range(2022,2027) or year in years:
            raise ValueError("Supply each year 2022–2026 at most once")
        years.add(year)
        convert(year,path,statements,audit)
    if not audit["classes"] or not audit["entries"]:
        raise ValueError("No results found; check workbook format")
    args.output.mkdir(parents=True,exist_ok=True)
    (args.output/"results.sql").write_text("\n".join(statements)+"\n",encoding="utf-8")
    (args.output/"audit.json").write_text(json.dumps(audit,indent=2),encoding="utf-8")
    print(json.dumps({k:v for k,v in audit.items() if k!="warnings"}))
    print(f"{len(audit['warnings'])} warnings; review audit.json before importing or publishing.")

if __name__=="__main__":
    main()
