import { Decimal } from "decimal.js";

const ElasticityDecimal = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_EVEN });

export interface PriceQuantityObservation {
  readonly price: Decimal.Value;
  readonly quantity: Decimal.Value;
}

/**
 * Midpoint (arc) price elasticity between the first and last observations:
 * ((Q2-Q1) / ((Q1+Q2)/2)) / ((P2-P1) / ((P1+P2)/2)).
 */
export function priceElasticityOfDemand(observations: readonly PriceQuantityObservation[]): Decimal {
  if (observations.length < 2) {
    throw new RangeError("At least two price-quantity observations are required");
  }

  const first = observations[0];
  const last = observations[observations.length - 1];
  if (first === undefined || last === undefined) {
    throw new RangeError("At least two price-quantity observations are required");
  }

  const price1 = new ElasticityDecimal(first.price);
  const quantity1 = new ElasticityDecimal(first.quantity);
  const price2 = new ElasticityDecimal(last.price);
  const quantity2 = new ElasticityDecimal(last.quantity);
  if (![price1, quantity1, price2, quantity2].every((value) => value.isFinite())) {
    throw new RangeError("Price and quantity observations must be finite");
  }
  if (price1.lte(0) || price2.lte(0)) {
    throw new RangeError("Prices must be positive to calculate elasticity");
  }
  if (quantity1.isNegative() || quantity2.isNegative()) {
    throw new RangeError("Quantities cannot be negative");
  }
  if (price1.eq(price2)) {
    throw new RangeError("Distinct endpoint prices are required to calculate elasticity");
  }

  const quantitySum = quantity1.plus(quantity2);
  if (quantitySum.isZero()) {
    throw new RangeError("Positive quantity data is required to calculate elasticity");
  }

  return quantity2
    .minus(quantity1)
    .mul(price1.plus(price2))
    .div(quantitySum.mul(price2.minus(price1)));
}
