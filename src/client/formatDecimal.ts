import { Decimal } from "decimal.js";

/** Rounds only for display; API values stay full-precision decimal strings. */
export function formatDecimal(value: string, decimalPlaces: number, fixed = false): string {
  try {
    const decimal = new Decimal(value);
    if (!decimal.isFinite()) return value;
    const rounded = decimal.toDecimalPlaces(decimalPlaces, Decimal.ROUND_HALF_UP);
    return fixed ? rounded.toFixed(decimalPlaces) : rounded.toString();
  } catch {
    return value;
  }
}
