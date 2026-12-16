import {describe,expect,it} from "vitest";
import type {RaceEvent} from "../src/domain";
import {filterSchedule} from "../src/schedule-display";
const event=(id:string,date:string,type:RaceEvent["type"]="practice",status:RaceEvent["status"]="scheduled"):RaceEvent=>({id,date,type,title:id,status,start_time:null,end_time:null,notes:"",points_multiplier:1});
const events=[event("next","2027-04-11"),event("past","2026-12-15"),event("today","2026-12-16","points"),event("cancelled","2026-12-17","practice","cancelled")];
describe("public schedule",()=>{
 it("includes today and future seasons in chronological order",()=>expect(filterSchedule(events,"all","2026-12-16").map(e=>e.id)).toEqual(["today","cancelled","next"]));
 it("keeps past dates in a full season and honors event type filters",()=>expect(filterSchedule(events,"practice").map(e=>e.id)).toEqual(["past","cancelled","next"]));
 it("honors event filters in upcoming view",()=>expect(filterSchedule(events,"points","2026-12-16").map(e=>e.id)).toEqual(["today"]));
});
