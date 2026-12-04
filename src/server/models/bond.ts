import mongoose, { Schema, type Model } from "mongoose";
import {
  bondTermsSchema,
  businessDayConventionSchema,
  currencyCodeSchema,
  dayCountConventionSchema,
  isoDateSchema,
  nonnegativeDecimalStringSchema,
  positiveDecimalStringSchema,
  type BondTerms,
} from "../../shared/schemas.js";

export type BondRecord = Omit<BondTerms, "faceValue" | "couponRate"> & {
  faceValue: string;
  couponRate: string;
};

const bondSchema = new Schema<BondRecord>(
  {
    faceValue: {
      type: String,
      required: true,
      validate: {
        validator: (value: string) => positiveDecimalStringSchema.safeParse(value).success,
        message: "Face value must be a positive finite decimal string",
      },
    },
    couponRate: {
      type: String,
      required: true,
      validate: {
        validator: (value: string) => nonnegativeDecimalStringSchema.safeParse(value).success,
        message: "Coupon rate must be a nonnegative finite decimal string",
      },
    },
    paymentFrequencyPerYear: { type: Number, required: true, enum: [1, 2, 4, 12] },
    settlementDate: {
      type: String,
      required: true,
      validate: {
        validator: (value: string) => isoDateSchema.safeParse(value).success,
        message: "Settlement date must be a real YYYY-MM-DD calendar date",
      },
    },
    maturityDate: {
      type: String,
      required: true,
      validate: {
        validator: (value: string) => isoDateSchema.safeParse(value).success,
        message: "Maturity date must be a real YYYY-MM-DD calendar date",
      },
    },
    dayCountConvention: { type: String, required: true, enum: dayCountConventionSchema.options },
    businessDayConvention: {
      type: String,
      enum: businessDayConventionSchema.options,
      default: "unadjusted",
    },
    holidays: {
      type: [String],
      default: [],
      validate: {
        validator: (values: string[]) => values.every((value) => isoDateSchema.safeParse(value).success),
        message: "Holidays must be real YYYY-MM-DD calendar dates",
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
  },
  { timestamps: true, versionKey: false },
);

bondSchema.pre("validate", function () {
  if (this.maturityDate <= this.settlementDate) {
    this.invalidate("maturityDate", "Maturity date must be after settlement date");
  }
});

export const Bond: Model<BondRecord> =
  (mongoose.models.Bond as Model<BondRecord> | undefined) ?? mongoose.model<BondRecord>("Bond", bondSchema);

export { bondTermsSchema };
