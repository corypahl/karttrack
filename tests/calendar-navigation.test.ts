import {describe,expect,it} from "vitest";
import {shiftCalendarMonth} from "../src/calendar-navigation";
describe("calendar month navigation",()=>{
 it("crosses year boundaries in both directions",()=>{
  expect(shiftCalendarMonth(2026,11,1)).toEqual({year:2027,month:0});
  expect(shiftCalendarMonth(2027,0,-1)).toEqual({year:2026,month:11});
 });
 it("moves normally within a year and respects supported endpoints",()=>{
  expect(shiftCalendarMonth(2026,5,1)).toEqual({year:2026,month:6});
  expect(shiftCalendarMonth(2000,0,-1)).toEqual({year:2000,month:0});
  expect(shiftCalendarMonth(2099,11,1)).toEqual({year:2099,month:11});
 });
});
