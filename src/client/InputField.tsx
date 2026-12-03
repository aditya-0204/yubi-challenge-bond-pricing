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

  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-slate-700" htmlFor={id}>{label}</label>
      <input
        {...inputProps}
        aria-describedby={[hintId, errorId].filter(Boolean).join(" ") || undefined}
        aria-invalid={Boolean(error)}
        className={`block w-full rounded-lg border bg-white px-3 py-2.5 text-sm text-ink shadow-sm outline-none transition placeholder:text-slate-400 focus:border-accent focus:ring-2 focus:ring-accent/20 ${error ? "border-red-500" : "border-slate-300"} ${className ?? ""}`}
        id={id}
        onChange={(event) => onChange(event.currentTarget.value)}
        value={value}
      />
      {hint && <p className="text-xs text-slate-500" id={hintId}>{hint}</p>}
      {error && <p className="text-sm text-red-700" id={errorId} role="alert">{error}</p>}
    </div>
  );
}
