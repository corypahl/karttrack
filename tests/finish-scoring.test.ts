import {describe,expect,it} from "vitest";
import {DEFAULT_FINISH_RULES as rules,finishPoints,validateFinishRules,buildFinishChanges} from "../src/finish-scoring";
describe("finishing position scoring",()=>{
 it("adds the entry bonus before applying double points",()=>{
  expect(finishPoints(rules,1,5,1)).toBe(205);
  expect(finishPoints(rules,2,5,2)).toBe(360);
  expect(finishPoints({basePoints:[100],entryBonus:2},1,3,2)).toBe(212);
 });
 it("requires a valid position, entry count and multiplier",()=>{
  expect(finishPoints(rules,18,18,1)).toBeNull();
  expect(finishPoints(rules,3,2,1)).toBeNull();
  expect(finishPoints(rules,1,2,3)).toBeNull();
  expect(finishPoints(rules,1,0,1)).toBeNull();
 });
 it("supports explicit overrides and never changes unselected drivers",()=>{
  expect(buildFinishChanges([{entryId:"a",override:""},{entryId:"",override:""},{entryId:"b",override:"0"}],rules,3,2,"race")).toEqual([{entry_id:"a",event_id:"race",value:"406"},{entry_id:"b",event_id:"race",value:"0"}]);
  expect(buildFinishChanges([{entryId:"a",override:""},{entryId:"a",override:""}],rules,2,1,"race")).toBeNull();
  expect(buildFinishChanges([{entryId:"a",override:"1.5"}],rules,1,1,"race")).toBeNull();
 });
 it("allows a manual award when a position is not configured",()=>{
  const short={basePoints:[200],entryBonus:1};
  expect(buildFinishChanges([{entryId:"a",override:""},{entryId:"b",override:"45"}],short,2,1,"race")?.[1].value).toBe("45");
  expect(buildFinishChanges([{entryId:"a",override:""},{entryId:"b",override:""}],short,2,1,"race")).toBeNull();
 });
 it("rejects invalid settings",()=>{
  for(const x of [{basePoints:[],entryBonus:1},{basePoints:[1.5],entryBonus:1},{basePoints:[200],entryBonus:-1},{basePoints:[200],entryBonus:1001}])expect(validateFinishRules(x)).toBeNull();
  expect(validateFinishRules(rules)).toEqual(rules);
 });
});
