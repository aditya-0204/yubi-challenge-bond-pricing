import type { SelectHTMLAttributes } from "react";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "id" | "onChange" | "value"> {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  error?: string | undefined;
}

export function SelectField({ id, label, value, onChange, options, error, className, ...selectProps }: SelectFieldProps) {
  const errorId = error ? `${id}-error` : undefined;

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-[#111827]" htmlFor={id}>{label}</label>
      <select
        {...selectProps}
        aria-describedby={errorId}
        aria-invalid={Boolean(error)}
        className={`block w-full min-w-0 border bg-white px-3 py-2 text-sm text-[#111827] outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0F172A] ${error ? "border-red-700" : "border-[#DCDCD7]"} ${className ?? ""}`}
        id={id}
        onChange={(event) => onChange(event.currentTarget.value)}
        value={value}
      >
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      {error && <p className="text-sm text-red-700" id={errorId} role="alert">{error}</p>}
    </div>
  );
}
