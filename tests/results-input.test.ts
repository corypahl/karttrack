import {describe,expect,it} from "vitest";
import {parseGrid} from "../src/results-input";
const change={entry_id:"driver",event_id:"race"};
describe("grid validation",()=>{
 it("accepts whole points, zero, blank and explicit status",()=>{expect(parseGrid({changes:[{...change,value:"0"}]})?.changes[0].score?.points).toBe(0);expect(parseGrid({changes:[{...change,value:""}]})?.changes[0].score).toBeNull();expect(parseGrid({changes:[{...change,value:"dnf"}]})?.changes[0].score?.raw).toBe("DNF")});
 it("rejects malformed points and duplicate cells",()=>{for(const value of ["-1","1.5","oops",undefined,{},-1])expect(parseGrid({changes:[{...change,value}]})).toBeNull();expect(parseGrid({changes:[{...change,value:"1"},{...change,value:"2"}]})).toBeNull()});
});
