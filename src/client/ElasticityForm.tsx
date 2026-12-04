import { useState, type FormEvent } from "react";
import {
  elasticityRequestSchema,
  type ElasticityResponse,
} from "../shared/schemas.js";
import { calculateElasticity } from "./api/client.js";
import { formatDecimal } from "./formatDecimal.js";
import { InputField } from "./InputField.js";

type FieldName = "referencePrice" | "referenceQuantity" | "newPrice" | "newQuantity";
type FormValues = Record<FieldName, string>;
type FormErrors = Partial<Record<FieldName | "form", string>>;

const initialValues: FormValues = {
  referencePrice: "100",
  referenceQuantity: "100",
  newPrice: "110",
  newQuantity: "80",
};

function numberValue(value: string): number {
  return value.trim() === "" ? Number.NaN : Number(value);
}

function errorField(path: readonly PropertyKey[]): FieldName | "form" {
  if (path[0] !== "observations") return "form";
  if (path[1] === 0 && path[2] === "price") return "referencePrice";
  if (path[1] === 0 && path[2] === "quantity") return "referenceQuantity";
  if (path[1] === 1 && path[2] === "price") return "newPrice";
  if (path[1] === 1 && path[2] === "quantity") return "newQuantity";
  return "form";
}

export function ElasticityForm() {
  const [values, setValues] = useState<FormValues>(initialValues);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<ElasticityResponse | null>(null);

  function update(field: FieldName, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      delete next.form;
      return next;
    });
    setErrorMessage(null);
    setResult(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({});
    setErrorMessage(null);
    setResult(null);

    const parsed = elasticityRequestSchema.safeParse({
      observations: [
        { price: numberValue(values.referencePrice), quantity: numberValue(values.referenceQuantity) },
        { price: numberValue(values.newPrice), quantity: numberValue(values.newQuantity) },
      ],
    });

    if (!parsed.success) {
      const nextErrors: FormErrors = {};
      for (const issue of parsed.error.issues) {
        const field = errorField(issue.path);
        nextErrors[field] ??= issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setIsLoading(true);
    try {
      setResult(await calculateElasticity(parsed.data));
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to calculate price elasticity");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <section aria-labelledby="elasticity-title" className="border border-[#DCDCD7] bg-white p-4 sm:p-5" id="elasticity">
      <div className="mb-5 border-b border-[#DCDCD7] pb-4">
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#4B5563]">Demand analysis</p>
        <h2 className="text-base font-semibold tracking-tight text-[#111827]" id="elasticity-title">Price elasticity of demand</h2>
        <p className="mt-1 text-sm text-[#4B5563]">Compare two price and quantity observations.</p>
      </div>
      <form className="space-y-4" noValidate onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <InputField
            disabled={isLoading}
            error={errors.referencePrice}
            id="referencePrice"
            label="Reference price"
            min="0"
            onChange={(value) => update("referencePrice", value)}
            step="any"
            type="number"
            value={values.referencePrice}
          />
          <InputField
            disabled={isLoading}
            error={errors.referenceQuantity}
            id="referenceQuantity"
            label="Reference quantity"
            min="0"
            onChange={(value) => update("referenceQuantity", value)}
            step="any"
            type="number"
            value={values.referenceQuantity}
          />
          <InputField
            disabled={isLoading}
            error={errors.newPrice}
            id="newPrice"
            label="New price"
            min="0"
            onChange={(value) => update("newPrice", value)}
            step="any"
            type="number"
            value={values.newPrice}
          />
          <InputField
            disabled={isLoading}
            error={errors.newQuantity}
            id="newQuantity"
            label="New quantity"
            min="0"
            onChange={(value) => update("newQuantity", value)}
            step="any"
            type="number"
            value={values.newQuantity}
          />
        </div>
        {errors.form && <p className="text-sm text-red-700" role="alert">{errors.form}</p>}
        <button
          className="w-full bg-[#0F172A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E293B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A] disabled:cursor-wait disabled:opacity-60 sm:w-auto"
          disabled={isLoading}
          type="submit"
        >
          {isLoading ? "Calculating…" : "Calculate elasticity"}
        </button>
      </form>

      {isLoading &&       <p className="mt-4 text-sm text-[#047857]" role="status">Calculating price elasticity…</p>}
      {errorMessage && <p className="mt-4 text-sm text-red-700" role="alert">{errorMessage}</p>}
      {result && (
        <div className="mt-4 border-t border-[#DCDCD7] pt-4" role="status">
          <p className="text-xs text-[#4B5563]">Elasticity coefficient</p>
          <p className="mt-2 break-all font-mono text-lg font-semibold tabular-nums text-[#111827]" title={result.elasticity}>
            {formatDecimal(result.elasticity, 4)}
          </p>
        </div>
      )}
    </section>
  );
}
