export function Header() {
  return (
    <header className="border-b border-[#DCDCD7] bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-3 sm:min-h-16 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6 sm:py-0 lg:px-8">
        <div className="min-w-0">
          <p className="shrink-0 text-xs font-semibold tracking-tight text-[#111827] sm:text-sm">Yubi Bond Pricing</p>
        </div>
        <nav aria-label="Primary navigation" className="flex items-center gap-1 border-t border-[#DCDCD7] pt-2 sm:border-0 sm:pt-0">
          <a
            className="px-2 py-2 text-xs font-medium text-[#4B5563] hover:bg-[#F7F7F5] hover:text-[#111827] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A] sm:text-sm"
            href="#pricing"
          >
            Inputs
          </a>
          <a
            className="px-2 py-2 text-xs font-medium text-[#4B5563] hover:bg-[#F7F7F5] hover:text-[#111827] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A] sm:text-sm"
            href="#results"
          >
            Results
          </a>
          <a
            className="px-2 py-2 text-xs font-medium text-[#4B5563] hover:bg-[#F7F7F5] hover:text-[#111827] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A] sm:text-sm"
            href="#elasticity"
          >
            Elasticity
          </a>
        </nav>
      </div>
    </header>
  );
}
