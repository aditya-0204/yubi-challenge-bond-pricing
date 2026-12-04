import { useState } from "react";
import type { PriceRequest, PricingApiResponse } from "../shared/schemas.js";
import { BondForm } from "./BondForm.js";
import { CashFlowTable } from "./CashFlowTable.js";
import { ElasticityForm } from "./ElasticityForm.js";
import { PageLayout } from "./PageLayout.js";
import { PriceCard } from "./PriceCard.js";
import { RiskCard } from "./RiskCard.js";
import { priceBond } from "./api/client.js";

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
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(280px,35fr)_minmax(0,65fr)] xl:gap-5">
        <div className="min-w-0 space-y-4">
          <section aria-labelledby="pricing-title" className="border border-[#DCDCD7] bg-white p-4 sm:p-5" id="pricing">
            <div className="mb-5 border-b border-[#DCDCD7] pb-4">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#4B5563]">Bond analytics</p>
              <h1 className="text-lg font-semibold tracking-tight text-[#111827]" id="pricing-title">Pricing inputs</h1>
              <p className="mt-1 text-sm text-[#4B5563]">Bond terms and yield assumptions</p>
            </div>
            <BondForm isSubmitting={isLoading} onSubmit={calculatePrice} />
          </section>
          <ElasticityForm />
        </div>

        <section aria-labelledby="results-title" aria-busy={isLoading} className="min-w-0 space-y-4" id="results">
          <header className="flex min-h-10 items-center justify-between gap-2 border-b border-[#DCDCD7] pb-3">
            <div>
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#4B5563]">Valuation output</p>
              <h2 className="text-lg font-semibold tracking-tight text-[#111827]" id="results-title">Pricing results</h2>
            </div>
            {pricing && <p className="text-xs font-medium text-[#4B5563]">Amounts in {pricing.currency}</p>}
          </header>

          {isLoading ? (
            <div className="border border-[#DCDCD7] border-l-2 border-l-[#047857] bg-white p-4 text-sm text-[#111827]" role="status">
              Calculating price and risk metrics…
            </div>
          ) : errorMessage ? (
            <div className="border border-red-700 bg-white p-4 text-sm text-red-700" role="alert">
              {errorMessage}
            </div>
          ) : pricing ? (
            <>
              <PriceCard
                currency={pricing.currency}
                cleanPrice={pricing.result.price}
                dirtyPrice={pricing.result.dirtyPrice}
                accruedInterest={pricing.result.accruedInterest}
                yieldRate={pricing.result.yieldRate}
              />
              <RiskCard
                macaulayDuration={pricing.result.macaulayDuration}
                modifiedDuration={pricing.result.modifiedDuration}
                convexity={pricing.result.convexity}
              />
              <CashFlowTable currency={pricing.currency} cashFlows={pricing.result.cashFlows} />
            </>
          ) : (
            <div className="border border-[#DCDCD7] border-l-2 border-l-[#0F172A] bg-white p-4" role="status">
              <p className="font-medium text-[#111827]">No pricing run yet</p>
              <p className="mt-2 text-sm text-[#4B5563]">Enter bond terms and calculate to view price, risk metrics, and cash flows.</p>
            </div>
          )}
        </section>
      </div>
    </PageLayout>
  );
}
