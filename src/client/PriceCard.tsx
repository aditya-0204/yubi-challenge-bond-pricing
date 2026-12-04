import { formatDecimal } from "./formatDecimal.js";

export interface PriceCardProps {
  currency: string;
  cleanPrice: string | null;
  dirtyPrice: string | null;
  accruedInterest: string | null;
  yieldRate: string | null;
}

export function PriceCard({ currency, cleanPrice, dirtyPrice, accruedInterest, yieldRate }: PriceCardProps) {
  const hasPrice = cleanPrice !== null;

  return (
    <article aria-labelledby="price-card-title" className="border border-[#DCDCD7] bg-white p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-[#4B5563]" id="price-card-title">Clean price</h3>
        <span className="border border-[#DCDCD7] px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#4B5563]">Present value</span>
      </div>
      {hasPrice ? (
        <>
          <p className="mt-4 flex min-w-0 flex-wrap items-baseline gap-2 text-3xl font-semibold tracking-tight text-[#111827] sm:text-4xl" title={`${currency} ${cleanPrice}`}>
            <span className="text-base font-medium text-[#4B5563]">{currency}</span>
            <span className="break-all font-mono tabular-nums">{formatDecimal(cleanPrice, 2, true)}</span>
          </p>
          <dl className="mt-5 grid grid-cols-1 gap-3 border-t border-[#DCDCD7] pt-4 text-sm sm:grid-cols-3 sm:gap-2">
            <div className="min-w-0 border-b border-[#E5E5E0] pb-2 sm:border-0 sm:pb-0">
              <dt className="text-xs text-[#4B5563]">Dirty price</dt>
              <dd className="mt-1 break-all text-right font-mono font-medium tabular-nums text-[#111827]" title={dirtyPrice ?? undefined}>
                {dirtyPrice === null ? "-" : `${currency} ${formatDecimal(dirtyPrice, 2, true)}`}
              </dd>
            </div>
            <div className="min-w-0 border-b border-[#E5E5E0] pb-2 sm:border-0 sm:pb-0">
              <dt className="text-xs text-[#4B5563]">Accrued interest</dt>
              <dd className="mt-1 break-all text-right font-mono font-medium tabular-nums text-[#111827]" title={accruedInterest ?? undefined}>
                {accruedInterest === null ? "-" : `${currency} ${formatDecimal(accruedInterest, 2, true)}`}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs text-[#4B5563]">Yield</dt>
              <dd className="mt-1 break-all text-right font-mono font-medium tabular-nums text-[#111827]">
                {yieldRate === null ? "-" : `${(Number(yieldRate) * 100).toFixed(2)}%`}
              </dd>
            </div>
          </dl>
        </>
      ) : (
        <p className="mt-4 text-sm text-[#4B5563]" role="status">Price details will appear here when available.</p>
      )}
    </article>
  );
}
