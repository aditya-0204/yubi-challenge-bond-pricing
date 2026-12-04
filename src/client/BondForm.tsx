import { useState, type FormEvent } from "react";
import {
  dayCountConventionSchema,
  MAX_MARKET_OBSERVATIONS,
  priceRequestSchema,
  type PriceRequest,
} from "../shared/schemas.js";
import { InputField } from "./InputField.js";
import { SelectField } from "./SelectField.js";

export interface BondFormProps {
  onSubmit: (request: PriceRequest) => void | Promise<void>;
  isSubmitting?: boolean;
}

type YieldSource = "marketYield" | "yieldCurve";
type CurvePoint = { tenorYears: string; yieldRate: string };
type FormValues = {
  faceValue: string;
  couponRate: string;
  paymentFrequencyPerYear: string;
  settlementDate: string;
  maturityDate: string;
  dayCountConvention: string;
  currency: string;
  yieldRate: string;
  asOfDate: string;
  creditSpread: string;
  curvePoints: CurvePoint[];
};
type FormErrors = Record<string, string>;

const initialValues: FormValues = {
  faceValue: "1000",
  couponRate: "0.05",
  paymentFrequencyPerYear: "2",
  settlementDate: "2026-01-01",
  maturityDate: "2031-01-01",
  dayCountConvention: "ACT/ACT ICMA",
  currency: "INR",
  yieldRate: "0.06",
  asOfDate: "2026-01-01",
  creditSpread: "0",
  curvePoints: [
    { tenorYears: "1", yieldRate: "0.05" },
    { tenorYears: "5", yieldRate: "0.06" },
  ],
};

const frequencyOptions = [
  { value: "1", label: "Annual" },
  { value: "2", label: "Semi-annual" },
  { value: "4", label: "Quarterly" },
  { value: "12", label: "Monthly" },
];

const dayCountOptions = dayCountConventionSchema.options.map((value) => ({ value, label: value }));

function numberValue(value: string): number {
  return value.trim() === "" ? Number.NaN : Number(value);
}

function errorKey(path: readonly PropertyKey[]): string {
  if (path[0] === "terms") return String(path[1] ?? "form");
  if (path[0] === "marketData" && path[1] === "yieldCurve") {
    return `curvePoints.${String(path[2])}.${String(path[3])}`;
  }
  if (path[0] === "marketData") return String(path[1] ?? "form");
  return String(path[0] ?? "form");
}

