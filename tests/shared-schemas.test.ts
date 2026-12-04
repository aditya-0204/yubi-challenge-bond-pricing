import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  bondTermsSchema,
  bulkPriceRequestSchema,
  bulkPriceResponseSchema,
  elasticityRequestSchema,
  elasticityResponseSchema,
  isoDateSchema,
  marketDataSchema,
  MAX_BATCH_SIZE,
  priceRequestSchema,
  priceResponseSchema,
  yieldResponseSchema,
} from "../src/shared/index.js";

const validSamples = JSON.parse(
  readFileSync(new URL("./fixtures/valid-inputs.json", import.meta.url), "utf8"),
) as Record<string, unknown>;
const invalidSamples = JSON.parse(
  readFileSync(new URL("./fixtures/invalid-inputs.json", import.meta.url), "utf8"),
) as Record<string, unknown>;

describe("shared API schemas", () => {
  it("accepts sample price, elasticity, and market data inputs", () => {
    expect(priceRequestSchema.safeParse(validSamples.priceRequest).success).toBe(true);
    expect(bulkPriceRequestSchema.safeParse(validSamples.bulkPriceRequest).success).toBe(true);
    expect(elasticityRequestSchema.safeParse(validSamples.elasticityRequest).success).toBe(true);
    expect(marketDataSchema.safeParse(validSamples.marketData).success).toBe(true);
  });

  it("accepts decimal outputs as strings and rejects non-decimal strings", () => {
    expect(priceResponseSchema.safeParse({ price: "1000.125" }).success).toBe(true);
    expect(yieldResponseSchema.safeParse(validSamples.yieldResponse).success).toBe(true);
    expect(elasticityResponseSchema.safeParse({ elasticity: "-0.8" }).success).toBe(true);
    expect(elasticityResponseSchema.safeParse(validSamples.elasticityResponse).success).toBe(true);
    expect(bulkPriceResponseSchema.safeParse(validSamples.bulkPriceResponse).success).toBe(true);
    expect(priceResponseSchema.safeParse({ price: "Infinity" }).success).toBe(false);
    expect(priceResponseSchema.safeParse({ price: "NaN" }).success).toBe(false);
  });

  it("rejects impossible dates, invalid term ranges, and maturity on or before settlement", () => {
    expect(isoDateSchema.safeParse(invalidSamples.impossibleDate).success).toBe(false);
    expect(bondTermsSchema.safeParse(invalidSamples.maturityBeforeSettlement).success).toBe(false);
    expect(bondTermsSchema.safeParse(invalidSamples.negativeCouponTerms).success).toBe(false);
    expect(isoDateSchema.safeParse("2024-02-29").success).toBe(true);
  });

  it("validates optional business-day conventions and holiday dates", () => {
    const terms = (validSamples.priceRequest as { terms: Record<string, unknown> }).terms;
    expect(bondTermsSchema.safeParse({
      ...terms,
      businessDayConvention: "modified following",
      holidays: ["2027-01-01"],
    }).success).toBe(true);
    expect(bondTermsSchema.safeParse({
      ...terms,
      businessDayConvention: "modified-following",
    }).success).toBe(false);
    expect(bondTermsSchema.safeParse({
      ...terms,
      holidays: ["2027-02-30"],
    }).success).toBe(false);
  });

  it("rejects NaN, Infinity, and oversized bulk requests", () => {
    const terms = (validSamples.priceRequest as { terms: unknown }).terms;
    expect(priceRequestSchema.safeParse({ terms, yieldRate: Number.NaN }).success).toBe(false);
    expect(priceRequestSchema.safeParse({
      terms,
      yieldRate: Number.POSITIVE_INFINITY,
    }).success).toBe(false);
    expect(bulkPriceRequestSchema.safeParse({ items: Array.from({ length: MAX_BATCH_SIZE + 1 }, () => validSamples.priceRequest) }).success).toBe(false);
  });
});
