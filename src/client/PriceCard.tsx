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
    <article aria-labelledby="price-card-title" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-panel sm:p-6">
      <p className="text-sm font-medium text-slate-500">Pricing result</p>
      <h2 className="mt-1 text-lg font-semibold text-ink" id="price-card-title">Bond price</h2>
      {hasPrice ? (
        <>
          <p className="mt-4 text-3xl font-semibold tracking-tight text-ink">{currency} {cleanPrice}</p>
          <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 text-sm">
            <div><dt className="text-slate-500">Dirty price</dt><dd className="mt-1 font-medium text-ink">{dirtyPrice === null ? "—" : `${currency} ${dirtyPrice}`}</dd></div>
            <div><dt className="text-slate-500">Accrued interest</dt><dd className="mt-1 font-medium text-ink">{accruedInterest === null ? "—" : `${currency} ${accruedInterest}`}</dd></div>
            <div className="col-span-2"><dt className="text-slate-500">Yield to maturity</dt><dd className="mt-1 font-medium text-ink">{yieldRate === null ? "—" : `${(Number(yieldRate) * 100).toFixed(2)}%`}</dd></div>
          </dl>
        </>
      ) : (
        <p className="mt-4 rounded-lg bg-slate-50 px-4 py-5 text-sm text-slate-600" role="status">Price details will appear here when available.</p>
      )}
    </article>
  );
}
