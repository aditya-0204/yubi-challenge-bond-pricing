import { Decimal } from "decimal.js";
import type { PriceRequest, PricingApiResponse } from "../../shared/schemas.js";
import {
  act365Fixed,
  calculateBondRiskMetrics,
  generateCashFlowSchedule,
  previousCouponDate,
  priceBond,
  type CashFlowScheduleInput,
  type PricingDayCountConvention,
} from "./index.js";

export class PricingCalculationError extends Error {
  constructor(message: string, readonly code: string) {
    super(message);
    this.name = "PricingCalculationError";
  }
}

function makeCashFlows(request: PriceRequest) {
  const terms = request.terms;
  const couponFrequencyPerYear = terms.couponRate === 0 ? 0 : terms.paymentFrequencyPerYear;
  const scheduleInput: CashFlowScheduleInput = {
    issueDate: previousCouponDate(terms.settlementDate, terms.maturityDate, couponFrequencyPerYear),
    maturityDate: terms.maturityDate,
    faceValue: String(terms.faceValue),
    couponRate: String(terms.couponRate),
    couponFrequencyPerYear,
    businessDayConvention: terms.businessDayConvention ?? "unadjusted",
    holidays: terms.holidays ?? [],
  };
  return generateCashFlowSchedule(scheduleInput);
}

function resolveYield(request: PriceRequest): { readonly value: Decimal; readonly source: PricingApiResponse["yieldSource"] } {
  if ("yieldRate" in request) {
    return { value: new Decimal(String(request.yieldRate)), source: "request" };
  }

  if (request.marketData.currency !== request.terms.currency) {
    throw new PricingCalculationError("Market data currency must match bond currency", "CURRENCY_MISMATCH");
  }

  const curve = [...request.marketData.yieldCurve].sort((left, right) => left.tenorYears - right.tenorYears);
  for (let index = 1; index < curve.length; index += 1) {
    if (curve[index - 1]?.tenorYears === curve[index]?.tenorYears) {
      throw new PricingCalculationError("Yield curve tenors must be distinct", "INVALID_YIELD_CURVE");
    }
  }

  const targetTenor = new Decimal(String(act365Fixed(request.terms.settlementDate, request.terms.maturityDate)));
  const spread = new Decimal(String(request.marketData.creditSpread));
  const first = curve[0];
  const last = curve[curve.length - 1];
  if (first === undefined || last === undefined) {
    throw new PricingCalculationError("Yield curve must contain at least one point", "INVALID_YIELD_CURVE");
  }

  if (targetTenor.lte(first.tenorYears)) {
    return { value: new Decimal(String(first.yieldRate)).plus(spread), source: "curve-flat" };
  }
  if (targetTenor.gte(last.tenorYears)) {
    return { value: new Decimal(String(last.yieldRate)).plus(spread), source: "curve-flat" };
  }

  for (let index = 1; index < curve.length; index += 1) {
    const lower = curve[index - 1];
    const upper = curve[index];
    if (lower === undefined || upper === undefined || !targetTenor.lte(upper.tenorYears)) continue;

    // Piecewise-linear interpolation in tenor years; credit spread is added after interpolation.
    const lowTenor = new Decimal(String(lower.tenorYears));
    const highTenor = new Decimal(String(upper.tenorYears));
    const lowYield = new Decimal(String(lower.yieldRate));
    const highYield = new Decimal(String(upper.yieldRate));
    const fraction = targetTenor.minus(lowTenor).div(highTenor.minus(lowTenor));
    return {
      value: lowYield.plus(highYield.minus(lowYield).mul(fraction)).plus(spread),
      source: "curve-linear",
    };
  }

  throw new PricingCalculationError("Unable to resolve a yield from the supplied curve", "INVALID_YIELD_CURVE");
}

/** Pure, serializable computation shared by single pricing and worker threads. */
export function calculatePrice(request: PriceRequest): PricingApiResponse {
  const schedule = makeCashFlows(request);
  const resolvedYield = resolveYield(request);
  const dayCountConvention = request.terms.dayCountConvention as PricingDayCountConvention;
  const pricingInput = {
    cashFlows: schedule.cashFlows,
    settlementDate: request.terms.settlementDate,
    yieldRate: resolvedYield.value,
    paymentFrequencyPerYear: schedule.paymentFrequencyPerYear,
    dayCountConvention,
  };
  const price = priceBond(pricingInput);
  const riskMetrics = calculateBondRiskMetrics(pricingInput);

  return {
    price: price.cleanPrice.toString(),
    dirtyPrice: price.dirtyPrice.toString(),
    accruedInterest: price.accruedInterest.toString(),
    yieldRate: resolvedYield.value.toString(),
    yieldSource: resolvedYield.source,
    macaulayDuration: riskMetrics.macaulayDuration.toString(),
    modifiedDuration: riskMetrics.modifiedDuration.toString(),
    convexity: riskMetrics.convexity.toString(),
    cashFlows: schedule.cashFlows.map((flow) => {
      const coupon = new Decimal(flow.couponAmount);
      const total = new Decimal(flow.amount);
      return {
        date: flow.paymentDate,
        coupon: coupon.toString(),
        principal: total.minus(coupon).toString(),
        total: total.toString(),
      };
    }),
    saved: false,
  };
}
