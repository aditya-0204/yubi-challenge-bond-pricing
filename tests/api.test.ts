import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../src/server/app.js";

const terms = {
  faceValue: 100,
  couponRate: 0.05,
  paymentFrequencyPerYear: 1,
  settlementDate: "2026-01-01",
  maturityDate: "2028-01-01",
  dayCountConvention: "ACT/ACT ICMA",
  currency: "USD",
};

const directYieldRequest = { terms, yieldRate: 0.06 };
const marketData = {
  asOfDate: "2026-01-01",
  currency: "USD",
  yieldCurve: [
    { tenorYears: 1, yieldRate: 0.04 },
    { tenorYears: 3, yieldRate: 0.06 },
  ],
  creditSpread: 0.01,
};

describe("HTTP API", () => {
  const app = createApp();

  it("returns a healthy status without requiring MongoDB", async () => {
    await request(app).get("/api/health").expect(200, { status: "ok" });
  });

  it("prices from a supplied yield", async () => {
    const response = await request(app).post("/api/price").send(directYieldRequest).expect(200);

    expect(Number(response.body.price)).toBeCloseTo(98.1666, 4);
    expect(response.body.yieldRate).toBe("0.06");
    expect(response.body.yieldSource).toBe("request");
    expect(response.body.saved).toBe(false);
    expect(response.body.cashFlows).toEqual([
      { date: "2027-01-01", coupon: "5", principal: "0", total: "5" },
      { date: "2028-01-01", coupon: "5", principal: "100", total: "105" },
    ]);
  });

  it("prices at a settlement date between coupon dates and includes accrued interest", async () => {
    const response = await request(app)
      .post("/api/price")
      .send({ terms: { ...terms, settlementDate: "2026-07-01" }, yieldRate: 0.06 })
      .expect(200);

    expect(Number(response.body.accruedInterest)).toBeGreaterThan(0);
    expect(Number(response.body.dirtyPrice)).toBeGreaterThan(Number(response.body.price));
  });

  it("discounts on adjusted dates without shifting unadjusted accrual periods", async () => {
    const baseTerms = {
      ...terms,
      settlementDate: "2026-07-01",
      maturityDate: "2028-01-02",
    };
    const [unadjusted, adjusted] = await Promise.all([
      request(app).post("/api/price").send({ terms: baseTerms, yieldRate: 0.06 }).expect(200),
      request(app).post("/api/price").send({
        terms: { ...baseTerms, businessDayConvention: "following" },
        yieldRate: 0.06,
      }).expect(200),
    ]);

    expect(adjusted.body.cashFlows.map((flow: { date: string }) => flow.date)).toEqual([
      "2027-01-04",
      "2028-01-03",
    ]);
    expect(adjusted.body.accruedInterest).toBe(unadjusted.body.accruedInterest);
    expect(adjusted.body.dirtyPrice).not.toBe(unadjusted.body.dirtyPrice);
  });

  it("prices from a linearly interpolated curve plus credit spread", async () => {
    const response = await request(app)
      .post("/api/price")
      .send({ terms, marketData })
      .expect(200);

    // Two-year tenor: interpolate 4% at one year and 6% at three years -> 5%,
    // then add the supplied 1% credit spread -> 6% pricing yield.
    expect(response.body.yieldRate).toBe("0.06");
    expect(response.body.yieldSource).toBe("curve-linear");
    expect(Number(response.body.price)).toBeCloseTo(98.1666, 4);
  });

  it("uses flat endpoint extrapolation when the maturity is outside the curve", async () => {
    const shortTerms = { ...terms, maturityDate: "2027-01-01" };
    const response = await request(app)
      .post("/api/price")
      .send({ terms: shortTerms, marketData })
      .expect(200);
    expect(response.body.yieldRate).toBe("0.05");
    expect(response.body.yieldSource).toBe("curve-flat");
  });

  it("solves yield from the returned clean price", async () => {
    const midPeriodTerms = { ...terms, settlementDate: "2026-07-01" };
    const priceResponse = await request(app)
      .post("/api/price")
      .send({ terms: midPeriodTerms, yieldRate: 0.06 })
      .expect(200);
    const yieldResponse = await request(app)
      .post("/api/yield")
      .send({ terms: midPeriodTerms, price: Number(priceResponse.body.price) })
      .expect(200);
    expect(Number(yieldResponse.body.yieldRate)).toBeCloseTo(0.06, 7);
  });

  it("calculates price elasticity from supplied observations", async () => {
    const response = await request(app)
      .post("/api/elasticity")
      .send({ observations: [{ price: 100, quantity: 100 }, { price: 110, quantity: 80 }] })
      .expect(200);
    expect(Number(response.body.elasticity)).toBeCloseTo(-7 / 3, 12);
  });

  it("prices bulk items in order with outputs exactly matching single-thread pricing", async () => {
    const secondRequest = { terms, yieldRate: 0.04 };
    const response = await request(app)
      .post("/api/price/bulk")
      .send({ items: [directYieldRequest, secondRequest, { terms, marketData }] })
      .expect(200);
    expect(response.body.results).toHaveLength(3);
    expect(response.body.results[0].yieldSource).toBe("request");
    expect(response.body.results[1].yieldRate).toBe("0.04");
    expect(response.body.results[2].yieldSource).toBe("curve-linear");

    const singles = await Promise.all([directYieldRequest, secondRequest, { terms, marketData }].map(async (item) => {
      const single = await request(app).post("/api/price").send(item).expect(200);
      return single.body;
    }));
    expect(response.body.results).toEqual(singles);
  });

  it("returns validation and calculation errors per item without losing neighboring results", async () => {
    const response = await request(app)
      .post("/api/price/bulk")
      .send({ items: [directYieldRequest, { terms: { ...terms, faceValue: 0 }, yieldRate: 0.06 }, { terms, yieldRate: -1.2 }, { terms, yieldRate: 0.04 }] })
      .expect(200);

    expect(response.body.results).toHaveLength(4);
    expect(response.body.results[0].yieldRate).toBe("0.06");
    expect(response.body.results[1].error.code).toBe("VALIDATION_ERROR");
    expect(response.body.results[2].error.code).toBe("INVALID_FINANCIAL_INPUT");
    expect(response.body.results[3].yieldRate).toBe("0.04");
  });

  it("returns validation details for bad input", async () => {
    const response = await request(app)
      .post("/api/price")
      .send({ terms: { ...terms, faceValue: 0 }, yieldRate: 0.06 })
      .expect(422);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.details).toBeInstanceOf(Array);
  });

  it("returns 422 when a bulk batch exceeds the schema limit", async () => {
    const response = await request(app)
      .post("/api/price/bulk")
      .send({ items: Array.from({ length: 1_001 }, () => directYieldRequest) })
      .expect(422);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns a clear 400 for malformed JSON", async () => {
    const response = await request(app)
      .post("/api/price")
      .set("Content-Type", "application/json")
      .send("{\"terms\":")
      .expect(400);
    expect(response.body.error.code).toBe("MALFORMED_JSON");
  });

  it("returns 413 for a body larger than the configured limit", async () => {
    const response = await request(app)
      .post("/api/price")
      .set("Content-Type", "application/json")
      .send(" ".repeat(1_048_577))
      .expect(413);
    expect(response.body.error.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("returns the price even when the persistence adapter rejects the save", async () => {
    const savePricingResult = vi.fn(async () => {
      throw new Error("database unavailable");
    });
    const appWithFailingPersistence = createApp({ savePricingResult });
    const response = await request(appWithFailingPersistence)
      .post("/api/price")
      .send({ ...directYieldRequest, bondId: "507f1f77bcf86cd799439011" })
      .expect(200);

    expect(response.body.price).toBeDefined();
    expect(response.body.saved).toBe(false);
    expect(savePricingResult).toHaveBeenCalledOnce();
  });
});
