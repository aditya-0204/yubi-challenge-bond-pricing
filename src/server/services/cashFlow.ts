import { Decimal } from "decimal.js";
import type { DayCountDate } from "./dayCount.js";
import { adjustBusinessDay, type BusinessDayConvention } from "./businessDay.js";
import type { ScheduledCashFlow } from "./pricing.js";

const CashFlowDecimal = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_EVEN });

/** Zero denotes a zero-coupon schedule, which retains annual period markers. */
export type CouponFrequencyPerYear = 0 | 1 | 2 | 4 | 12;

export interface CashFlowScheduleInput {
  readonly issueDate: DayCountDate;
  readonly maturityDate: DayCountDate;
  readonly faceValue: Decimal.Value;
  /** Annual coupon rate as a decimal fraction (0.05 means 5%). */
  readonly couponRate: Decimal.Value;
  /** 0 means zero coupon; otherwise annual, semi-annual, or quarterly. */
  readonly couponFrequencyPerYear: CouponFrequencyPerYear;
  readonly businessDayConvention?: BusinessDayConvention;
  readonly holidays?: readonly DayCountDate[];
}

export interface CashFlowSchedule {
  readonly issueDate: DayCountDate;
  readonly maturityDate: DayCountDate;
  /** For zero-coupon schedules, annual yield compounding is assumed. */
  readonly paymentFrequencyPerYear: 1 | 2 | 4 | 12;
  readonly cashFlows: readonly ScheduledCashFlow[];
}

interface ParsedDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly ordinal: number;
}

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

function parseDate(value: DayCountDate): ParsedDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new RangeError(`Invalid date '${value}'; expected YYYY-MM-DD`);

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    throw new RangeError(`Invalid calendar date '${value}'`);
  }

  const previousYear = year - 1;
  const ordinal =
    365 * previousYear +
    Math.floor(previousYear / 4) -
    Math.floor(previousYear / 100) +
    Math.floor(previousYear / 400) +
    Array.from({ length: month - 1 }, (_, index) => daysInMonth(year, index + 1)).reduce(
      (sum, days) => sum + days,
      0,
    ) +
    day;
  return { year, month, day, ordinal };
}

function formatDate(date: Omit<ParsedDate, "ordinal">): DayCountDate {
  return `${String(date.year).padStart(4, "0")}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`;
}

/**
 * Subtract from the original maturity anchor, never from a previously clamped
 * date. If maturity is month-end, each generated date stays at month-end.
 */
function subtractMonthsFromMaturity(maturity: ParsedDate, months: number, maturityIsMonthEnd: boolean): ParsedDate {
  const absoluteMonth = maturity.year * 12 + maturity.month - 1 - months;
  const year = Math.floor(absoluteMonth / 12);
  const month = (absoluteMonth % 12) + 1;
  const monthLength = daysInMonth(year, month);
  const day = maturityIsMonthEnd ? monthLength : Math.min(maturity.day, monthLength);
  return parseDate(formatDate({ year, month, day }));
}

/** Finds the regular coupon boundary on or immediately before settlement. */
export function previousCouponDate(
  settlementDate: DayCountDate,
  maturityDate: DayCountDate,
  couponFrequencyPerYear: CouponFrequencyPerYear,
): DayCountDate {
  const frequency = couponFrequencyPerYear === 0 ? 1 : couponFrequencyPerYear;
  if (![1, 2, 4, 12].includes(frequency)) {
    throw new RangeError("Coupon frequency must be annual, semi-annual, quarterly, or monthly");
  }

  const settlement = parseDate(settlementDate);
  const maturity = parseDate(maturityDate);
  if (maturity.ordinal <= settlement.ordinal) {
    throw new RangeError("Maturity date must be after settlement date");
  }

  const monthsPerPeriod = 12 / frequency;
  const maturityIsMonthEnd = maturity.day === daysInMonth(maturity.year, maturity.month);
  let periodIndex = 0;
  let candidate = maturity;
  while (candidate.ordinal > settlement.ordinal) {
    periodIndex += 1;
    candidate = subtractMonthsFromMaturity(maturity, monthsPerPeriod * periodIndex, maturityIsMonthEnd);
  }
  return formatDate(candidate);
}

