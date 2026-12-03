import mongoose, { Schema, type Model, type Types } from "mongoose";
import {
  decimalStringSchema,
  isoDateSchema,
  nonnegativeDecimalStringSchema,
  positiveDecimalStringSchema,
  pricingResultSchema,
  type PricingResult as SharedPricingResult,
} from "../../shared/schemas.js";

export type PricingResultRecord = Omit<SharedPricingResult, "bondId"> & {
  bondId: Types.ObjectId;
};

const pricingResultModelSchema = new Schema<PricingResultRecord>(
  {
    bondId: { type: Schema.Types.ObjectId, ref: "Bond", required: true },
    asOfDate: {
      type: String,
      required: true,
      validate: {
        validator: (value: string) => isoDateSchema.safeParse(value).success,
        message: "As-of date must be a real YYYY-MM-DD calendar date",
      },
    },
    yieldRate: {
      type: String,
      required: true,
      validate: {
        validator: (value: string) => decimalStringSchema.safeParse(value).success,
        message: "Yield rate must be a finite decimal string",
      },
    },
    dirtyPrice: {
      type: String,
      required: true,
      validate: {
        validator: (value: string) => positiveDecimalStringSchema.safeParse(value).success,
        message: "Dirty price must be a positive finite decimal string",
      },
    },
    accruedInterest: {
      type: String,
      required: true,
      validate: {
        validator: (value: string) => nonnegativeDecimalStringSchema.safeParse(value).success,
        message: "Accrued interest must be a nonnegative finite decimal string",
      },
    },
    cleanPrice: {
      type: String,
      required: true,
      validate: {
        validator: (value: string) => positiveDecimalStringSchema.safeParse(value).success,
        message: "Clean price must be a positive finite decimal string",
      },
    },
    macaulayDuration: {
      type: String,
      required: true,
      validate: {
        validator: (value: string) => positiveDecimalStringSchema.safeParse(value).success,
        message: "Macaulay duration must be a positive finite decimal string",
      },
    },
    modifiedDuration: {
      type: String,
      required: true,
      validate: {
        validator: (value: string) => positiveDecimalStringSchema.safeParse(value).success,
        message: "Modified duration must be a positive finite decimal string",
      },
    },
    convexity: {
      type: String,
      required: true,
      validate: {
        validator: (value: string) => nonnegativeDecimalStringSchema.safeParse(value).success,
        message: "Convexity must be a nonnegative finite decimal string",
      },
    },
  },
  { timestamps: true, versionKey: false },
);

export const PricingResult: Model<PricingResultRecord> =
  (mongoose.models.PricingResult as Model<PricingResultRecord> | undefined) ??
  mongoose.model<PricingResultRecord>("PricingResult", pricingResultModelSchema);

export { pricingResultSchema };