export function BondForm({ onSubmit, isSubmitting = false }: BondFormProps) {
  const [values, setValues] = useState<FormValues>(initialValues);
  const [yieldSource, setYieldSource] = useState<YieldSource>("marketYield");
  const [errors, setErrors] = useState<FormErrors>({});

  function update(field: keyof Omit<FormValues, "curvePoints">, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      delete next.form;
      return next;
    });
  }

  function updateCurvePoint(index: number, field: keyof CurvePoint, value: string) {
    setValues((current) => ({
      ...current,
      curvePoints: current.curvePoints.map((point, pointIndex) =>
        pointIndex === index ? { ...point, [field]: value } : point,
      ),
    }));
    setErrors((current) => {
      const next = { ...current };
      delete next[`curvePoints.${index}.${field}`];
      delete next.form;
      return next;
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const terms = {
      faceValue: numberValue(values.faceValue),
      couponRate: numberValue(values.couponRate),
      paymentFrequencyPerYear: Number(values.paymentFrequencyPerYear),
      settlementDate: values.settlementDate,
      maturityDate: values.maturityDate,
      dayCountConvention: values.dayCountConvention,
      currency: values.currency,
    };
    const request = yieldSource === "marketYield"
      ? { terms, yieldRate: numberValue(values.yieldRate) }
      : {
          terms,
          marketData: {
            asOfDate: values.asOfDate,
            currency: values.currency,
            yieldCurve: values.curvePoints.map((point) => ({
              tenorYears: numberValue(point.tenorYears),
              yieldRate: numberValue(point.yieldRate),
            })),
            creditSpread: numberValue(values.creditSpread),
          },
        };
    const parsed = priceRequestSchema.safeParse(request);

    if (!parsed.success) {
      const nextErrors: FormErrors = {};
      for (const issue of parsed.error.issues) {
        const key = errorKey(issue.path);
        nextErrors[key] ??= issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    void onSubmit(parsed.data);
  }

  function addCurvePoint() {
    setValues((current) => ({
      ...current,
      curvePoints: [...current.curvePoints, { tenorYears: "", yieldRate: "" }],
    }));
    setErrors({});
  }

  function removeCurvePoint(index: number) {
    setValues((current) => ({
      ...current,
      curvePoints: current.curvePoints.filter((_, pointIndex) => pointIndex !== index),
    }));
    setErrors({});
  }

  return (
    <form className="space-y-5" noValidate onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <InputField disabled={isSubmitting} id="faceValue" label="Face value" type="number" min="0" step="any" value={values.faceValue} onChange={(value) => update("faceValue", value)} error={errors.faceValue} />
        <InputField disabled={isSubmitting} id="couponRate" label="Coupon rate" type="number" min="0" step="any" value={values.couponRate} onChange={(value) => update("couponRate", value)} error={errors.couponRate} hint="Enter a decimal rate, for example 0.05 for 5%." />
        <SelectField disabled={isSubmitting} id="paymentFrequencyPerYear" label="Payment frequency" value={values.paymentFrequencyPerYear} onChange={(value) => update("paymentFrequencyPerYear", value)} options={frequencyOptions} error={errors.paymentFrequencyPerYear} />
        <InputField disabled={isSubmitting} id="settlementDate" label="Settlement date" type="date" value={values.settlementDate} onChange={(value) => update("settlementDate", value)} error={errors.settlementDate} />
        <InputField disabled={isSubmitting} id="maturityDate" label="Maturity date" type="date" value={values.maturityDate} onChange={(value) => update("maturityDate", value)} error={errors.maturityDate} />
        <SelectField disabled={isSubmitting} id="dayCountConvention" label="Day-count convention" value={values.dayCountConvention} onChange={(value) => update("dayCountConvention", value)} options={dayCountOptions} error={errors.dayCountConvention} />
        <InputField disabled={isSubmitting} id="currency" label="Currency code" type="text" maxLength={3} autoCapitalize="characters" value={values.currency} onChange={(value) => update("currency", value.toUpperCase())} error={errors.currency} />
      </div>

      <fieldset className="space-y-2 border-t border-[#DCDCD7] pt-4" disabled={isSubmitting}>
        <legend className="text-sm font-semibold text-[#111827]">Yield source</legend>
        <div className="grid grid-cols-2 gap-2">
          {([
            ["marketYield", "Market yield"],
            ["yieldCurve", "Yield curve + spread"],
          ] as const).map(([value, label]) => (
            <label
              className={`flex min-h-10 cursor-pointer items-center gap-2 border px-2 py-2 text-sm ${
                yieldSource === value
                  ? "border-[#047857] bg-[#F0FDF4] text-[#047857]"
                  : "border-[#DCDCD7] text-[#4B5563]"
              }`}
              key={value}
            >
              <input
                checked={yieldSource === value}
                className="accent-[#047857] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A]"
                name="yieldSource"
                onChange={() => {
                  setYieldSource(value);
                  setErrors({});
                }}
                type="radio"
                value={value}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      {yieldSource === "marketYield" ? (
        <InputField disabled={isSubmitting} id="yieldRate" label="Market yield" type="number" step="any" value={values.yieldRate} onChange={(value) => update("yieldRate", value)} error={errors.yieldRate} hint="Enter a decimal yield, for example 0.06 for 6%." />
      ) : (
        <div className="space-y-4">
          <InputField disabled={isSubmitting} id="asOfDate" label="Market data as-of date" type="date" value={values.asOfDate} onChange={(value) => update("asOfDate", value)} error={errors.asOfDate} />
          <div className="space-y-2">
            <h2 className="text-sm font-semibold text-[#111827]">Yield curve points</h2>
            {values.curvePoints.map((point, index) => (
              <div className="space-y-2 border border-[#DCDCD7] bg-[#FAFAF9] p-3" key={index}>
                <InputField
                  disabled={isSubmitting}
                  error={errors[`curvePoints.${index}.tenorYears`]}
                  id={`curve-tenor-${index}`}
                  label={`Tenor in years, point ${index + 1}`}
                  min="0"
                  onChange={(value) => updateCurvePoint(index, "tenorYears", value)}
                  step="any"
                  type="number"
                  value={point.tenorYears}
                />
                <InputField
                  disabled={isSubmitting}
                  error={errors[`curvePoints.${index}.yieldRate`]}
                  id={`curve-yield-${index}`}
                  label={`Yield rate, point ${index + 1}`}
                  onChange={(value) => updateCurvePoint(index, "yieldRate", value)}
                  step="any"
                  type="number"
                  value={point.yieldRate}
                />
                {values.curvePoints.length > 1 && (
                  <button
                    className="px-2 py-2 text-sm text-[#4B5563] hover:text-[#111827] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A]"
                    disabled={isSubmitting}
                    onClick={() => removeCurvePoint(index)}
                    type="button"
                  >
                    Remove point {index + 1}
                  </button>
                )}
              </div>
            ))}
            <button
              className="border border-[#DCDCD7] px-3 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#F7F7F5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A] disabled:opacity-60"
              disabled={isSubmitting || values.curvePoints.length >= MAX_MARKET_OBSERVATIONS}
              onClick={addCurvePoint}
              type="button"
            >
              Add curve point
            </button>
          </div>
          <InputField disabled={isSubmitting} id="creditSpread" label="Credit spread" min="0" step="any" type="number" value={values.creditSpread} onChange={(value) => update("creditSpread", value)} error={errors.creditSpread} hint="Enter a nonnegative decimal rate." />
        </div>
      )}

      {errors.form && <p className="text-sm text-red-700" role="alert">{errors.form}</p>}

      <div className="flex justify-end border-t border-[#DCDCD7] pt-4">
        <button className="w-full bg-[#0F172A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E293B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A] disabled:cursor-wait disabled:opacity-60 sm:w-auto" disabled={isSubmitting} type="submit">
          {isSubmitting ? "Pricing…" : "Calculate price"}
        </button>
      </div>
    </form>
  );
}
