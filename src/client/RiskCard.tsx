export interface RiskCardProps {
  macaulayDuration: string | null;
  modifiedDuration: string | null;
  convexity: string | null;
}

export function RiskCard({ macaulayDuration, modifiedDuration, convexity }: RiskCardProps) {
  const hasRiskData = macaulayDuration !== null || modifiedDuration !== null || convexity !== null;
  const metrics = [
    { label: "Macaulay duration", value: macaulayDuration, unit: "years" },
    { label: "Modified duration", value: modifiedDuration, unit: "years" },
    { label: "Convexity", value: convexity, unit: "" },
  ];

  return (
    <article aria-labelledby="risk-card-title" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-panel sm:p-6">
      <p className="text-sm font-medium text-slate-500">Interest-rate sensitivity</p>
      <h2 className="mt-1 text-lg font-semibold text-ink" id="risk-card-title">Risk metrics</h2>
      {hasRiskData ? (
        <dl className="mt-4 space-y-4">
          {metrics.map(({ label, value, unit }) => (
            <div className="flex items-baseline justify-between gap-4 border-b border-slate-100 pb-3 last:border-0 last:pb-0" key={label}>
              <dt className="text-sm text-slate-600">{label}</dt>
              <dd className="text-sm font-semibold tabular-nums text-ink">{value === null ? "—" : `${value}${unit ? ` ${unit}` : ""}`}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="mt-4 rounded-lg bg-slate-50 px-4 py-5 text-sm text-slate-600" role="status">Risk metrics will appear here when available.</p>
      )}
    </article>
  );
}
