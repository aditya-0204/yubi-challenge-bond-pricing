import { parentPort } from "node:worker_threads";
import type { PriceRequest } from "../../shared/schemas.js";
import { PricingCalculationError, calculatePrice } from "../services/pricingCalculation.js";

interface PricingTask {
  readonly id: number;
  readonly request: PriceRequest;
}

const port = parentPort;
if (port === null) throw new Error("Pricing worker must run in a worker thread");

port.on("message", (task: PricingTask) => {
  try {
    port.postMessage({ id: task.id, result: calculatePrice(task.request) });
  } catch (error: unknown) {
    port.postMessage({
      id: task.id,
      error: {
        code: error instanceof PricingCalculationError
          ? error.code
          : error instanceof RangeError
            ? "INVALID_FINANCIAL_INPUT"
            : "PRICING_FAILED",
        message: error instanceof Error ? error.message : "Unable to price this item",
      },
    });
  }
});
