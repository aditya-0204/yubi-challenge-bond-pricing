import { useState } from "react";
import type { PriceRequest, PricingApiResponse } from "../shared/schemas.js";
import { BondForm } from "./BondForm.js";
import { CashFlowTable } from "./CashFlowTable.js";
import { PageLayout } from "./PageLayout.js";
import { PriceCard } from "./PriceCard.js";
import { RiskCard } from "./RiskCard.js";
import { priceBond } from "./api/client.js";

const sampleCashFlows = [
  { date: "2027-01-01", coupon: "50.00", principal: "0.00", total: "50.00" },
  { date: "2028-01-01", coupon: "50.00", principal: "1,000.00", total: "1,050.00" },
];

export function App() {
  const [pricing, setPricing] = useState<{ currency: string; result: PricingApiResponse } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function calculatePrice(request: PriceRequest) {
    setIsLoading(true);
    setErrorMessage(null);
    setPricing(null);
    try {
      const result = await priceBond(request);
      setPricing({ currency: request.terms.currency, result });
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to calculate bond price");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <PageLayout>
      <div className="space-y-8">
        <section aria-labelledby="page-title" className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-accent">Fixed income workspace</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl" id="page-title">
              Bond pricing
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
              Price bonds, inspect market inputs, and review interest-rate risk from one workspace.
            </p>
          </div>
          <a
            className="inline-flex w-fit items-center justify-center rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            href="#pricing"
          >
            Start a calculation
          </a>
        </section>

        <section aria-label="Workspace overview" className="grid gap-4 md:grid-cols-3">
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-panel sm:p-6" id="overview">
            <p className="text-sm font-medium text-slate-500">Pricing engine</p>
            <p className="mt-3 text-xl font-semibold text-ink">Ready for inputs</p>
            <p className="mt-2 text-sm leading-6 text-slate-600">Use a market yield or a curve with a credit spread.</p>
          </article>
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-panel sm:p-6" id="market-data">
            <p className="text-sm font-medium text-slate-500">Market data</p>
            <p className="mt-3 text-xl font-semibold text-ink">Yield curve workspace</p>
            <p className="mt-2 text-sm leading-6 text-slate-600">Curve tenors and spreads can be reviewed alongside each run.</p>
          </article>
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-panel sm:p-6" id="risk">
            <p className="text-sm font-medium text-slate-500">Risk metrics</p>
            <p className="mt-3 text-xl font-semibold text-ink">Duration and convexity</p>
            <p className="mt-2 text-sm leading-6 text-slate-600">Keep price sensitivity visible with each bond valuation.</p>
          </article>
        </section>

        <section aria-labelledby="pricing-title" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-panel sm:p-8" id="pricing">
          <div className="mb-6">
            <h2 className="text-lg font-semibold text-ink" id="pricing-title">Bond terms</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Enter bond terms and a market yield to calculate price and risk metrics.</p>
          </div>
          <BondForm isSubmitting={isLoading} onSubmit={calculatePrice} />
          {isLoading && <p className="mt-5 rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-900" role="status">Calculating bond price…</p>}
          {errorMessage && <p className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{errorMessage}</p>}
        </section>

        <section aria-label="Pricing results" className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Pricing results</p>
          <div className="grid gap-4 lg:grid-cols-2">
            <PriceCard
              currency={pricing?.currency ?? "INR"}
              cleanPrice={pricing?.result.price ?? null}
              dirtyPrice={pricing?.result.dirtyPrice ?? null}
              accruedInterest={pricing?.result.accruedInterest ?? null}
              yieldRate={pricing?.result.yieldRate ?? null}
            />
            <RiskCard
              macaulayDuration={pricing?.result.macaulayDuration ?? null}
              modifiedDuration={pricing?.result.modifiedDuration ?? null}
              convexity={pricing?.result.convexity ?? null}
            />
          </div>
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Example cash flow schedule</p>
            <CashFlowTable currency="USD" cashFlows={sampleCashFlows} />
          </div>
        </section>
      </div>
    </PageLayout>
  );
}
