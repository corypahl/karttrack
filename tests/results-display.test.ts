import {describe,expect,it} from "vitest";
import {displayPoints,displayKart} from "../src/results-display";
describe("integer results display",()=>{
  it("displays numeric spreadsheet strings and totals without decimals",()=>{
    for(const v of [125,"125.0","125.000","125"])expect(displayPoints(v)).toBe("125");
    expect(displayPoints(0)).toBe("0");
    expect(displayPoints("0.00")).toBe("0");
    expect(displayPoints("125.6")).toBe("126");
  });
  it("preserves statuses and distinguishes missing values from zero",()=>{
    for(const v of ["DNF","DNS","DQ","DSQ","N/A"])expect(displayPoints(v)).toBe(v);
    expect(displayPoints(null)).toBe("—");
    expect(displayPoints(undefined,"")).toBe("");
    expect(displayPoints("","")).toBe("");
  });
  it("preserves kart identifiers while removing spreadsheet decimal zeroes",()=>{
    expect(displayKart("07.0")).toBe("07");
    expect(displayKart("12A")).toBe("12A");
    expect(displayKart("12.5")).toBe("12.5");
    expect(displayKart("")).toBe("");
  });
});
