import { formatDecimal } from "./formatDecimal.js";

export interface RiskCardProps {
  macaulayDuration: string | null;
  modifiedDuration: string | null;
  convexity: string | null;
}

export function RiskCard({ macaulayDuration, modifiedDuration, convexity }: RiskCardProps) {
  const metrics = [
    { label: "Macaulay duration", value: macaulayDuration, unit: "years" },
    { label: "Modified duration", value: modifiedDuration, unit: "years" },
    { label: "Convexity", value: convexity, unit: "" },
  ];

  return (
    <section aria-labelledby="risk-card-title" className="border border-[#DCDCD7] bg-white p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3 border-b border-[#DCDCD7] pb-3">
        <h3 className="text-sm font-semibold text-[#111827]" id="risk-card-title">Risk metrics</h3>
        <span className="border border-[#DCDCD7] px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#4B5563]">Measures</span>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-[#DCDCD7] text-xs text-[#4B5563]">
              <th className="py-2 text-left font-medium" scope="col">Metric</th>
              <th className="py-2 text-right font-medium" scope="col">Value</th>
            </tr>
          </thead>
          <tbody>
            {metrics.map(({ label, value, unit }) => (
              <tr className="border-b border-[#E5E5E0] last:border-0" key={label}>
                <th className="py-3 text-left font-normal text-[#111827]" scope="row">{label}</th>
                <td className="break-all py-3 text-right font-mono font-medium tabular-nums text-[#111827]" title={value ?? undefined}>
                  {value === null ? "-" : `${formatDecimal(value, 4)}${unit ? ` ${unit}` : ""}`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
