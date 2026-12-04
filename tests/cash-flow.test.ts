import { describe, expect, it } from "vitest";
import { adjustBusinessDay } from "../src/server/services/businessDay.js";
import { generateCashFlowSchedule } from "../src/server/services/cashFlow.js";

describe("cash-flow schedules", () => {
  it("generates annual coupon flows and principal at maturity", () => {
    const schedule = generateCashFlowSchedule({
      issueDate: "2024-01-31",
      maturityDate: "2026-01-31",
      faceValue: "100",
      couponRate: "0.05",
      couponFrequencyPerYear: 1,
    });

    expect(schedule.paymentFrequencyPerYear).toBe(1);
    expect(schedule.cashFlows.map((flow) => flow.paymentDate)).toEqual(["2025-01-31", "2026-01-31"]);
    expect(schedule.cashFlows.map((flow) => flow.couponAmount.toString())).toEqual(["5", "5"]);
    expect(schedule.cashFlows.map((flow) => flow.amount.toString())).toEqual(["5", "105"]);
  });

  it("generates semi-annual coupon dates across a leap-year February", () => {
    const schedule = generateCashFlowSchedule({
      issueDate: "2024-02-29",
      maturityDate: "2025-02-28",
      faceValue: "100",
      couponRate: "0.06",
      couponFrequencyPerYear: 2,
    });

    expect(schedule.cashFlows.map((flow) => flow.paymentDate)).toEqual(["2024-08-31", "2025-02-28"]);
    expect(schedule.cashFlows.map((flow) => flow.amount.toString())).toEqual(["3", "103"]);
  });

  it("generates quarterly dates backward from an end-of-month maturity without drift", () => {
    const schedule = generateCashFlowSchedule({
      issueDate: "2023-08-31",
      maturityDate: "2024-08-31",
      faceValue: "100",
      couponRate: "0.04",
      couponFrequencyPerYear: 4,
    });

    expect(schedule.cashFlows.map((flow) => flow.paymentDate)).toEqual([
      "2023-11-30",
      "2024-02-29",
      "2024-05-31",
      "2024-08-31",
    ]);
    expect(schedule.cashFlows.map((flow) => flow.amount.toString())).toEqual(["1", "1", "1", "101"]);
  });

  it("uses modified following at month-end while keeping contractual accrual dates", () => {
    const schedule = generateCashFlowSchedule({
      issueDate: "2023-08-31",
      maturityDate: "2024-08-31",
      faceValue: "100",
      couponRate: "0.04",
      couponFrequencyPerYear: 1,
      businessDayConvention: "modified following",
    });

    expect(schedule.cashFlows.map((flow) => flow.paymentDate)).toEqual(["2024-08-30"]);
    expect(schedule.cashFlows[0]?.unadjustedPaymentDate).toBe("2024-08-31");
    expect(schedule.cashFlows[0]?.accrualStartDate).toBe("2023-08-31");
  });

  it("moves a holiday payment forward over the weekend", () => {
    const schedule = generateCashFlowSchedule({
      issueDate: "2023-05-31",
      maturityDate: "2024-05-31",
      faceValue: "100",
      couponRate: "0.04",
      couponFrequencyPerYear: 1,
      businessDayConvention: "following",
      holidays: ["2024-05-31"],
    });

    expect(schedule.cashFlows.map((flow) => flow.paymentDate)).toEqual(["2024-06-03"]);
    expect(schedule.cashFlows[0]?.unadjustedPaymentDate).toBe("2024-05-31");
  });

  it("moves preceding payments to the prior business day", () => {
    expect(adjustBusinessDay("2024-08-31", "preceding")).toBe("2024-08-30");
  });

  it("generates zero-coupon schedules with annual zero-coupon periods", () => {
    const schedule = generateCashFlowSchedule({
      issueDate: "2024-02-29",
      maturityDate: "2026-02-28",
      faceValue: "100",
      couponRate: "0",
      couponFrequencyPerYear: 0,
    });

    expect(schedule.paymentFrequencyPerYear).toBe(1);
    expect(schedule.cashFlows.map((flow) => flow.paymentDate)).toEqual(["2025-02-28", "2026-02-28"]);
    expect(schedule.cashFlows.map((flow) => flow.couponAmount.toString())).toEqual(["0", "0"]);
    expect(schedule.cashFlows.map((flow) => flow.amount.toString())).toEqual(["0", "100"]);
  });

  it("rejects stubs and dates outside the supported schedule assumptions", () => {
    expect(() => generateCashFlowSchedule({
      issueDate: "2025-02-01",
      maturityDate: "2026-01-31",
      faceValue: "100",
      couponRate: "0.05",
      couponFrequencyPerYear: 1,
    })).toThrow(/stub periods are unsupported/);

    expect(() => generateCashFlowSchedule({
      issueDate: "2024-02-30",
      maturityDate: "2026-02-28",
      faceValue: "100",
      couponRate: "0.05",
      couponFrequencyPerYear: 1,
    })).toThrow(RangeError);
  });
});
