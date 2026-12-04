import { Decimal } from "decimal.js";
import {
  discountTimeInCouponPeriods,
  priceBond,
  type PriceBondInput,
} from "./pricing.js";

const RiskDecimal = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_EVEN });

export interface BondRiskMetrics {
  readonly macaulayDuration: Decimal;
  readonly modifiedDuration: Decimal;
  readonly convexity: Decimal;
}

/** Calculates duration and convexity from promised positive cash flows at flat periodic yield. */
export function calculateBondRiskMetrics(input: PriceBondInput): BondRiskMetrics {
  const frequency = input.paymentFrequencyPerYear;
  const yieldRate = new RiskDecimal(input.yieldRate);
  const periodicRate = yieldRate.div(frequency);
  const discountBase = new RiskDecimal(1).plus(periodicRate);
  if (!discountBase.isFinite() || discountBase.lte(0)) {
    throw new RangeError("Yield must produce a positive finite discount base");
  }

  const futureFlows = input.cashFlows.filter((flow) => flow.paymentDate > input.settlementDate);
  const firstFlow = futureFlows[0];
  if (firstFlow === undefined) throw new RangeError("No unpaid cash flows remain after settlement");

  const dirtyPrice = priceBond(input).dirtyPrice;
  if (dirtyPrice.lte(0)) throw new RangeError("Risk metrics require a positive dirty price");

  let weightedTime = new RiskDecimal(0);
  let weightedConvexity = new RiskDecimal(0);
  for (let index = 0; index < futureFlows.length; index += 1) {
    const flow = futureFlows[index];
    if (flow === undefined) continue;
    const periods = discountTimeInCouponPeriods(input, firstFlow, flow, index);
    const presentValue = new RiskDecimal(flow.amount).div(discountBase.pow(periods));
    weightedTime = weightedTime.plus(presentValue.mul(periods.div(frequency)));
    const convexityFactor = periods
      .mul(periods.plus(1))
      .div(frequency ** 2)
      .div(discountBase.pow(2));
    weightedConvexity = weightedConvexity.plus(presentValue.mul(convexityFactor));
  }

  const macaulayDuration = weightedTime.div(dirtyPrice);
  const modifiedDuration = macaulayDuration.div(discountBase);
  const convexity = weightedConvexity.div(dirtyPrice);
  return { macaulayDuration, modifiedDuration, convexity };
}

export function macaulayDuration(input: PriceBondInput): Decimal {
  return calculateBondRiskMetrics(input).macaulayDuration;
}

export function modifiedDuration(input: PriceBondInput): Decimal {
  return calculateBondRiskMetrics(input).modifiedDuration;
}

export function bondConvexity(input: PriceBondInput): Decimal {
  return calculateBondRiskMetrics(input).convexity;
}
