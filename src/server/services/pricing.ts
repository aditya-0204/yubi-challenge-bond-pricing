import { Decimal } from "decimal.js";
import {
  act360,
  act365Fixed,
  actActIcma,
  thirty360BondBasis,
  thirtyE360,
  type DayCountDate,
} from "./dayCount.js";

const PricingDecimal = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_EVEN });

export type PricingDayCountConvention =
  | "30/360"
  | "30E/360"
  | "ACT/360"
  | "ACT/365"
  | "ACT/365F"
  | "ACT/ACT"
  | "ACT/ACT ICMA";

export interface ScheduledCashFlow {
  /** Coupon or principal payment date. */
  readonly paymentDate: DayCountDate;
  /** Start of the coupon period that accrues to this payment. */
  readonly accrualStartDate: DayCountDate;
  /** Contractual coupon date; discounting uses paymentDate instead. */
  readonly unadjustedPaymentDate?: DayCountDate;
  /** Total coupon plus principal paid on paymentDate. */
  readonly amount: Decimal.Value;
  /** Coupon portion of amount, used to calculate accrued interest. */
  readonly couponAmount: Decimal.Value;
}

export interface PriceBondInput {
  readonly cashFlows: readonly ScheduledCashFlow[];
  readonly settlementDate: DayCountDate;
  /** Annual yield as a decimal fraction (0.06 means 6%). */
  readonly yieldRate: Decimal.Value;
  readonly paymentFrequencyPerYear: number;
  readonly dayCountConvention: PricingDayCountConvention;
}

export interface BondPrice {
  readonly dirtyPrice: Decimal;
  readonly accruedInterest: Decimal;
  readonly cleanPrice: Decimal;
}

function decimal(value: Decimal.Value, label: string): Decimal {
  const parsed = new PricingDecimal(value);
  if (!parsed.isFinite()) {
    throw new RangeError(`${label} must be finite`);
  }
  return parsed;
}

function yearFraction(
  startDate: DayCountDate,
  endDate: DayCountDate,
  convention: PricingDayCountConvention,
  frequency: number,
  couponPeriodStartDate: DayCountDate,
  couponPeriodEndDate: DayCountDate,
  allowOutsideCouponPeriod = false,
): Decimal {
  let fraction: number;
  switch (convention) {
    case "30/360":
      fraction = thirty360BondBasis(startDate, endDate);
      break;
    case "30E/360":
      fraction = thirtyE360(startDate, endDate);
      break;
    case "ACT/360":
      fraction = act360(startDate, endDate);
      break;
    case "ACT/365":
    case "ACT/365F":
      fraction = act365Fixed(startDate, endDate);
      break;
    case "ACT/ACT":
    case "ACT/ACT ICMA":
      fraction = actActIcma(
        startDate,
        endDate,
        couponPeriodStartDate,
        couponPeriodEndDate,
        frequency,
        allowOutsideCouponPeriod,
      );
      break;
  }

  return new PricingDecimal(String(fraction));
}

function signedYearFraction(
  startDate: DayCountDate,
  endDate: DayCountDate,
  convention: PricingDayCountConvention,
  frequency: number,
  couponPeriodStartDate: DayCountDate,
  couponPeriodEndDate: DayCountDate,
): Decimal {
  if (startDate === endDate) return new PricingDecimal(0);
  const isPositive = startDate < endDate;
  const fraction = yearFraction(
    isPositive ? startDate : endDate,
    isPositive ? endDate : startDate,
    convention,
    frequency,
    couponPeriodStartDate,
    couponPeriodEndDate,
    true,
  );
  return isPositive ? fraction : fraction.negated();
}

/** Returns the discount time in coupon periods, including any payment-date adjustment. */
export function discountTimeInCouponPeriods(
  input: PriceBondInput,
  firstFlow: ScheduledCashFlow,
  flow: ScheduledCashFlow,
  index: number,
): Decimal {
  const firstContractualDate = firstFlow.unadjustedPaymentDate ?? firstFlow.paymentDate;
  const firstPeriodFraction = signedYearFraction(
    input.settlementDate,
    firstContractualDate,
    input.dayCountConvention,
    input.paymentFrequencyPerYear,
    firstFlow.accrualStartDate,
    firstContractualDate,
  );
  const periodIndex = firstPeriodFraction
    .mul(input.paymentFrequencyPerYear)
    .plus(index);

  const contractualDate = flow.unadjustedPaymentDate ?? flow.paymentDate;
  const adjustmentFraction = signedYearFraction(
    contractualDate,
    flow.paymentDate,
    input.dayCountConvention,
    input.paymentFrequencyPerYear,
    flow.accrualStartDate,
    contractualDate,
  ).mul(input.paymentFrequencyPerYear);

  return periodIndex.plus(adjustmentFraction);
}

