import { Decimal } from "decimal.js";
import type { PricingApiResponse } from "../shared/schemas.js";
import { formatDecimal } from "./formatDecimal.js";

export type CashFlowRow = PricingApiResponse["cashFlows"][number];

export interface CashFlowTableProps {
  currency: string;
  cashFlows: readonly CashFlowRow[];
}

export function CashFlowTable({ currency, cashFlows }: CashFlowTableProps) {
  const totals = cashFlows.reduce(
    (sum, flow) => ({
      coupon: sum.coupon.plus(new Decimal(flow.coupon)),
      principal: sum.principal.plus(new Decimal(flow.principal)),
      total: sum.total.plus(new Decimal(flow.total)),
    }),
    { coupon: new Decimal(0), principal: new Decimal(0), total: new Decimal(0) },
  );

  return (
    <section aria-labelledby="cash-flow-title" className="min-w-0 border border-[#DCDCD7] bg-white p-4 sm:p-5" id="cash-flows">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#4B5563]">Schedule</p>
          <h3 className="text-sm font-semibold text-[#111827]" id="cash-flow-title">Cash flows</h3>
        </div>
        <p className="font-mono text-xs text-[#4B5563]">Amounts in {currency}</p>
      </div>
      {cashFlows.length > 0 ? (
        <div className="mt-4 max-h-80 min-w-0 overflow-auto border border-[#DCDCD7]">
          <table className="w-full min-w-[34rem] border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#DCDCD7] text-[10px] uppercase tracking-[0.08em] text-[#4B5563]">
                <th className="sticky top-0 z-10 bg-[#F7F7F5] px-3 py-2.5 text-left font-semibold" scope="col">Payment date</th>
                <th className="sticky top-0 z-10 bg-[#F7F7F5] px-3 py-2.5 text-right font-semibold" scope="col">Coupon</th>
                <th className="sticky top-0 z-10 bg-[#F7F7F5] px-3 py-2.5 text-right font-semibold" scope="col">Principal</th>
                <th className="sticky top-0 z-10 bg-[#F7F7F5] px-3 py-2.5 text-right font-semibold" scope="col">Total</th>
              </tr>
            </thead>
            <tbody>
              {cashFlows.map((flow) => (
                <tr className="border-t border-[#E5E5E0]" key={flow.date}>
                  <th className="px-3 py-2.5 text-left font-mono font-normal tabular-nums text-[#111827]" scope="row">{flow.date}</th>
                  <td className="break-all px-3 py-2.5 text-right font-mono tabular-nums text-[#111827]" title={flow.coupon}>{formatDecimal(flow.coupon, 2, true)}</td>
                  <td className="break-all px-3 py-2.5 text-right font-mono tabular-nums text-[#111827]" title={flow.principal}>{formatDecimal(flow.principal, 2, true)}</td>
                  <td className="break-all px-3 py-2.5 text-right font-mono font-medium tabular-nums text-[#111827]" title={flow.total}>{formatDecimal(flow.total, 2, true)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-[#DCDCD7] bg-[#F7F7F5] font-semibold text-[#111827]">
                <th className="px-3 py-2.5 text-left" scope="row">Totals</th>
                <td className="break-all px-3 py-2.5 text-right font-mono tabular-nums" title={totals.coupon.toString()}>{formatDecimal(totals.coupon.toString(), 2, true)}</td>
                <td className="break-all px-3 py-2.5 text-right font-mono tabular-nums" title={totals.principal.toString()}>{formatDecimal(totals.principal.toString(), 2, true)}</td>
                <td className="break-all px-3 py-2.5 text-right font-mono tabular-nums" title={totals.total.toString()}>{formatDecimal(totals.total.toString(), 2, true)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      ) : (
        <p className="mt-4 text-sm text-[#4B5563]" role="status">No projected cash flows to display.</p>
      )}
    </section>
  );
}
