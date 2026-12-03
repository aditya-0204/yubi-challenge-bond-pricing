const navigationItems = [
  { href: "#overview", label: "Overview" },
  { href: "#market-data", label: "Market data" },
  { href: "#risk", label: "Risk metrics" },
];

function NavigationLinks() {
  return navigationItems.map((item) => (
    <a
      className="rounded-md px-2 py-2 text-sm font-medium text-slate-600 transition hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      href={item.href}
      key={item.href}
    >
      {item.label}
    </a>
  ));
}

export function Header() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <a
          aria-label="Yubi Bond Pricing home"
          className="flex shrink-0 items-center gap-3 rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
          href="#overview"
        >
          <span aria-hidden="true" className="grid size-9 place-items-center rounded-xl bg-ink text-sm font-bold text-white">
            Y
          </span>
          <span className="leading-tight">
            <span className="block text-sm font-semibold tracking-wide text-ink">YUBI</span>
            <span className="hidden text-xs text-slate-500 sm:block">Bond pricing</span>
          </span>
        </a>

        <nav aria-label="Primary navigation" className="hidden items-center gap-2 md:flex">
          <NavigationLinks />
        </nav>

        <div className="flex items-center gap-2">
          <a
            className="hidden rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:inline-flex"
            href="#pricing"
          >
            New pricing
          </a>
          <details className="relative md:hidden">
            <summary className="cursor-pointer list-none rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
              Menu
            </summary>
            <nav
              aria-label="Mobile navigation"
              className="absolute right-0 top-12 z-10 grid min-w-44 gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-panel"
            >
              <NavigationLinks />
              <a className="rounded-md px-2 py-2 text-sm font-semibold text-accent" href="#pricing">
                New pricing
              </a>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
