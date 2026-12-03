import { z } from "zod";

export const MAX_BATCH_SIZE = 1_000;
export const MAX_MARKET_OBSERVATIONS = 1_000;

const finiteNumberSchema = z.number().finite();
const positiveAmountSchema = finiteNumberSchema.positive();
const rateSchema = finiteNumberSchema;

function isCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12) return false;

  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysPerMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const daysInMonth = daysPerMonth[month - 1];
  return daysInMonth !== undefined && day >= 1 && day <= daysInMonth;
}

export const isoDateSchema = z.string().refine(isCalendarDate, {
  message: "Expected a real calendar date in YYYY-MM-DD format",
});

const decimalOutputSchema = z
  .string()
  .regex(/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/, {
    message: "Expected a finite decimal value encoded as a string",
  })
  .refine((value) => Number.isFinite(Number(value)), {
    message: "Decimal output must be finite",
  });
const positiveDecimalOutputSchema = decimalOutputSchema.refine((value) => Number(value) > 0, {
  message: "Price output must be positive",
});

const currencySchema = z.string().regex(/^[A-Z]{3}$/, {
  message: "Expected a three-letter uppercase currency code",
});

export const bondTermsSchema = z
  .object({
    faceValue: positiveAmountSchema,
    couponRate: rateSchema.nonnegative(),
    paymentFrequencyPerYear: z.union([z.literal(1), z.literal(2), z.literal(4), z.literal(12)]),
    settlementDate: isoDateSchema,
    maturityDate: isoDateSchema,
    dayCountConvention: z.enum([
      "ACT/ACT",
      "ACT/360",
      "ACT/365",
      "ACT/365F",
      "ACT/ACT ICMA",
      "30/360",
      "30E/360",
    ]),
    currency: currencySchema,
  })
  .refine((terms) => terms.maturityDate > terms.settlementDate, {
    path: ["maturityDate"],
    message: "Maturity date must be after settlement date",
  });

export const priceRequestSchema = z.object({
  terms: bondTermsSchema,
  yieldRate: rateSchema,
});

export const priceResponseSchema = z.object({
  price: positiveDecimalOutputSchema,
});

export const yieldRequestSchema = z.object({
  terms: bondTermsSchema,
  price: positiveAmountSchema,
});

export const yieldResponseSchema = z.object({
  yieldRate: decimalOutputSchema,
});

export const bulkPriceRequestSchema = z.object({
  items: z.array(priceRequestSchema).min(1).max(MAX_BATCH_SIZE),
});

export const bulkPriceResponseSchema = z.object({
  results: z.array(priceResponseSchema).min(1).max(MAX_BATCH_SIZE),
});

export const elasticityRequestSchema = z.object({
  referencePrice: positiveAmountSchema,
  referenceQuantity: positiveAmountSchema,
  newPrice: positiveAmountSchema,
  newQuantity: finiteNumberSchema.nonnegative(),
});

export const elasticityResponseSchema = z.object({
  elasticity: decimalOutputSchema,
});

export const marketObservationSchema = z.object({
  benchmarkId: z.string().trim().min(1).max(64),
  yieldRate: rateSchema,
});

export const marketDataSchema = z.object({
  asOfDate: isoDateSchema,
  currency: currencySchema,
  observations: z.array(marketObservationSchema).min(1).max(MAX_MARKET_OBSERVATIONS),
});

export type BondTerms = z.infer<typeof bondTermsSchema>;
export type PriceRequest = z.infer<typeof priceRequestSchema>;
export type PriceResponse = z.infer<typeof priceResponseSchema>;
export type YieldRequest = z.infer<typeof yieldRequestSchema>;
export type YieldResponse = z.infer<typeof yieldResponseSchema>;
export type BulkPriceRequest = z.infer<typeof bulkPriceRequestSchema>;
export type BulkPriceResponse = z.infer<typeof bulkPriceResponseSchema>;
export type ElasticityRequest = z.infer<typeof elasticityRequestSchema>;
export type ElasticityResponse = z.infer<typeof elasticityResponseSchema>;
export type MarketObservation = z.infer<typeof marketObservationSchema>;
export type MarketData = z.infer<typeof marketDataSchema>;
