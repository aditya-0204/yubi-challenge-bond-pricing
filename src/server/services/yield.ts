import { Decimal } from "decimal.js";
import { priceBond, type PriceBondInput } from "./pricing.js";

const YieldDecimal = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_EVEN });

export interface YieldFromCleanPriceInput extends Omit<PriceBondInput, "yieldRate"> {
  readonly cleanPrice: Decimal.Value;
  readonly initialYield?: Decimal.Value;
  readonly priceTolerance?: Decimal.Value;
  readonly maxIterations?: number;
}

export interface YieldSolution {
  readonly yieldRate: Decimal;
  readonly iterations: number;
  readonly method: "newton" | "bisection";
}

function finiteDecimal(value: Decimal.Value, label: string): Decimal {
  const parsed = new YieldDecimal(value);
  if (!parsed.isFinite()) throw new RangeError(`${label} must be finite`);
  return parsed;
}

/** Solves the annual nominal yield from a clean price using Newton with bisection fallback. */
export function yieldFromCleanPrice(input: YieldFromCleanPriceInput): YieldSolution {
  const targetPrice = finiteDecimal(input.cleanPrice, "Clean price");
  if (targetPrice.lte(0)) throw new RangeError("Clean price must be positive");

  const frequency = input.paymentFrequencyPerYear;
  if (!Number.isInteger(frequency) || frequency <= 0) {
    throw new RangeError("Payment frequency must be a positive integer");
  }

  const maxIterations = input.maxIterations ?? 100;
  if (!Number.isInteger(maxIterations) || maxIterations < 1) {
    throw new RangeError("Iteration limit must be a positive integer");
  }

  const priceTolerance = finiteDecimal(input.priceTolerance ?? "1e-12", "Price tolerance");
  if (!priceTolerance.isPositive()) throw new RangeError("Price tolerance must be positive");

  const cleanPriceAt = (yieldRate: Decimal): Decimal =>
    priceBond({ ...input, yieldRate }).cleanPrice;

  const zero = new YieldDecimal(0);
  const zeroYieldPrice = cleanPriceAt(zero);
  if (zeroYieldPrice.minus(targetPrice).abs().lte(priceTolerance)) {
    return { yieldRate: zero, iterations: 0, method: "newton" };
  }

  let lower: Decimal;
  let upper: Decimal;
  let lowerPrice: Decimal;
  let upperPrice: Decimal;
  if (targetPrice.gt(zeroYieldPrice)) {
    // Yield cannot reach -frequency because its periodic discount base would be zero.
    const distanceFromBoundary = new YieldDecimal("1e-12");
    lower = new YieldDecimal(-frequency).plus(distanceFromBoundary);
    lowerPrice = cleanPriceAt(lower);
    if (lowerPrice.lt(targetPrice)) {
      throw new RangeError("Clean price is outside the supported yield range");
    }

    upper = zero;
    upperPrice = zeroYieldPrice;
  } else {
    lower = zero;
    lowerPrice = zeroYieldPrice;
    upper = new YieldDecimal(1);
    upperPrice = cleanPriceAt(upper);
    let expansions = 0;
    while (upperPrice.gt(targetPrice) && expansions < 32) {
      upper = upper.mul(2).plus(1);
      upperPrice = cleanPriceAt(upper);
      expansions += 1;
    }
    if (upperPrice.gt(targetPrice)) {
      throw new RangeError("Could not bracket yield for the supplied clean price");
    }
  }

  let yieldRate = input.initialYield === undefined
    ? lower.plus(upper).div(2)
    : finiteDecimal(input.initialYield, "Initial yield");
  if (yieldRate.lte(-frequency)) {
    throw new RangeError("Initial yield must be greater than negative payment frequency");
  }
  if (yieldRate.lte(lower) || yieldRate.gte(upper)) {
    yieldRate = lower.plus(upper).div(2);
  }

  let usedBisection = false;
  for (let iteration = 1; iteration <= maxIterations; iteration += 1) {
    const currentPrice = cleanPriceAt(yieldRate);
    const residual = currentPrice.minus(targetPrice);
    if (residual.abs().lte(priceTolerance)) {
      return {
        yieldRate,
        iterations: iteration,
        method: usedBisection ? "bisection" : "newton",
      };
    }

    if (residual.isPositive()) {
      lower = yieldRate;
      lowerPrice = currentPrice;
    } else {
      upper = yieldRate;
      upperPrice = currentPrice;
    }

    const midpoint = lower.plus(upper).div(2);
    const stepSize = YieldDecimal.max(yieldRate.abs().mul("1e-6"), new YieldDecimal("1e-7"));
    const left = YieldDecimal.max(yieldRate.minus(stepSize), lower);
    const right = YieldDecimal.min(yieldRate.plus(stepSize), upper);
    let nextYield = midpoint;

    if (right.gt(left)) {
      const derivative = cleanPriceAt(right).minus(cleanPriceAt(left)).div(right.minus(left));
      if (derivative.isFinite() && !derivative.isZero()) {
        const newtonYield = yieldRate.minus(residual.div(derivative));
        if (newtonYield.gt(lower) && newtonYield.lt(upper)) {
          nextYield = newtonYield;
        } else {
          usedBisection = true;
        }
      } else {
        usedBisection = true;
      }
    } else {
      usedBisection = true;
    }

    yieldRate = nextYield;
  }

  // Keep the tracked prices explicit so diagnostics never depend on stale or non-finite values.
  if (!lowerPrice.isFinite() || !upperPrice.isFinite()) {
    throw new Error("Yield solver failed: non-finite price encountered while bracketing");
  }
  throw new Error(`Yield solver did not converge within ${maxIterations} iterations`);
}
