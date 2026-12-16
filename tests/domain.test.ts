import { describe, expect, it } from "vitest";
import { championshipTotal, validateEvent, validDate } from "../src/domain";
describe("domain",()=>{
 it("keeps only the configured highest awarded scores without multiplying historical scores again",()=>expect(championshipTotal([202,178,null,179,145,160,144,127,178,null,null,127,296],11)).toBe(1736));
 it("drops lower scores",()=>expect(championshipTotal([10,30,20,null],2)).toBe(50));
 it("rejects invalid dates and invalid multipliers",()=>{expect(validDate("2026-02-30")).toBe(false);expect(validateEvent({date:"2026-05-01",title:"Practice",type:"practice",start_time:null,end_time:null,notes:"",status:"scheduled",points_multiplier:2})).toBeNull()});
});
