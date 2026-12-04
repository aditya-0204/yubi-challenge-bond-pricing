import type { InputHTMLAttributes } from "react";

export interface InputFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "onChange" | "value"> {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
  hint?: string | undefined;
}

export function InputField({ id, label, value, onChange, error, hint, className, ...inputProps }: InputFieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const numericClass = inputProps.type === "number" ? "font-mono tabular-nums" : "";

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-[#111827]" htmlFor={id}>{label}</label>
      <input
        {...inputProps}
        aria-describedby={[hintId, errorId].filter(Boolean).join(" ") || undefined}
        aria-invalid={Boolean(error)}
        className={`block w-full min-w-0 border bg-white px-3 py-2 text-sm text-[#111827] outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0F172A] ${numericClass} ${error ? "border-red-700" : "border-[#DCDCD7]"} ${className ?? ""}`}
        id={id}
        onChange={(event) => onChange(event.currentTarget.value)}
        value={value}
      />
      {hint && <p className="text-xs leading-5 text-[#4B5563]" id={hintId}>{hint}</p>}
      {error && <p className="text-sm text-red-700" id={errorId} role="alert">{error}</p>}
    </div>
  );
}