/**
 * Generates coupon dates by stepping backward from maturity.
 *
 * Issue dates must align with the regular backward schedule; stub periods are
 * rejected. Accrual dates remain contractual while payment dates may adjust.
 */
export function generateCashFlowSchedule(input: CashFlowScheduleInput): CashFlowSchedule {
  if (![0, 1, 2, 4, 12].includes(input.couponFrequencyPerYear)) {
    throw new RangeError("Coupon frequency must be zero, annual, semi-annual, quarterly, or monthly");
  }
  const frequency = input.couponFrequencyPerYear === 0 ? 1 : input.couponFrequencyPerYear;
  const monthsPerPeriod = 12 / frequency;
  const faceValue = new CashFlowDecimal(input.faceValue);
  const couponRate = new CashFlowDecimal(input.couponRate);
  if (!faceValue.isFinite() || faceValue.lte(0)) {
    throw new RangeError("Face value must be a finite positive amount");
  }
  if (!couponRate.isFinite() || couponRate.isNegative()) {
    throw new RangeError("Coupon rate must be a finite nonnegative decimal rate");
  }
  if (input.couponFrequencyPerYear === 0 && !couponRate.isZero()) {
    throw new RangeError("Zero-coupon schedules require a zero coupon rate");
  }

  const issue = parseDate(input.issueDate);
  const maturity = parseDate(input.maturityDate);
  if (maturity.ordinal <= issue.ordinal) {
    throw new RangeError("Maturity date must be after issue date");
  }

  const maturityIsMonthEnd = maturity.day === daysInMonth(maturity.year, maturity.month);
  const backwardDates = [maturity];
  let periodIndex = 1;
  let issueAligned = false;
  while (true) {
    const previousDate = subtractMonthsFromMaturity(
      maturity,
      monthsPerPeriod * periodIndex,
      maturityIsMonthEnd,
    );
    if (previousDate.ordinal < issue.ordinal) break;
    backwardDates.push(previousDate);
    if (previousDate.ordinal === issue.ordinal) issueAligned = true;
    periodIndex += 1;
  }

  if (!issueAligned) {
    throw new RangeError("Issue date does not align with the regular schedule; stub periods are unsupported");
  }

  const paymentDates = backwardDates.reverse();
  const cashFlows: ScheduledCashFlow[] = [];
  for (let index = 1; index < paymentDates.length; index += 1) {
    const accrualStartDate = paymentDates[index - 1];
    const unadjustedPaymentDate = paymentDates[index];
    if (accrualStartDate === undefined || unadjustedPaymentDate === undefined) {
      throw new Error("Internal schedule error: missing coupon period date");
    }
    const accrualStart = formatDate(accrualStartDate);
    const unadjustedPayment = formatDate(unadjustedPaymentDate);
    const paymentDate = adjustBusinessDay(
      unadjustedPayment,
      input.businessDayConvention ?? "unadjusted",
      input.holidays ?? [],
    );
    const previousFlow = cashFlows[cashFlows.length - 1];
    if (previousFlow !== undefined && paymentDate <= previousFlow.paymentDate) {
      throw new RangeError("Business-day adjustment caused payment dates to overlap or reverse");
    }

    const couponAmount = input.couponFrequencyPerYear === 0
      ? new CashFlowDecimal(0)
      : faceValue.mul(couponRate).div(frequency);
    const principalAmount = index === paymentDates.length - 1 ? faceValue : new CashFlowDecimal(0);

    cashFlows.push({
      accrualStartDate: accrualStart,
      unadjustedPaymentDate: unadjustedPayment,
      paymentDate,
      couponAmount,
      amount: couponAmount.plus(principalAmount),
    });
  }

  return {
    issueDate: input.issueDate,
    maturityDate: input.maturityDate,
    paymentFrequencyPerYear: frequency,
    cashFlows,
  };
}
