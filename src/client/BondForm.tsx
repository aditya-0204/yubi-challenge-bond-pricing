import { useState, type FormEvent } from "react";
import {
  dayCountConventionSchema,
  priceRequestSchema,
  type PriceRequest,
} from "../shared/schemas.js";
import { InputField } from "./InputField.js";
import { SelectField } from "./SelectField.js";

export interface BondFormProps {
  onSubmit: (request: PriceRequest) => void | Promise<void>;
  isSubmitting?: boolean;
}

type FormField = "faceValue" | "couponRate" | "paymentFrequencyPerYear" | "settlementDate" | "maturityDate" | "dayCountConvention" | "currency" | "yieldRate";
type FormValues = Record<Exclude<FormField, "yieldRate">, string> & { yieldRate: string };
type FormErrors = Partial<Record<FormField, string>>;

const initialValues: FormValues = {
  faceValue: "1000",
  couponRate: "0.05",
  paymentFrequencyPerYear: "2",
  settlementDate: "2026-01-01",
  maturityDate: "2031-01-01",
  dayCountConvention: "ACT/ACT ICMA",
  currency: "INR",
  yieldRate: "0.06",
};

const frequencyOptions = [
  { value: "1", label: "Annual" },
  { value: "2", label: "Semi-annual" },
  { value: "4", label: "Quarterly" },
  { value: "12", label: "Monthly" },
];

const dayCountOptions = dayCountConventionSchema.options.map((value) => ({ value, label: value }));

export function BondForm({ onSubmit, isSubmitting = false }: BondFormProps) {
  const [values, setValues] = useState<FormValues>(initialValues);
  const [errors, setErrors] = useState<FormErrors>({});

  function update(field: FormField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = priceRequestSchema.safeParse({
      terms: {
        faceValue: values.faceValue.trim() === "" ? Number.NaN : Number(values.faceValue),
        couponRate: values.couponRate.trim() === "" ? Number.NaN : Number(values.couponRate),
        paymentFrequencyPerYear: Number(values.paymentFrequencyPerYear),
        settlementDate: values.settlementDate,
        maturityDate: values.maturityDate,
        dayCountConvention: values.dayCountConvention,
        currency: values.currency,
      },
      yieldRate: values.yieldRate.trim() === "" ? Number.NaN : Number(values.yieldRate),
    });

    if (!parsed.success) {
      const nextErrors: FormErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] === "terms" ? issue.path[1] : issue.path[0];
        if (typeof field === "string" && field in values) {
          const key = field as FormField;
          nextErrors[key] ??= issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    void onSubmit(parsed.data);
  }

  return (
    <form className="space-y-6" noValidate onSubmit={submit}>
      <div className="grid gap-5 sm:grid-cols-2">
        <InputField disabled={isSubmitting} id="faceValue" label="Face value" type="number" min="0" step="any" value={values.faceValue} onChange={(value) => update("faceValue", value)} error={errors.faceValue} />
        <InputField disabled={isSubmitting} id="couponRate" label="Coupon rate" type="number" min="0" step="any" value={values.couponRate} onChange={(value) => update("couponRate", value)} error={errors.couponRate} hint="Enter a decimal rate, for example 0.05 for 5%." />
        <InputField disabled={isSubmitting} id="yieldRate" label="Yield rate" type="number" step="any" value={values.yieldRate} onChange={(value) => update("yieldRate", value)} error={errors.yieldRate} hint="Enter a decimal yield, for example 0.06 for 6%." />
        <SelectField disabled={isSubmitting} id="paymentFrequencyPerYear" label="Payment frequency" value={values.paymentFrequencyPerYear} onChange={(value) => update("paymentFrequencyPerYear", value)} options={frequencyOptions} error={errors.paymentFrequencyPerYear} />
        <InputField disabled={isSubmitting} id="settlementDate" label="Settlement date" type="date" value={values.settlementDate} onChange={(value) => update("settlementDate", value)} error={errors.settlementDate} />
        <InputField disabled={isSubmitting} id="maturityDate" label="Maturity date" type="date" value={values.maturityDate} onChange={(value) => update("maturityDate", value)} error={errors.maturityDate} />
        <SelectField disabled={isSubmitting} id="dayCountConvention" label="Day-count convention" value={values.dayCountConvention} onChange={(value) => update("dayCountConvention", value)} options={dayCountOptions} error={errors.dayCountConvention} />
        <InputField disabled={isSubmitting} id="currency" label="Currency code" type="text" maxLength={3} autoCapitalize="characters" value={values.currency} onChange={(value) => update("currency", value.toUpperCase())} error={errors.currency} />
      </div>
      <div className="flex justify-end border-t border-slate-200 pt-5">
        <button className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-wait disabled:opacity-60" disabled={isSubmitting} type="submit">
          {isSubmitting ? "Pricing…" : "Calculate price"}
        </button>
      </div>
    </form>
  );
}
