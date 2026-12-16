import {describe,expect,it} from "vitest";
import {defaultClassYear,emptyClassSpecs,hasClassSpecs,readClassSpecs,validateClassSpecs} from "../src/class-specs";
describe("class specifications",()=>{
 it("validates and trims fields without inventing missing requirements",()=>{
  expect(validateClassSpecs({age:" 15+ years ",weight:"365 lbs"})).toEqual({...emptyClassSpecs(),age:"15+ years",weight:"365 lbs"});
  expect(hasClassSpecs(emptyClassSpecs())).toBe(false);
  expect(hasClassSpecs(readClassSpecs('{"cycle":"4-cycle"}'))).toBe(true);
 });
 it("rejects invalid or oversized fields",()=>{
  expect(validateClassSpecs({age:15})).toBeNull();
  expect(validateClassSpecs({notes:"x".repeat(2001)})).toBeNull();
  expect(validateClassSpecs({private_note:"secret"})).toBeNull();
  expect(readClassSpecs("invalid json")).toEqual(emptyClassSpecs());
 });
 it("selects the current or most recent past season and allows upcoming seasons",()=>{
  expect(defaultClassYear([2027,2026,2025],2026)).toBe(2026);
  expect(defaultClassYear([2025,2024],2026)).toBe(2025);
  expect(defaultClassYear([2028,2027],2026)).toBe(2027);
 });
});
