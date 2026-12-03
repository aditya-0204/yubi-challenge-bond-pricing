import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MongoMemoryServer } from "mongodb-memory-server";
import { connectToDatabase, disconnectFromDatabase } from "../src/server/config/db.js";
import { Bond, MarketData, PricingResult } from "../src/server/models/index.js";

const validBond = {
  faceValue: "1000.00",
  couponRate: "0.08",
  paymentFrequencyPerYear: 2 as const,
  settlementDate: "2026-01-15",
  maturityDate: "2031-01-15",
  dayCountConvention: "ACT/ACT ICMA" as const,
  currency: "INR",
};

const validMarketData = {
  asOfDate: "2026-01-15",
  currency: "INR",
  yieldCurve: [
    { tenorYears: 1, yieldRate: "0.069" },
    { tenorYears: 5, yieldRate: "0.071" },
  ],
  creditSpread: "0.0125",
};

const validPricingResult = {
  asOfDate: "2026-01-15",
  yieldRate: "0.075",
  dirtyPrice: "1024.5801",
  accruedInterest: "0.0412",
  cleanPrice: "1024.5389",
  macaulayDuration: "4.1",
  modifiedDuration: "3.8163",
  convexity: "18.75",
};

describe("Mongoose model validation", () => {
  it("rejects invalid bond terms and decimal strings", async () => {
    const invalidCoupon = new Bond({ ...validBond, couponRate: "NaN" });
    const invalidDates = new Bond({ ...validBond, maturityDate: "2025-02-29" });
    const invalidOrdering = new Bond({ ...validBond, maturityDate: "2026-01-15" });

    await expect(invalidCoupon.validate()).rejects.toThrow();
    await expect(invalidDates.validate()).rejects.toThrow();
    await expect(invalidOrdering.validate()).rejects.toThrow(/Maturity date must be after settlement date/);
  });

  it("rejects an empty yield curve, invalid tenor, and negative credit spread", async () => {
    const emptyCurve = new MarketData({ ...validMarketData, yieldCurve: [] });
    const zeroTenor = new MarketData({
      ...validMarketData,
      yieldCurve: [{ tenorYears: 0, yieldRate: "0.071" }],
    });
    const negativeSpread = new MarketData({ ...validMarketData, creditSpread: "-0.01" });

    await expect(emptyCurve.validate()).rejects.toThrow();
    await expect(zeroTenor.validate()).rejects.toThrow();
    await expect(negativeSpread.validate()).rejects.toThrow();
  });

  it("rejects invalid decimal strings in pricing results", async () => {
    const result = new PricingResult({
      ...validPricingResult,
      bondId: "507f1f77bcf86cd799439011",
      dirtyPrice: "Infinity",
    });
    await expect(result.validate()).rejects.toThrow();
  });
});

describe("Mongoose model persistence with mongodb-memory-server", () => {
  let server: MongoMemoryServer;

  beforeAll(async () => {
    server = await MongoMemoryServer.create({ binary: { version: "7.0.14" } });
    await connectToDatabase({ uri: server.getUri("yubi_models_test"), timeoutMs: 10_000 });
  }, 1_800_000);

  beforeEach(async () => {
    await Promise.all([Bond.deleteMany({}), MarketData.deleteMany({}), PricingResult.deleteMany({})]);
  });

  afterAll(async () => {
    await disconnectFromDatabase();
    if (server !== undefined) await server.stop();
  });

  it("saves bonds, market curves, and pricing results with decimal strings", async () => {
    const bond = await Bond.create(validBond);
    const marketData = await MarketData.create(validMarketData);
    const pricingResult = await PricingResult.create({
      ...validPricingResult,
      bondId: bond._id,
    });

    const savedBond = await Bond.findById(bond._id).orFail();
    const savedMarketData = await MarketData.findById(marketData._id).orFail();
    const savedPricingResult = await PricingResult.findById(pricingResult._id).orFail();

    expect(typeof savedBond.faceValue).toBe("string");
    expect(savedBond.faceValue).toBe("1000.00");
    expect(typeof savedBond.couponRate).toBe("string");
    expect(typeof savedMarketData.yieldCurve[0]?.yieldRate).toBe("string");
    expect(typeof savedMarketData.creditSpread).toBe("string");
    expect(typeof savedPricingResult.cleanPrice).toBe("string");
    expect(savedPricingResult.cleanPrice).toBe("1024.5389");
    expect(savedPricingResult.bondId.toString()).toBe(bond._id.toString());
  });
});
