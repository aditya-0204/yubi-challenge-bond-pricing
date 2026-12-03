import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MongoMemoryServer } from "mongodb-memory-server";
import { connectToDatabase, disconnectFromDatabase } from "../src/server/config/db.js";
import { createApp } from "../src/server/app.js";
import { Bond, PricingResult } from "../src/server/models/index.js";

const terms = {
  faceValue: 100,
  couponRate: 0.05,
  paymentFrequencyPerYear: 1 as const,
  settlementDate: "2026-01-01",
  maturityDate: "2028-01-01",
  dayCountConvention: "ACT/ACT ICMA" as const,
  currency: "USD",
};

describe("pricing API with a test database", () => {
  let server: MongoMemoryServer;
  const app = createApp();

  beforeAll(async () => {
    server = await MongoMemoryServer.create({ binary: { version: "7.0.14" } });
    await connectToDatabase({ uri: server.getUri("yubi_pricing_e2e_test"), timeoutMs: 10_000 });
  }, 1_800_000);

  beforeEach(async () => {
    await Promise.all([Bond.deleteMany({}), PricingResult.deleteMany({})]);
  });

  afterAll(async () => {
    await disconnectFromDatabase();
    if (server !== undefined) await server.stop();
  });

  it("prices an HTTP request and persists the result in MongoDB", async () => {
    const bond = await Bond.create({
      faceValue: String(terms.faceValue),
      couponRate: String(terms.couponRate),
      paymentFrequencyPerYear: terms.paymentFrequencyPerYear,
      settlementDate: terms.settlementDate,
      maturityDate: terms.maturityDate,
      dayCountConvention: terms.dayCountConvention,
      currency: terms.currency,
    });

    const response = await request(app)
      .post("/api/price")
      .send({ terms, yieldRate: 0.06, bondId: bond._id.toString() })
      .expect(200);

    expect(response.body.saved).toBe(true);
    expect(Number(response.body.price)).toBeCloseTo(98.1666, 4);
    expect(mongoose.connection.readyState).toBe(1);
    const saved = await PricingResult.findOne({ bondId: bond._id }).orFail();
    expect(saved.cleanPrice).toBe(response.body.price);
    expect(saved.yieldRate).toBe(response.body.yieldRate);
    expect(saved.bondId.toString()).toBe(bond._id.toString());
  });
});
