import mongoose from "mongoose";
import { Decimal } from "decimal.js";
import type { RequestHandler } from "express";
import {
  act365Fixed,
  generateCashFlowSchedule,
  previousCouponDate,
  priceBond,
  priceElasticityOfDemand,
  yieldFromCleanPrice,
  calculateBondRiskMetrics,
  type CashFlowScheduleInput,
  type PricingDayCountConvention,
} from "../services/index.js";
import { PricingResult as PricingResultModel } from "../models/index.js";
import type {
  ElasticityRequest,
  PriceRequest,
  PricingResult,
  YieldRequest,
} from "../../shared/schemas.js";
import { HttpError } from "../middleware/httpError.js";

export type PricingResultSaver = (result: PricingResult) => Promise<void>;

async function savePricingResult(result: PricingResult): Promise<void> {
  if (mongoose.connection.readyState !== 1) {
    throw new Error("MongoDB is not connected");
  }
  await PricingResultModel.create(result);
}

function makeCashFlows(terms: PriceRequest["terms"] | YieldRequest["terms"]) {
  const couponFrequencyPerYear = terms.couponRate === 0 ? 0 : terms.paymentFrequencyPerYear;
  const scheduleInput: CashFlowScheduleInput = {
    issueDate: previousCouponDate(terms.settlementDate, terms.maturityDate, couponFrequencyPerYear),
    maturityDate: terms.maturityDate,
    faceValue: String(terms.faceValue),
    couponRate: String(terms.couponRate),
    couponFrequencyPerYear,
  };
  return generateCashFlowSchedule(scheduleInput);
}

interface ResolvedYield {
  readonly value: Decimal;
  readonly source: "request" | "curve-linear" | "curve-flat";
}

function resolveYield(request: PriceRequest): ResolvedYield {
  if ("yieldRate" in request) {
    return { value: new Decimal(String(request.yieldRate)), source: "request" };
  }

  if (request.marketData.currency !== request.terms.currency) {
    throw new HttpError(422, "Market data currency must match bond currency", "CURRENCY_MISMATCH");
  }

  const curve = [...request.marketData.yieldCurve].sort((left, right) => left.tenorYears - right.tenorYears);
  for (let index = 1; index < curve.length; index += 1) {
    if (curve[index - 1]?.tenorYears === curve[index]?.tenorYears) {
      throw new HttpError(422, "Yield curve tenors must be distinct", "INVALID_YIELD_CURVE");
    }
  }

  const targetTenor = new Decimal(String(act365Fixed(request.terms.settlementDate, request.terms.maturityDate)));
  const spread = new Decimal(String(request.marketData.creditSpread));
  const first = curve[0];
  const last = curve[curve.length - 1];
  if (first === undefined || last === undefined) {
    throw new HttpError(422, "Yield curve must contain at least one point", "INVALID_YIELD_CURVE");
  }

  if (targetTenor.lte(first.tenorYears)) {
    return { value: new Decimal(String(first.yieldRate)).plus(spread), source: "curve-flat" };
  }
  if (targetTenor.gte(last.tenorYears)) {
    return { value: new Decimal(String(last.yieldRate)).plus(spread), source: "curve-flat" };
  }

  for (let index = 1; index < curve.length; index += 1) {
    const lower = curve[index - 1];
    const upper = curve[index];
    if (lower === undefined || upper === undefined) continue;
    if (targetTenor.lte(upper.tenorYears)) {
      // Piecewise-linear interpolation in tenor years; credit spread is added after interpolation.
      const lowTenor = new Decimal(String(lower.tenorYears));
      const highTenor = new Decimal(String(upper.tenorYears));
      const lowYield = new Decimal(String(lower.yieldRate));
      const highYield = new Decimal(String(upper.yieldRate));
      const fraction = targetTenor.minus(lowTenor).div(highTenor.minus(lowTenor));
      const interpolatedYield = lowYield.plus(highYield.minus(lowYield).mul(fraction));
      return { value: interpolatedYield.plus(spread), source: "curve-linear" };
    }
  }

  throw new HttpError(422, "Unable to resolve a yield from the supplied curve", "INVALID_YIELD_CURVE");
}

async function priceOne(request: PriceRequest, saver: PricingResultSaver): Promise<Record<string, unknown>> {
  const schedule = makeCashFlows(request.terms);
  const resolvedYield = resolveYield(request);
  const price = priceBond({
    cashFlows: schedule.cashFlows,
    settlementDate: request.terms.settlementDate,
    yieldRate: resolvedYield.value,
    paymentFrequencyPerYear: schedule.paymentFrequencyPerYear,
    dayCountConvention: request.terms.dayCountConvention as PricingDayCountConvention,
  });
  const riskMetrics = calculateBondRiskMetrics({
    cashFlows: schedule.cashFlows,
    settlementDate: request.terms.settlementDate,
    yieldRate: resolvedYield.value,
    paymentFrequencyPerYear: schedule.paymentFrequencyPerYear,
    dayCountConvention: request.terms.dayCountConvention as PricingDayCountConvention,
  });

  let saved = false;
  if ("bondId" in request && request.bondId !== undefined) {
    const result: PricingResult = {
      bondId: request.bondId,
      asOfDate: request.terms.settlementDate,
      yieldRate: resolvedYield.value.toString(),
      dirtyPrice: price.dirtyPrice.toString(),
      accruedInterest: price.accruedInterest.toString(),
      cleanPrice: price.cleanPrice.toString(),
      macaulayDuration: riskMetrics.macaulayDuration.toString(),
      modifiedDuration: riskMetrics.modifiedDuration.toString(),
      convexity: riskMetrics.convexity.toString(),
    };
    try {
      await saver(result);
      saved = true;
    } catch {
      // Pricing is the primary operation; a persistence failure does not fail the request.
      saved = false;
    }
  }

  return {
    price: price.cleanPrice.toString(),
    dirtyPrice: price.dirtyPrice.toString(),
    accruedInterest: price.accruedInterest.toString(),
    yieldRate: resolvedYield.value.toString(),
    yieldSource: resolvedYield.source,
    macaulayDuration: riskMetrics.macaulayDuration.toString(),
    modifiedDuration: riskMetrics.modifiedDuration.toString(),
    convexity: riskMetrics.convexity.toString(),
    saved,
  };
}

export const healthController: RequestHandler = (_request, response) => {
  response.status(200).json({ status: "ok" });
};

export function createPriceController(saver: PricingResultSaver = savePricingResult): RequestHandler {
  return async (request, response, next) => {
    try {
      const result = await priceOne(request.body as PriceRequest, saver);
      response.status(200).json(result);
    } catch (error: unknown) {
      next(error);
    }
  };
}

export function createBulkPriceController(saver: PricingResultSaver = savePricingResult): RequestHandler {
  return async (request, response, next) => {
    try {
      const items = (request.body as { items: PriceRequest[] }).items;
      const results: Record<string, unknown>[] = [];
      for (const item of items) {
        results.push(await priceOne(item, saver));
      }
      response.status(200).json({ results });
    } catch (error: unknown) {
      next(error);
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
