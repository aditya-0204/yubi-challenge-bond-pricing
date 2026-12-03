import { describe, expect, it } from "vitest";
import {
  act360,
  act365Fixed,
  actActIcma,
  thirty360BondBasis,
  thirtyE360,
} from "../src/server/services/dayCount.js";

describe("day-count conventions", () => {
  it("applies 30/360 Bond Basis month-end and February rules", () => {
    // Jan 31 is adjusted to 30; Feb 28 stays 28 because this is not a Feb-EOM pair:
    // (30 * (2 - 1) + (28 - 30)) / 360 = 28 / 360.
    expect(thirty360BondBasis("2023-01-31", "2023-02-28")).toBeCloseTo(28 / 360, 12);

    // Both dates are February month-ends: Feb 28 -> 30 and Feb 28 -> 30, so 0 / 360.
    expect(thirty360BondBasis("2023-02-28", "2023-02-28")).toBe(0);

    // Feb month-end start -> 30 and March 31 -> 30: (30 - 30) + 30 = 30 days.
    expect(thirty360BondBasis("2024-02-29", "2024-03-31")).toBeCloseTo(30 / 360, 12);
  });

  it("applies European 30E/360 month-end adjustment", () => {
    // Both 31 and 30 are capped at 30: (30 * 1 + 30 - 30) / 360 = 30 / 360.
    expect(thirtyE360("2023-01-31", "2023-03-31")).toBeCloseTo(60 / 360, 12);
    // 30E caps only day 31; Feb 29 remains 29: (30 + 30 - 29) / 360 = 31 / 360.
    expect(thirtyE360("2024-02-29", "2024-03-31")).toBeCloseTo(31 / 360, 12);
  });

  it("counts actual leap-year days for ACT/360 and ACT/365F", () => {
    // Feb 28 to Mar 1, 2024 contains Feb 29: 2 actual days / 360 (or / 365).
    expect(act360("2024-02-28", "2024-03-01")).toBeCloseTo(2 / 360, 12);
    expect(act365Fixed("2024-02-28", "2024-03-01")).toBeCloseTo(2 / 365, 12);
    // The same dates in a non-leap year contain only one actual day.
    expect(act360("2023-02-28", "2023-03-01")).toBeCloseTo(1 / 360, 12);
  });

  it("calculates ACT/ACT ICMA using the coupon period and frequency", () => {
    // Jan 1 to Jul 1, 2024 is 182 days; full semiannual coupon fraction = 182 / (182 * 2) = 0.5.
    expect(actActIcma("2024-01-01", "2024-07-01", "2024-01-01", "2024-07-01", 2)).toBe(0.5);
    // Feb 1 to Jul 1 has 151 days in that 182-day coupon period: 151 / (182 * 2).
    expect(actActIcma("2024-02-01", "2024-07-01", "2024-01-01", "2024-07-01", 2)).toBeCloseTo(
      151 / (182 * 2),
      12,
    );
  });

  it("rejects invalid dates, reversed ranges, and invalid ICMA coupon periods", () => {
    expect(() => act360("2023-02-29", "2023-03-01")).toThrow(RangeError);
    expect(() => act365Fixed("2024-03-01", "2024-02-29")).toThrow(RangeError);
    expect(() => actActIcma("2024-01-01", "2024-07-01", "2024-01-01", "2024-07-01", 0)).toThrow(RangeError);
    expect(() => actActIcma("2023-12-31", "2024-01-02", "2024-01-01", "2024-07-01", 2)).toThrow(RangeError);
  });
});
