import mongoose, { Schema, type Model } from "mongoose";
import {
  currencyCodeSchema,
  decimalStringSchema,
  isoDateSchema,
  MAX_MARKET_OBSERVATIONS,
  marketDataSchema,
  nonnegativeDecimalStringSchema,
  type MarketData as SharedMarketData,
  type MarketYieldCurvePoint,
} from "../../shared/schemas.js";

export type StoredMarketYieldCurvePoint = Omit<MarketYieldCurvePoint, "yieldRate"> & {
  yieldRate: string;
};

export type MarketDataRecord = Omit<SharedMarketData, "creditSpread" | "yieldCurve"> & {
  creditSpread: string;
  yieldCurve: StoredMarketYieldCurvePoint[];
};

const yieldCurvePointSchema = new Schema<StoredMarketYieldCurvePoint>(
  {
    tenorYears: { type: Number, required: true, min: Number.MIN_VALUE, validate: Number.isFinite },
    yieldRate: {
      type: String,
      required: true,
      validate: {
        validator: (value: string) => decimalStringSchema.safeParse(value).success,
        message: "Yield rate must be a finite decimal string",
      },
    },
  },
  { _id: false, versionKey: false },
);

const marketDataModelSchema = new Schema<MarketDataRecord>(
  {
    asOfDate: {
      type: String,
      required: true,
      validate: {
        validator: (value: string) => isoDateSchema.safeParse(value).success,
        message: "As-of date must be a real YYYY-MM-DD calendar date",
      },
    },
    currency: {
      type: String,
      required: true,
      validate: {
        validator: (value: string) => currencyCodeSchema.safeParse(value).success,
        message: "Currency must be a three-letter uppercase code",
      },
    },
    yieldCurve: {
      type: [yieldCurvePointSchema],
      required: true,
      validate: {
        validator: (value: StoredMarketYieldCurvePoint[]) =>
          value.length > 0 && value.length <= MAX_MARKET_OBSERVATIONS,
        message: `Yield curve must contain 1 to ${MAX_MARKET_OBSERVATIONS} tenors`,
      },
    },
    creditSpread: {
      type: String,
      required: true,
      validate: {
        validator: (value: string) => nonnegativeDecimalStringSchema.safeParse(value).success,
        message: "Credit spread must be a nonnegative finite decimal string",
      },
    },
  },
  { timestamps: true, versionKey: false },
);

export const MarketData: Model<MarketDataRecord> =
  (mongoose.models.MarketData as Model<MarketDataRecord> | undefined) ??
  mongoose.model<MarketDataRecord>("MarketData", marketDataModelSchema);

export { marketDataSchema };
