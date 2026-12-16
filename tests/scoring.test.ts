import {describe,expect,it} from "vitest";
import {standings,parseScore,type Entry,type Round,type Cell} from "../src/scoring";
const entry:Entry={id:"e",name:"Driver",kart_number:"7",source_row:2,published_total:99,published_total_raw:"99"};
const rounds:Round[]=[{id:"a",ordinal:1,label:"1"},{id:"b",ordinal:2,label:"2"},{id:"c",ordinal:3,label:"3"},{id:"d",ordinal:4,label:"4"}];
const cells:Cell[]=[{round_id:"a",entry_id:"e",points:10,raw:"10"},{round_id:"b",entry_id:"e",points:20,raw:"20"},{round_id:"c",entry_id:"e",points:0,raw:"0"},{round_id:"d",entry_id:"e",points:null,raw:"DNS"}];
describe("standings",()=>{
 it("counts highest awarded scores, preserves zero and markers, and identifies drops",()=>{const s=standings([entry],rounds,cells,2,false)[0];expect(s.total).toBe(30);expect(s.dropped).toEqual(["c"]);expect(s.scores.d.raw).toBe("DNS")});
 it("counts every numeric score when Count All Races is selected",()=>{const s=standings([entry],rounds,cells,0,false)[0];expect(s.total).toBe(30);expect(s.dropped).toEqual([])});
 it("preserves the historical published total while reporting the calculated total",()=>{const s=standings([entry],rounds,cells,2,true)[0];expect(s.total).toBe(99);expect(s.calculated).toBe(30)});
 it("shares rank for ties without inventing a tiebreaker",()=>expect(standings([entry,{...entry,id:"f"}],rounds,[],2,true).map(e=>e.rank)).toEqual([1,1]));
 it("validates numeric points and status markers",()=>{expect(parseScore(0)).toEqual({points:0,raw:"0"});expect(parseScore("DNF")).toEqual({points:null,raw:"DNF"});expect(parseScore(-1)).toBeNull();expect(parseScore("12")).toBeNull()});
});
