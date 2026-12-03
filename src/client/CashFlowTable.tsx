export interface CashFlowRow {
  date: string;
  coupon: string;
  principal: string;
  total: string;
}

export interface CashFlowTableProps {
  currency: string;
  cashFlows: readonly CashFlowRow[];
}

export function CashFlowTable({ currency, cashFlows }: CashFlowTableProps) {
  return (
    <section aria-labelledby="cash-flow-title" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-panel sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-ink" id="cash-flow-title">Projected cash flows</h2>
        <p className="text-xs text-slate-500">Amounts in {currency}</p>
      </div>
      {cashFlows.length > 0 ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[34rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                <th className="py-3 pr-4 font-medium" scope="col">Payment date</th>
                <th className="py-3 px-4 text-right font-medium" scope="col">Coupon</th>
                <th className="py-3 px-4 text-right font-medium" scope="col">Principal</th>
                <th className="py-3 pl-4 text-right font-medium" scope="col">Total</th>
              </tr>
            </thead>
            <tbody>
              {cashFlows.map((flow) => (
                <tr className="border-b border-slate-100 last:border-0" key={flow.date}>
                  <th className="py-3 pr-4 font-medium text-ink" scope="row">{flow.date}</th>
                  <td className="py-3 px-4 text-right tabular-nums text-slate-700">{flow.coupon}</td>
                  <td className="py-3 px-4 text-right tabular-nums text-slate-700">{flow.principal}</td>
                  <td className="py-3 pl-4 text-right font-medium tabular-nums text-ink">{flow.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-4 rounded-lg bg-slate-50 px-4 py-5 text-sm text-slate-600" role="status">No projected cash flows to display.</p>
      )}
    </section>
  );
}
