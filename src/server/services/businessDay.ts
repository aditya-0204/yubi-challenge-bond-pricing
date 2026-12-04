import type { DayCountDate } from "./dayCount.js";

export type BusinessDayConvention = "unadjusted" | "following" | "modified following" | "preceding";

interface CalendarDate {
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

function parseDate(value: DayCountDate): CalendarDate {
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

function formatDate(date: Omit<CalendarDate, "ordinal">): DayCountDate {
  return `${String(date.year).padStart(4, "0")}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`;
}

function shiftDate(date: CalendarDate, direction: -1 | 1): CalendarDate {
  let { year, month, day } = date;
  day += direction;
  if (day > daysInMonth(year, month)) {
    day = 1;
    month += 1;
    if (month > 12) {
      year += 1;
      month = 1;
    }
  } else if (day < 1) {
    month -= 1;
    if (month < 1) {
      year -= 1;
      month = 12;
    }
    day = daysInMonth(year, month);
  }
  if (year < 1 || year > 9999) {
    throw new RangeError("Business-day adjustment exceeds the supported calendar range");
  }
  return parseDate(formatDate({ year, month, day }));
}

function isWeekend(date: CalendarDate): boolean {
  const weekdayFromMonday = (date.ordinal - 1) % 7;
  return weekdayFromMonday >= 5;
}

function findBusinessDay(
  date: CalendarDate,
  direction: -1 | 1,
  holidays: ReadonlySet<DayCountDate>,
): CalendarDate {
  let candidate = date;
  while (isWeekend(candidate) || holidays.has(formatDate(candidate))) {
    candidate = shiftDate(candidate, direction);
  }
  return candidate;
}

export function adjustBusinessDay(
  paymentDate: DayCountDate,
  convention: BusinessDayConvention = "unadjusted",
  holidays: readonly DayCountDate[] = [],
): DayCountDate {
  const date = parseDate(paymentDate);
  const holidaySet = new Set(holidays.map((holiday) => {
    parseDate(holiday);
    return holiday;
  }));
  if (convention === "unadjusted") return paymentDate;
  if (!["following", "modified following", "preceding"].includes(convention)) {
    throw new RangeError(`Unsupported business-day convention '${convention}'`);
  }

  if (convention === "preceding") {
    return formatDate(findBusinessDay(date, -1, holidaySet));
  }

  const following = findBusinessDay(date, 1, holidaySet);
  if (convention === "following" || following.month === date.month) {
    return formatDate(following);
  }
  return formatDate(findBusinessDay(date, -1, holidaySet));
}
