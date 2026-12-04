export type DayCountDate = string;

interface CalendarDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly dayNumber: number;
  readonly isEndOfFebruary: boolean;
}

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function parseDate(value: DayCountDate): CalendarDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    throw new RangeError(`Invalid date '${value}'; expected YYYY-MM-DD`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const daysPerMonth = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const daysInMonth = daysPerMonth[month - 1];

  if (year < 1 || month < 1 || month > 12 || daysInMonth === undefined || day < 1 || day > daysInMonth) {
    throw new RangeError(`Invalid calendar date '${value}'`);
  }

  // Gregorian ordinal day: no Date parsing, locale, daylight-saving, or timezone conversion.
  const priorYear = year - 1;
  const dayNumber =
    365 * priorYear +
    Math.floor(priorYear / 4) -
    Math.floor(priorYear / 100) +
    Math.floor(priorYear / 400) +
    daysPerMonth.slice(0, month - 1).reduce((sum, days) => sum + days, 0) +
    day;

  return {
    year,
    month,
    day,
    dayNumber,
    isEndOfFebruary: month === 2 && day === daysInMonth,
  };
}

function actualDays(startDate: DayCountDate, endDate: DayCountDate): number {
  const start = parseDate(startDate);
  const end = parseDate(endDate);
  const days = end.dayNumber - start.dayNumber;
  if (days < 0) {
    throw new RangeError("End date must be on or after start date");
  }
  return days;
}

function thirty360Numerator(start: CalendarDate, end: CalendarDate, startDay: number, endDay: number): number {
  return 360 * (end.year - start.year) + 30 * (end.month - start.month) + (endDay - startDay);
}

/** US 30/360 Bond Basis (30U/360). */
export function thirty360BondBasis(startDate: DayCountDate, endDate: DayCountDate): number {
  const start = parseDate(startDate);
  const end = parseDate(endDate);
  if (end.dayNumber < start.dayNumber) {
    throw new RangeError("End date must be on or after start date");
  }

  let startDay = start.day;
  let endDay = end.day;

  // 30U/360 treats a February month-end start as day 30; paired February
  // month-ends also map the end date to day 30.
  if (start.isEndOfFebruary) startDay = 30;
  if (start.isEndOfFebruary && end.isEndOfFebruary) endDay = 30;
  if (endDay === 31 && startDay >= 30) endDay = 30;
  if (startDay === 31) startDay = 30;

  return thirty360Numerator(start, end, startDay, endDay) / 360;
}

/** European 30E/360 (Eurobond Basis). */
export function thirtyE360(startDate: DayCountDate, endDate: DayCountDate): number {
  const start = parseDate(startDate);
  const end = parseDate(endDate);
  if (end.dayNumber < start.dayNumber) {
    throw new RangeError("End date must be on or after start date");
  }

  return thirty360Numerator(start, end, Math.min(start.day, 30), Math.min(end.day, 30)) / 360;
}

export function act360(startDate: DayCountDate, endDate: DayCountDate): number {
  return actualDays(startDate, endDate) / 360;
}

export function act365Fixed(startDate: DayCountDate, endDate: DayCountDate): number {
  return actualDays(startDate, endDate) / 365;
}

/**
 * ACT/ACT ICMA for an accrual contained in one coupon period.
 * The denominator is the actual coupon-period days multiplied by frequency.
 */
export function actActIcma(
  accrualStartDate: DayCountDate,
  accrualEndDate: DayCountDate,
  couponPeriodStartDate: DayCountDate,
  couponPeriodEndDate: DayCountDate,
  frequency: number,
  allowOutsideCouponPeriod = false,
): number {
  if (!Number.isInteger(frequency) || frequency <= 0) {
    throw new RangeError("Coupon frequency must be a positive integer");
  }

  const accrualDays = actualDays(accrualStartDate, accrualEndDate);
  const couponPeriodDays = actualDays(couponPeriodStartDate, couponPeriodEndDate);
  if (couponPeriodDays === 0) {
    throw new RangeError("Coupon period must contain at least one day");
  }

  const accrualStart = parseDate(accrualStartDate).dayNumber;
  const accrualEnd = parseDate(accrualEndDate).dayNumber;
  const periodStart = parseDate(couponPeriodStartDate).dayNumber;
  const periodEnd = parseDate(couponPeriodEndDate).dayNumber;
  if (!allowOutsideCouponPeriod && (accrualStart < periodStart || accrualEnd > periodEnd)) {
    throw new RangeError("Accrual dates must fall within the supplied coupon period");
  }

  return accrualDays / (couponPeriodDays * frequency);
}
