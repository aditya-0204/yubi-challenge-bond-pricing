import { PageLayout } from "./PageLayout.js";

export function App() {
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

        <section aria-labelledby="pricing-title" className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-6 sm:p-8" id="pricing">
          <h2 className="text-lg font-semibold text-ink" id="pricing-title">Pricing panel</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            The responsive client shell is ready for the pricing form and result details.
          </p>
        </section>
      </div>
    </PageLayout>
  );
}
