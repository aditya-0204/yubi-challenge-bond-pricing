import { performance } from "node:perf_hooks";
import type { PriceRequest } from "../src/shared/schemas.js";
import { getBulkWorkerCount, priceSequentially, runPricingWorkerPool } from "../src/server/workers/bulkPricingPool.js";

const itemCount = Number(process.argv[2] ?? 256);
if (!Number.isSafeInteger(itemCount) || itemCount < 1 || itemCount > 1_000) {
  throw new Error("Provide an item count between 1 and 1000");
}

const requests: PriceRequest[] = Array.from({ length: itemCount }, (_, index) => ({
  terms: {
    faceValue: 100,
    couponRate: 0.05,
    paymentFrequencyPerYear: 1,
    settlementDate: "2026-01-01",
    maturityDate: "2031-01-01",
    dayCountConvention: "ACT/ACT ICMA",
    currency: "USD",
  },
  yieldRate: 0.03 + (index % 12) * 0.0025,
}));

const sequentialStart = performance.now();
const sequential = priceSequentially(requests);
const sequentialMs = performance.now() - sequentialStart;

const workerStart = performance.now();
const parallel = await runPricingWorkerPool(requests);
const workerMs = performance.now() - workerStart;

if (JSON.stringify(parallel) !== JSON.stringify(sequential)) {
  throw new Error("Worker and sequential pricing results differ");
}

console.log(JSON.stringify({
  items: itemCount,
  workerCount: getBulkWorkerCount(itemCount),
  sequentialMs: Number(sequentialMs.toFixed(2)),
  workerPoolMs: Number(workerMs.toFixed(2)),
  speedup: Number((sequentialMs / workerMs).toFixed(2)),
  resultsMatch: true,
}, null, 2));
