import mongoose from "mongoose";
import type { RequestHandler } from "express";
import { PricingResult as PricingResultModel } from "../models/index.js";
import { runPricingWorkerPool, type BulkPricingOutcome } from "../workers/bulkPricingPool.js";
import { PricingCalculationError, calculatePrice } from "../services/pricingCalculation.js";
import { priceElasticityOfDemand, yieldFromCleanPrice, generateCashFlowSchedule, previousCouponDate, type CashFlowScheduleInput, type PricingDayCountConvention } from "../services/index.js";
import { priceRequestSchema, type ElasticityRequest, type PriceRequest, type PricingResult, type YieldRequest } from "../../shared/schemas.js";
import { HttpError } from "../middleware/httpError.js";

export type PricingResultSaver = (result: PricingResult) => Promise<void>;

async function savePricingResult(result: PricingResult): Promise<void> {
  if (mongoose.connection.readyState !== 1) throw new Error("MongoDB is not connected");
  await PricingResultModel.create(result);
}

function toPricingResult(request: PriceRequest, result: ReturnType<typeof calculatePrice>): PricingResult | undefined {
  if (!("bondId" in request) || request.bondId === undefined) return undefined;
  return {
    bondId: request.bondId,
    asOfDate: request.terms.settlementDate,
    yieldRate: result.yieldRate,
    dirtyPrice: result.dirtyPrice,
    accruedInterest: result.accruedInterest,
    cleanPrice: result.price,
    macaulayDuration: result.macaulayDuration,
    modifiedDuration: result.modifiedDuration,
    convexity: result.convexity,
  };
}

async function withPersistence(
  request: PriceRequest,
  result: ReturnType<typeof calculatePrice>,
  saver: PricingResultSaver,
): Promise<ReturnType<typeof calculatePrice>> {
  const pricingResult = toPricingResult(request, result);
  if (pricingResult === undefined) return result;
  try {
    await saver(pricingResult);
    return { ...result, saved: true };
  } catch {
    // Pricing is the primary operation; persistence failure does not fail the request.
    return result;
  }
}

function asHttpError(error: unknown): unknown {
  if (error instanceof PricingCalculationError) return new HttpError(422, error.message, error.code);
  return error;
}

function outcomeForResponse(outcome: BulkPricingOutcome): Record<string, unknown> {
  if ("error" in outcome) return { error: outcome.error };
  return outcome.result;
}

function makeCashFlows(terms: PriceRequest["terms"] | YieldRequest["terms"]) {
  const couponFrequencyPerYear = terms.couponRate === 0 ? 0 : terms.paymentFrequencyPerYear;
  const scheduleInput: CashFlowScheduleInput = {
    issueDate: previousCouponDate(terms.settlementDate, terms.maturityDate, couponFrequencyPerYear),
    maturityDate: terms.maturityDate,
    faceValue: String(terms.faceValue),
    couponRate: String(terms.couponRate),
    couponFrequencyPerYear,
    businessDayConvention: terms.businessDayConvention ?? "unadjusted",
    holidays: terms.holidays ?? [],
  };
  return generateCashFlowSchedule(scheduleInput);
}

export const healthController: RequestHandler = (_request, response) => {
  response.status(200).json({ status: "ok" });
};

export function createPriceController(saver: PricingResultSaver = savePricingResult): RequestHandler {
  return async (request, response, next) => {
    try {
      const priceRequest = request.body as PriceRequest;
      const result = await withPersistence(priceRequest, calculatePrice(priceRequest), saver);
      response.status(200).json(result);
    } catch (error: unknown) {
      next(asHttpError(error));
    }
  };
}

export function createBulkPriceController(saver: PricingResultSaver = savePricingResult): RequestHandler {
  return async (request, response, next) => {
    try {
      const items = (request.body as { items: unknown[] }).items;
      const results: Array<Record<string, unknown> | undefined> = Array.from({ length: items.length });
      const validItems: Array<{ readonly index: number; readonly request: PriceRequest }> = [];
      items.forEach((item, index) => {
        const parsed = priceRequestSchema.safeParse(item);
        if (parsed.success) validItems.push({ index, request: parsed.data });
        else {
          results[index] = {
            error: {
              code: "VALIDATION_ERROR",
              message: "Request validation failed",
              details: parsed.error.issues,
            },
          };
        }
      });

      const outcomes = await runPricingWorkerPool(validItems.map(({ request: item }) => item));
      for (let position = 0; position < outcomes.length; position += 1) {
        const outcome = outcomes[position];
        const validItem = validItems[position];
        if (outcome === undefined || validItem === undefined) {
          if (validItem !== undefined) {
            results[validItem.index] = { error: { code: "PRICING_WORKER_CRASHED", message: "Pricing result was not returned" } };
          }
        } else if ("error" in outcome) {
          results[validItem.index] = outcomeForResponse(outcome);
        } else {
          results[validItem.index] = await withPersistence(validItem.request, outcome.result, saver);
        }
      }
      response.status(200).json({ results: results.map((result) => result ?? { error: { code: "PRICING_WORKER_CRASHED", message: "Pricing result was not returned" } }) });
    } catch (error: unknown) {
      next(asHttpError(error));
    }
  };
}

export const yieldController: RequestHandler = async (request, response, next) => {
  try {
    const body = request.body as YieldRequest;
    const schedule = makeCashFlows(body.terms);
    const solution = yieldFromCleanPrice({
      cashFlows: schedule.cashFlows,
      settlementDate: body.terms.settlementDate,
      cleanPrice: String(body.price),
      paymentFrequencyPerYear: schedule.paymentFrequencyPerYear,
      dayCountConvention: body.terms.dayCountConvention as PricingDayCountConvention,
    });
    response.status(200).json({ yieldRate: solution.yieldRate.toString() });
  } catch (error: unknown) {
    next(error);
  }
};

export const elasticityController: RequestHandler = (request, response, next) => {
  try {
    const body = request.body as ElasticityRequest;
    const observations = "observations" in body
      ? body.observations
      : [
          { price: body.referencePrice, quantity: body.referenceQuantity },
          { price: body.newPrice, quantity: body.newQuantity },
        ];
    const elasticity = priceElasticityOfDemand(observations);
    response.status(200).json({ elasticity: elasticity.toString() });
  } catch (error: unknown) {
    next(error);
  }
};
