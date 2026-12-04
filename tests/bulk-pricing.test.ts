import { describe, expect, it } from "vitest";
import type { PriceRequest, PricingApiResponse } from "../src/shared/schemas.js";
import { MAX_BULK_WORKERS, getBulkWorkerCount, runPricingWorkerPool } from "../src/server/workers/bulkPricingPool.js";
import { priceSequentially } from "../src/server/workers/bulkPricingPool.js";

const terms = {
  faceValue: 100,
  couponRate: 0.05,
  paymentFrequencyPerYear: 1 as const,
  settlementDate: "2026-01-01",
  maturityDate: "2028-01-01",
  dayCountConvention: "ACT/ACT ICMA" as const,
  currency: "USD",
};

const requests: PriceRequest[] = [
  { terms, yieldRate: 0.06 },
  { terms, yieldRate: 0.04 },
  { terms, yieldRate: 0.075 },
  { terms, marketData: {
    asOfDate: "2026-01-01",
    currency: "USD",
    yieldCurve: [{ tenorYears: 1, yieldRate: 0.04 }, { tenorYears: 3, yieldRate: 0.06 }],
    creditSpread: 0.01,
  } },
];

const fakeWorkerResult: PricingApiResponse = {
  price: "1",
  dirtyPrice: "1",
  accruedInterest: "0",
  yieldRate: "0",
  yieldSource: "request",
  macaulayDuration: "1",
  modifiedDuration: "1",
  convexity: "0",
  cashFlows: [{ date: "2028-01-01", coupon: "0", principal: "1", total: "1" }],
  saved: false,
};

describe("bulk pricing worker pool", () => {
  it("returns ordered outputs exactly equal to sequential single-item calculations", async () => {
    const [parallel, sequential] = await Promise.all([
      runPricingWorkerPool(requests, 2),
      Promise.resolve(priceSequentially(requests)),
    ]);

    expect(parallel).toEqual(sequential);
    expect(parallel.map((outcome) => "result" in outcome ? outcome.result.yieldSource : null)).toEqual([
      "request", "request", "request", "curve-linear",
    ]);
  });

  it("bounds workers to the request count and configured maximum", () => {
    expect(getBulkWorkerCount(0, "4")).toBe(0);
    expect(getBulkWorkerCount(2, "4")).toBe(2);
    expect(getBulkWorkerCount(20, "12")).toBe(MAX_BULK_WORKERS);
    expect(() => getBulkWorkerCount(2, "0")).toThrow(/positive integer/);
  });

  it("converts a crashed worker into an item error and continues queued work", async () => {
    const source = `import { parentPort } from 'node:worker_threads';\nparentPort.on('message', task => { if (task.request.yieldRate === 0.02) process.exit(1); parentPort.postMessage({ id: task.id, result: ${JSON.stringify(fakeWorkerResult)} }); });`;
    const workerUrl = new URL(`data:text/javascript,${encodeURIComponent(source)}`);
    const crashRequests: PriceRequest[] = [
      { terms, yieldRate: 0.01 },
      { terms, yieldRate: 0.02 },
      { terms, yieldRate: 0.03 },
    ];

    const outcomes = await runPricingWorkerPool(crashRequests, 1, workerUrl);

    expect(outcomes).toEqual([
      { result: fakeWorkerResult },
      { error: { code: "PRICING_WORKER_CRASHED", message: "Pricing worker exited unexpectedly with code 1" } },
      { result: fakeWorkerResult },
    ]);
  });
});
