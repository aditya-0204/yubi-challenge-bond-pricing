import { availableParallelism } from "node:os";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Worker } from "node:worker_threads";
import type { PriceRequest, PricingApiResponse } from "../../shared/schemas.js";
import { PricingCalculationError, calculatePrice } from "../services/pricingCalculation.js";

export const MAX_BULK_WORKERS = 8;
const DEFAULT_BULK_WORKERS = Math.max(1, Math.min(4, availableParallelism() - 1));

export type BulkPricingOutcome =
  | { readonly result: PricingApiResponse }
  | { readonly error: { readonly code: string; readonly message: string } };

interface WorkerMessage {
  readonly id: number;
  readonly result?: PricingApiResponse;
  readonly error?: { readonly code: string; readonly message: string };
}

interface WorkerSlot {
  readonly worker: Worker;
  activeIndex: number | null;
  failed: boolean;
}

export function getBulkWorkerCount(requestCount: number, configured = process.env.BULK_PRICING_WORKERS): number {
  if (requestCount <= 0) return 0;
  if (configured === undefined) return Math.min(requestCount, DEFAULT_BULK_WORKERS, MAX_BULK_WORKERS);
  const parsed = Number(configured);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error("BULK_PRICING_WORKERS must be a positive integer");
  }
  return Math.min(requestCount, parsed, MAX_BULK_WORKERS);
}

function createWorker(workerUrl?: URL): Worker {
  if (workerUrl !== undefined) return new Worker(workerUrl);

  const javascriptUrl = new URL("./pricingWorker.js", import.meta.url);
  if (existsSync(fileURLToPath(javascriptUrl))) return new Worker(javascriptUrl);

  // Source-mode tests use the same emitted JS worker that production uses.
  const builtUrl = new URL("../../../dist/server/server/workers/pricingWorker.js", import.meta.url);
  if (existsSync(fileURLToPath(builtUrl))) return new Worker(builtUrl);
  throw new Error("Pricing worker build is missing; run npm run build:server before starting bulk pricing");
}

function errorOutcome(error: unknown): BulkPricingOutcome {
  return {
    error: {
      code: error instanceof PricingCalculationError
        ? error.code
        : error instanceof RangeError
          ? "INVALID_FINANCIAL_INPUT"
          : "PRICING_WORKER_CRASHED",
      message: error instanceof Error ? error.message : "Pricing worker failed",
    },
  };
}

/**
 * Prices items concurrently in a bounded worker pool. Result slots correspond to input positions;
 * a worker crash fails only its active item and queued work is handed to a replacement worker.
 */
export function runPricingWorkerPool(
  requests: readonly PriceRequest[],
  workerLimit = getBulkWorkerCount(requests.length),
  workerUrl?: URL,
): Promise<BulkPricingOutcome[]> {
  if (requests.length === 0) return Promise.resolve([]);
  if (!Number.isInteger(workerLimit) || workerLimit < 1 || workerLimit > MAX_BULK_WORKERS) {
    throw new Error(`Worker limit must be an integer between 1 and ${MAX_BULK_WORKERS}`);
  }

  return new Promise((resolve) => {
    const results: Array<BulkPricingOutcome | undefined> = Array.from({ length: requests.length });
    const slots = new Set<WorkerSlot>();
    let nextIndex = 0;
    let completed = 0;
    let shuttingDown = false;

    const finish = (index: number, outcome: BulkPricingOutcome) => {
      if (results[index] !== undefined) return;
      results[index] = outcome;
      completed += 1;
      if (completed !== requests.length) return;
      shuttingDown = true;
      for (const slot of slots) void slot.worker.terminate();
      resolve(results.map((result) => result ?? errorOutcome(new Error("Missing worker result"))));
    };

    const dispatch = (slot: WorkerSlot) => {
      if (shuttingDown || slot.failed || slot.activeIndex !== null) return;
      const index = nextIndex;
      const request = requests[index];
      if (request === undefined) return;
      nextIndex += 1;
      slot.activeIndex = index;
      try {
        slot.worker.postMessage({ id: index, request });
      } catch (error: unknown) {
        slot.activeIndex = null;
        finish(index, errorOutcome(error));
        dispatch(slot);
      }
    };

    const spawn = (): void => {
      if (shuttingDown || nextIndex >= requests.length) return;
      let worker: Worker;
      try {
        worker = createWorker(workerUrl);
      } catch (error: unknown) {
        while (nextIndex < requests.length) {
          const index = nextIndex;
          nextIndex += 1;
          finish(index, errorOutcome(error));
        }
        return;
      }

      const slot: WorkerSlot = { worker, activeIndex: null, failed: false };
      slots.add(slot);
      worker.on("message", (message: WorkerMessage) => {
        if (slot.failed || slot.activeIndex === null || message.id !== slot.activeIndex) return;
        const index = slot.activeIndex;
        slot.activeIndex = null;
        if (message.error !== undefined) finish(index, { error: message.error });
        else if (message.result !== undefined) finish(index, { result: message.result });
        else finish(index, errorOutcome(new Error("Pricing worker returned an empty result")));
        dispatch(slot);
      });

      const failSlot = (error: unknown) => {
        if (slot.failed || shuttingDown) return;
        slot.failed = true;
        slots.delete(slot);
        const activeIndex = slot.activeIndex;
        slot.activeIndex = null;
        if (activeIndex !== null) finish(activeIndex, errorOutcome(error));
        void worker.terminate();

        if (nextIndex < requests.length) {
          if (activeIndex === null) {
            while (nextIndex < requests.length) {
              const index = nextIndex;
              nextIndex += 1;
              finish(index, errorOutcome(error));
            }
          } else {
            spawn();
          }
        }
      };

      worker.on("error", failSlot);
      worker.on("exit", (code) => {
        if (code !== 0) failSlot(new Error(`Pricing worker exited unexpectedly with code ${code}`));
        else if (!shuttingDown && !slot.failed && slot.activeIndex !== null) {
          failSlot(new Error("Pricing worker exited before returning a result"));
        }
        slots.delete(slot);
      });
      dispatch(slot);
    };

    const poolSize = Math.min(workerLimit, requests.length, MAX_BULK_WORKERS);
    for (let index = 0; index < poolSize; index += 1) spawn();
  });
}

/** Synchronous comparator used by the benchmark and parity tests. */
export function priceSequentially(requests: readonly PriceRequest[]): BulkPricingOutcome[] {
  return requests.map((request) => {
    try {
      return { result: calculatePrice(request) };
    } catch (error: unknown) {
      return errorOutcome(error);
    }
  });
}
