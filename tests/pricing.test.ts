import { Decimal } from "decimal.js";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { priceBond, type ScheduledCashFlow } from "../src/server/services/pricing.js";

const annualFivePercentFlows: readonly ScheduledCashFlow[] = [
  {
    accrualStartDate: "2026-01-01",
    paymentDate: "2027-01-01",
    amount: "5",
    couponAmount: "5",
  },
  {
    accrualStartDate: "2027-01-01",
    paymentDate: "2028-01-01",
    amount: "105",
    couponAmount: "5",
  },
];

describe("bond pricing service", () => {
  it("prices a 2-year annual 5% bond at 6% yield on its issue date", () => {
    const price = priceBond({
      cashFlows: annualFivePercentFlows,
      settlementDate: "2026-01-01",
      yieldRate: "0.06",
      paymentFrequencyPerYear: 1,
      dayCountConvention: "ACT/ACT ICMA",
    });

    // Dirty = clean because accrued interest is zero on issue date:
    // 5 / 1.06 + 105 / 1.06^2 = 98.1666076...
    expect(price.dirtyPrice.toNumber()).toBeCloseTo(98.1666, 4);
    expect(price.accruedInterest.eq(0)).toBe(true);
    expect(price.cleanPrice.eq(price.dirtyPrice)).toBe(true);
  });

  it("prices a par bond on a coupon date with zero accrued interest", () => {
    const price = priceBond({
      cashFlows: annualFivePercentFlows.slice(1),
      settlementDate: "2027-01-01",
      yieldRate: "0.05",
      paymentFrequencyPerYear: 1,
      dayCountConvention: "ACT/ACT ICMA",
    });

    // The coupon paid on settlement belongs to the seller; the remaining 105 is
    // worth 105 / 1.05 = 100, with no accrued interest for the new coupon period.
    expect(price.dirtyPrice.eq(100)).toBe(true);
    expect(price.accruedInterest.eq(0)).toBe(true);
    expect(price.cleanPrice.eq(100)).toBe(true);
  });

  it("subtracts accrued coupon interest to produce the clean price", () => {
    const price = priceBond({
      cashFlows: annualFivePercentFlows,
      settlementDate: "2026-07-01",
      yieldRate: "0.06",
      paymentFrequencyPerYear: 1,
      dayCountConvention: "ACT/ACT ICMA",
    });

    // Jan 1 to Jul 1, 2026 is 181 of the 365 days in this annual coupon period:
    // accrued = 5 * 181 / 365; clean price = dirty price - accrued interest.
    expect(price.accruedInterest.toNumber()).toBeCloseTo((5 * 181) / 365, 12);
    expect(price.cleanPrice.eq(price.dirtyPrice.minus(price.accruedInterest))).toBe(true);
  });

  it("prices a zero-coupon bond", () => {
    const price = priceBond({
      cashFlows: [
        {
          accrualStartDate: "2026-01-01",
          paymentDate: "2027-01-01",
          amount: "100",
          couponAmount: "0",
        },
      ],
      settlementDate: "2026-01-01",
      yieldRate: "0.06",
      paymentFrequencyPerYear: 1,
      dayCountConvention: "ACT/ACT ICMA",
    });

    expect(price.dirtyPrice.toNumber()).toBeCloseTo(100 / 1.06, 10);
    expect(price.accruedInterest.eq(0)).toBe(true);
    expect(price.cleanPrice.eq(price.dirtyPrice)).toBe(true);
  });

  it("supports negative yields while keeping a positive discount base", () => {
    const price = priceBond({
      cashFlows: annualFivePercentFlows,
      settlementDate: "2026-01-01",
      yieldRate: "-0.01",
      paymentFrequencyPerYear: 1,
      dayCountConvention: "ACT/ACT ICMA",
    });

    expect(price.dirtyPrice.gt(110)).toBe(true);
    expect(price.dirtyPrice.isFinite()).toBe(true);
  });

  it("has lower prices for higher yields across generated valid yields", () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 0.4, noNaN: true, noDefaultInfinity: true }),
        fc.double({ min: 0.001, max: 0.1, noNaN: true, noDefaultInfinity: true }),
        (lowerYield, increase) => {
          const lowPrice = priceBond({
            cashFlows: annualFivePercentFlows,
            settlementDate: "2026-01-01",
            yieldRate: new Decimal(lowerYield).toString(),
            paymentFrequencyPerYear: 1,
            dayCountConvention: "ACT/ACT ICMA",
          }).dirtyPrice;
          const highPrice = priceBond({
            cashFlows: annualFivePercentFlows,
            settlementDate: "2026-01-01",
            yieldRate: new Decimal(lowerYield + increase).toString(),
            paymentFrequencyPerYear: 1,
            dayCountConvention: "ACT/ACT ICMA",
          }).dirtyPrice;

          return highPrice.lt(lowPrice);
        },
      ),
      { numRuns: 500 },
    );
  });
});