/**
 * Prices scheduled positive bond cash flows using nominal annual yield compounded
 * at the coupon frequency. The supplied schedule must include the next unpaid
 * coupon flow and its accrual start date.
 */
export function priceBond(input: PriceBondInput): BondPrice {
  if (!Number.isInteger(input.paymentFrequencyPerYear) || input.paymentFrequencyPerYear <= 0) {
    throw new RangeError("Payment frequency must be a positive integer");
  }
  if (input.cashFlows.length === 0) {
    throw new RangeError("At least one scheduled cash flow is required");
  }

  const settlement = input.settlementDate;
  const yieldRate = decimal(input.yieldRate, "Yield rate");
  const frequency = new PricingDecimal(input.paymentFrequencyPerYear);
  const periodicRate = yieldRate.div(frequency);
  const discountBase = new PricingDecimal(1).plus(periodicRate);
  if (discountBase.lte(0)) {
    throw new RangeError("Yield must be greater than negative payment frequency");
  }

  let previousPaymentDate: DayCountDate | undefined;
  for (const flow of input.cashFlows) {
    if (previousPaymentDate !== undefined && flow.paymentDate <= previousPaymentDate) {
      throw new RangeError("Cash flows must be ordered by strictly increasing payment date");
    }
    // Validate dates and amounts even for flows that have already been paid.
    const total = decimal(flow.amount, "Cash flow amount");
    const coupon = decimal(flow.couponAmount, "Coupon amount");
    if (total.isNegative() || coupon.isNegative()) {
      throw new RangeError("Bond cash flows and coupon amounts cannot be negative");
    }
    if (
      yearFraction(
        flow.accrualStartDate,
        flow.unadjustedPaymentDate ?? flow.paymentDate,
        input.dayCountConvention,
        input.paymentFrequencyPerYear,
        flow.accrualStartDate,
        flow.unadjustedPaymentDate ?? flow.paymentDate,
      ).lte(0)
    ) {
      throw new RangeError("Each coupon period must have a positive day-count fraction");
    }
    previousPaymentDate = flow.paymentDate;
  }

  const futureFlows = input.cashFlows.filter((flow) => flow.paymentDate > settlement);
  const firstFutureFlow = futureFlows[0];
  if (firstFutureFlow === undefined) {
    throw new RangeError("No unpaid cash flows remain after settlement");
  }
  if (settlement < firstFutureFlow.accrualStartDate) {
    throw new RangeError("Settlement date precedes the first unpaid coupon period");
  }

  const fullCouponPeriodFraction = yearFraction(
    firstFutureFlow.accrualStartDate,
    firstFutureFlow.unadjustedPaymentDate ?? firstFutureFlow.paymentDate,
    input.dayCountConvention,
    input.paymentFrequencyPerYear,
    firstFutureFlow.accrualStartDate,
    firstFutureFlow.unadjustedPaymentDate ?? firstFutureFlow.paymentDate,
  );
  if (fullCouponPeriodFraction.lte(0)) {
    throw new RangeError("Coupon period must have a positive day-count fraction");
  }

  const unadjustedPaymentDate = firstFutureFlow.unadjustedPaymentDate ?? firstFutureFlow.paymentDate;
  const accruedThroughDate = settlement < unadjustedPaymentDate ? settlement : unadjustedPaymentDate;
  const accruedPeriodFraction = yearFraction(
    firstFutureFlow.accrualStartDate,
    accruedThroughDate,
    input.dayCountConvention,
    input.paymentFrequencyPerYear,
    firstFutureFlow.accrualStartDate,
    unadjustedPaymentDate,
  );
  const accruedInterest = decimal(firstFutureFlow.couponAmount, "Coupon amount")
    .mul(accruedPeriodFraction)
    .div(fullCouponPeriodFraction);

  const dirtyPrice = futureFlows.reduce((total, flow, index) => {
    const timeInCouponPeriods = discountTimeInCouponPeriods(input, firstFutureFlow, flow, index);
    const discountFactor = discountBase.pow(timeInCouponPeriods);
    return total.plus(decimal(flow.amount, "Cash flow amount").div(discountFactor));
  }, new PricingDecimal(0));

  return {
    dirtyPrice,
    accruedInterest,
    cleanPrice: dirtyPrice.minus(accruedInterest),
  };
}
