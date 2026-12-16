import {describe,expect,it} from "vitest";
import {findAvailableDrivers,hasMatchingName,type DirectoryDriver} from "../src/driver-registration";
const drivers:DirectoryDriver[]=[{id:"a",name:"Alex Smith",entries:2,last_year:2026,aliases:["A Smith"]},{id:"b",name:"Sam Jones",entries:1,last_year:2025,aliases:[]}];
describe("finish driver lookup",()=>{
 it("finds names and aliases, ignoring case and repeated whitespace",()=>{
  expect(findAvailableDrivers(drivers,new Set()," a  smith ").map(d=>d.id)).toEqual(["a"]);
  expect(findAvailableDrivers(drivers,new Set(),"SAM").map(d=>d.id)).toEqual(["b"]);
 });
 it("excludes existing class entries but still detects duplicate names",()=>{
  expect(findAvailableDrivers(drivers,new Set(["a"]),"Alex")).toEqual([]);
  expect(hasMatchingName(drivers,"alex  smith")).toBe(true);
  expect(hasMatchingName(drivers,"Other Person")).toBe(false);
 });
});
