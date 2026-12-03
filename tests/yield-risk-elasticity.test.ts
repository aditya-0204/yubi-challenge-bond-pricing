import { Decimal } from "decimal.js";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { generateCashFlowSchedule } from "../src/server/services/cashFlow.js";
import { priceElasticityOfDemand } from "../src/server/services/elasticity.js";
import {
  calculateBondRiskMetrics,
  macaulayDuration,
  modifiedDuration,
} from "../src/server/services/riskMetrics.js";
import { yieldFromCleanPrice } from "../src/server/services/yield.js";
import { priceBond, type PriceBondInput } from "../src/server/services/pricing.js";

const annualBondFlows = generateCashFlowSchedule({
  issueDate: "2026-01-01",
  maturityDate: "2028-01-01",
  faceValue: "100",
  couponRate: "0.05",
  couponFrequencyPerYear: 1,
}).cashFlows;

function bondAtYield(yieldRate: Decimal.Value): PriceBondInput {
  return {
    cashFlows: annualBondFlows,
    settlementDate: "2026-01-01",
    yieldRate,
    paymentFrequencyPerYear: 1,
    dayCountConvention: "ACT/ACT ICMA",
  };
}

describe("yield from clean price", () => {
  it("round-trips a clean price back to the original yield", () => {
    const originalYield = new Decimal("0.06");
    const cleanPrice = priceBond(bondAtYield(originalYield)).cleanPrice;
    const solution = yieldFromCleanPrice({
      cashFlows: annualBondFlows,
      settlementDate: "2026-01-01",
      cleanPrice,
      paymentFrequencyPerYear: 1,
      dayCountConvention: "ACT/ACT ICMA",
    });

    expect(solution.yieldRate.minus(originalYield).abs().lt("1e-10")).toBe(true);
  });

  it("round-trips a range of generated yields, including negative yields", () => {
    fc.assert(
      fc.property(
        fc.double({ min: -0.5, max: 0.5, noNaN: true, noDefaultInfinity: true }),
        (rate) => {
          const originalYield = new Decimal(rate);
          const cleanPrice = priceBond({
            ...bondAtYield(originalYield),
            settlementDate: "2026-07-01",
          }).cleanPrice;
          const solution = yieldFromCleanPrice({
            cashFlows: annualBondFlows,
            settlementDate: "2026-07-01",
            cleanPrice,
            paymentFrequencyPerYear: 1,
            dayCountConvention: "ACT/ACT ICMA",
          });
          return solution.yieldRate.minus(originalYield).abs().lte("1e-9");
        },
      ),
      { numRuns: 100 },
    );
  });

  it("reports an explicit error when the iteration limit is exhausted", () => {
    const cleanPrice = priceBond(bondAtYield("0.06")).cleanPrice;
    expect(() => yieldFromCleanPrice({
      cashFlows: annualBondFlows,
      settlementDate: "2026-01-01",
      cleanPrice,
      initialYield: "0.4",
      maxIterations: 1,
      paymentFrequencyPerYear: 1,
      dayCountConvention: "ACT/ACT ICMA",
    })).toThrow(/did not converge within 1 iterations/);
  });

  it("rejects nonpositive clean prices and invalid iteration limits", () => {
    const input = {
      cashFlows: annualBondFlows,
      settlementDate: "2026-01-01",
      paymentFrequencyPerYear: 1,
      dayCountConvention: "ACT/ACT ICMA" as const,
    };
    expect(() => yieldFromCleanPrice({ ...input, cleanPrice: 0 })).toThrow(/must be positive/);
    expect(() => yieldFromCleanPrice({ ...input, cleanPrice: "90", maxIterations: 0 })).toThrow(/Iteration limit/);
  });
});

describe("bond risk metrics", () => {
  it("calculates Macaulay duration, modified duration, and convexity", () => {
    const input = bondAtYield("0.06");
    const metrics = calculateBondRiskMetrics(input);

    expect(metrics.macaulayDuration.gt(1)).toBe(true);
    expect(metrics.macaulayDuration.lt(2)).toBe(true);
    expect(metrics.modifiedDuration.eq(macaulayDuration(input).div("1.06"))).toBe(true);
    expect(modifiedDuration(input).eq(metrics.modifiedDuration)).toBe(true);
    expect(metrics.convexity.isPositive()).toBe(true);
  });

  it("gives a two-year Macaulay duration for a two-year zero-coupon bond", () => {
    const schedule = generateCashFlowSchedule({
      issueDate: "2024-01-01",
      maturityDate: "2026-01-01",
      faceValue: "100",
      couponRate: "0",
      couponFrequencyPerYear: 0,
    });
    const metrics = calculateBondRiskMetrics({
      cashFlows: schedule.cashFlows,
      settlementDate: "2024-01-01",
      yieldRate: "0.05",
      paymentFrequencyPerYear: schedule.paymentFrequencyPerYear,
      dayCountConvention: "ACT/ACT ICMA",
    });
    expect(metrics.macaulayDuration.eq(2)).toBe(true);
  });
});

describe("price elasticity of demand", () => {
  it("uses midpoint arc elasticity between the first and last observations", () => {
    // ((80-100) * (100+110)) / ((100+80) * (110-100)) = -7/3.
    const elasticity = priceElasticityOfDemand([
      { price: "100", quantity: "100" },
      { price: "110", quantity: "80" },
    ]);
    expect(elasticity.toNumber()).toBeCloseTo(-7 / 3, 12);
  });

  it("rejects insufficient, zero-price, and all-zero-quantity observations", () => {
    expect(() => priceElasticityOfDemand([{ price: "10", quantity: "4" }])).toThrow(/At least two/);
    expect(() => priceElasticityOfDemand([
      { price: "0", quantity: "4" },
      { price: "10", quantity: "2" },
    ])).toThrow(/Prices must be positive/);
    expect(() => priceElasticityOfDemand([
      { price: "10", quantity: "0" },
      { price: "12", quantity: "0" },
    ])).toThrow(/Positive quantity data/);
    expect(() => priceElasticityOfDemand([
      { price: "10", quantity: "4" },
      { price: "10", quantity: "2" },
    ])).toThrow(/Distinct endpoint prices/);
  });
});
