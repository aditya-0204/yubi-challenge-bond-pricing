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

export const decimalStringSchema = z
  .string()
  .regex(/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/, {
    message: "Expected a finite decimal value encoded as a string",
  })
  .refine((value) => Number.isFinite(Number(value)), {
    message: "Decimal output must be finite",
  });
export const positiveDecimalStringSchema = decimalStringSchema.refine((value) => Number(value) > 0, {
  message: "Price output must be positive",
});

export const nonnegativeDecimalStringSchema = decimalStringSchema.refine((value) => Number(value) >= 0, {
  message: "Expected a nonnegative decimal value",
});

export const currencyCodeSchema = z.string().regex(/^[A-Z]{3}$/, {
  message: "Expected a three-letter uppercase currency code",
});

export const dayCountConventionSchema = z.enum([
  "ACT/ACT",
  "ACT/360",
  "ACT/365",
  "ACT/365F",
  "ACT/ACT ICMA",
  "30/360",
  "30E/360",
]);

export const businessDayConventionSchema = z.enum([
  "unadjusted",
  "following",
  "modified following",
  "preceding",
]);

export const bondTermsSchema = z
  .object({
    faceValue: positiveAmountSchema,
    couponRate: rateSchema.nonnegative(),
    paymentFrequencyPerYear: z.union([z.literal(1), z.literal(2), z.literal(4), z.literal(12)]),
    settlementDate: isoDateSchema,
    maturityDate: isoDateSchema,
    dayCountConvention: dayCountConventionSchema,
    businessDayConvention: businessDayConventionSchema.optional(),
    holidays: z.array(isoDateSchema).max(10_000).optional(),
    currency: currencyCodeSchema,
  })
  .refine((terms) => terms.maturityDate > terms.settlementDate, {
    path: ["maturityDate"],
    message: "Maturity date must be after settlement date",
  });

const optionalBondIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/).optional();

export const priceRequestSchema = z.union([
  z.object({
    terms: bondTermsSchema,
    yieldRate: rateSchema,
    bondId: optionalBondIdSchema,
  }).strict(),
  z.object({
    terms: bondTermsSchema,
    marketData: z.lazy(() => marketDataSchema),
    bondId: optionalBondIdSchema,
  }).strict(),
]);

export const pricingApiResponseSchema = z.object({
  price: positiveDecimalStringSchema,
  dirtyPrice: positiveDecimalStringSchema,
  accruedInterest: nonnegativeDecimalStringSchema,
  yieldRate: decimalStringSchema,
  yieldSource: z.enum(["request", "curve-linear", "curve-flat"]),
  macaulayDuration: positiveDecimalStringSchema,
  modifiedDuration: positiveDecimalStringSchema,
  convexity: nonnegativeDecimalStringSchema,
  cashFlows: z.array(z.object({
    date: isoDateSchema,
    coupon: nonnegativeDecimalStringSchema,
    principal: nonnegativeDecimalStringSchema,
    total: nonnegativeDecimalStringSchema,
  })).min(1),
  saved: z.boolean(),
});

export const priceResponseSchema = z.object({
  price: positiveDecimalStringSchema,
});

export const yieldRequestSchema = z.object({
  terms: bondTermsSchema,
  price: positiveAmountSchema,
});

export const yieldResponseSchema = z.object({
  yieldRate: decimalStringSchema,
});

export const bulkPriceRequestSchema = z.object({
  // Validate the envelope and batch bound here. The API validates each item separately so one
  // malformed item can be reported in place without discarding successful neighboring prices.
  items: z.array(z.unknown()).min(1).max(MAX_BATCH_SIZE),
});

export const bulkPriceResponseSchema = z.object({
  results: z.array(z.union([
    pricingApiResponseSchema,
    z.object({
      error: z.object({
        code: z.string().min(1),
        message: z.string().min(1),
        details: z.array(z.unknown()).optional(),
      }),
    }),
  ])).min(1).max(MAX_BATCH_SIZE),
});

export const elasticityObservationSchema = z.object({
  price: positiveAmountSchema,
  quantity: finiteNumberSchema.nonnegative(),
});

export const elasticityRequestSchema = z.union([
  z.object({ observations: z.array(elasticityObservationSchema).min(2).max(10_000) }),
  z.object({
    referencePrice: positiveAmountSchema,
    referenceQuantity: positiveAmountSchema,
    newPrice: positiveAmountSchema,
    newQuantity: finiteNumberSchema.nonnegative(),
  }),
]);

export const elasticityResponseSchema = z.object({
  elasticity: decimalStringSchema,
});

export const marketObservationSchema = z.object({
  benchmarkId: z.string().trim().min(1).max(64),
  yieldRate: rateSchema,
});

export const marketYieldCurvePointSchema = z.object({
  tenorYears: positiveAmountSchema,
  yieldRate: rateSchema,
});

export const marketDataSchema = z.object({
  asOfDate: isoDateSchema,
  currency: currencyCodeSchema,
  yieldCurve: z.array(marketYieldCurvePointSchema).min(1).max(MAX_MARKET_OBSERVATIONS),
  creditSpread: rateSchema.nonnegative(),
});

export const pricingResultSchema = z.object({
  bondId: z.string().min(1),
  asOfDate: isoDateSchema,
  yieldRate: decimalStringSchema,
  dirtyPrice: positiveDecimalStringSchema,
  accruedInterest: nonnegativeDecimalStringSchema,
  cleanPrice: positiveDecimalStringSchema,
  macaulayDuration: positiveDecimalStringSchema,
  modifiedDuration: positiveDecimalStringSchema,
  convexity: nonnegativeDecimalStringSchema,
});

export type BondTerms = z.infer<typeof bondTermsSchema>;
export type PriceRequest = z.infer<typeof priceRequestSchema>;
export type PriceResponse = z.infer<typeof priceResponseSchema>;
export type PricingApiResponse = z.infer<typeof pricingApiResponseSchema>;
export type YieldRequest = z.infer<typeof yieldRequestSchema>;
export type YieldResponse = z.infer<typeof yieldResponseSchema>;
export type BulkPriceRequest = z.infer<typeof bulkPriceRequestSchema>;
export type BulkPriceResponse = z.infer<typeof bulkPriceResponseSchema>;
export type ElasticityRequest = z.infer<typeof elasticityRequestSchema>;
export type ElasticityResponse = z.infer<typeof elasticityResponseSchema>;
export type MarketObservation = z.infer<typeof marketObservationSchema>;
export type MarketYieldCurvePoint = z.infer<typeof marketYieldCurvePointSchema>;
export type MarketData = z.infer<typeof marketDataSchema>;
export type PricingResult = z.infer<typeof pricingResultSchema>;
