export function BrandLogo({ showSubtext = false }: { showSubtext?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 shrink-0">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-800 text-white dark:bg-teal-600">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3 21h18" />
          <path d="M5 21V7l7-4 7 4v14" />
          <path d="M9 21v-6h6v6" />
          <path d="M9 10h.01" />
          <path d="M15 10h.01" />
        </svg>
      </div>
      <div className="leading-none">
        <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
          Campus Reserve
        </span>
        {showSubtext && (
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
            Arid University
          </p>
        )}
      </div>
    </div>
  );
}
