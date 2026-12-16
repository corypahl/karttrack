import {useEffect,useState} from "react";
import type {Group,ResultsData} from "./scoring";
import {displayPoints,displayKart} from "./results-display";
import {PublicHero} from "./PublicHero";
import {trackImages} from "./public-design";
async function request<T>(url:string):Promise<T>{
 const res=await fetch(url);
 if(!res.ok)throw Error("Results temporarily unavailable.");
 return res.json() as Promise<T>;
}
function Table({data,admin}:{data:ResultsData;admin:boolean}){
  return <div className="results-scroll"><table className="results-table"><thead><tr><th>Rank</th><th>Kart</th><th>Driver</th>{data.rounds.map(r=><th key={r.id}>{r.label}</th>)}<th>Total</th>{admin&&!!data.group.historical&&<th>Calculated</th>}</tr></thead><tbody>{data.entries.map(e=><tr key={e.id}><td>{e.rank}</td><td>{displayKart(e.kart_number)}</td><td>{e.name}</td>{data.rounds.map(r=><td key={r.id} className={e.dropped.includes(r.id)?"dropped":""}>{displayPoints(e.scores[r.id]?.raw)}</td>)}<td><strong>{displayPoints(data.group.historical?e.published_total_raw??e.total:e.total)}</strong></td>{admin&&!!data.group.historical&&<td>{displayPoints(e.calculated)}{e.published_total!==null&&e.calculated!==e.published_total?" ⚠":""}</td>}</tr>)}</tbody></table>{!data.entries.length&&<p>No drivers entered.</p>}</div>;
}
export default function Results(){
 const [groups,setGroups]=useState<Group[]>([]),[year,setYear]=useState(0),[classId,setClassId]=useState(""),[data,setData]=useState<ResultsData|null>(null),[error,setError]=useState(""),[loading,setLoading]=useState(true);
 useEffect(()=>{let active=true;request<Group[]>("/api/results").then(g=>{if(active){setGroups(g);setYear(g[0]?.year??0);setClassId(g[0]?.class_id??"")}}).catch(e=>{if(active)setError(e.message)}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[]);
 useEffect(()=>{let active=true;setData(null);if(!classId)return;setError("");request<ResultsData>("/api/results/"+year+"/"+encodeURIComponent(classId)).then(d=>{if(active)setData(d)}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[year,classId]);
 return <><PublicHero title="Race results" kicker="CHAMPIONSHIP" description="Follow the championship standings and explore past racing seasons." image={trackImages.promo}/><section className="public-results"><div className="section-head"><h2>Championship standings</h2><div className="controls"><select aria-label="Season" value={year} onChange={e=>{const y=+e.target.value;setYear(y);setClassId(groups.find(g=>g.year===y)?.class_id??"")}}>{!groups.length&&<option value={0}>No seasons</option>}{[...new Set(groups.map(g=>g.year))].map(y=><option key={y}>{y}</option>)}</select><select aria-label="Class" value={classId} onChange={e=>setClassId(e.target.value)}>{groups.filter(g=>g.year===year).map(g=><option key={g.class_id} value={g.class_id}>{g.name}</option>)}</select></div></div>{loading?<p>Loading results…</p>:error?<p role="alert">{error}</p>:!groups.length?<p>No results have been published yet. <a href="https://karttrack.com/results.html">View historical results on the existing website.</a></p>:!data?<p>Loading class…</p>:<><p>{data.group.scores_counted===0?"All race scores count.":"Best "+data.group.scores_counted+" numeric scores count. Dropped scores are crossed out."} {data.group.historical?"Historical totals reflect the published records and any subsequent corrections; ties share rank.":"Points entered are awarded values, including double points where applicable."}</p><Table data={data} admin={false}/></>}</section></>;
}
