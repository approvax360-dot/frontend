import React from 'react';

interface SectionCardProps {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  status?: React.ReactNode;
  children: React.ReactNode;
}

const SectionCard = ({
  title,
  subtitle,
  right,
  status,
  children,
}: SectionCardProps) => (
  <section className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
    <header className="flex items-center justify-between border-b border-slate-100 px-3 py-2 sm:px-6 sm:py-4 dark:border-slate-700">
      <div className="flex-1 min-w-0">
        <h2 className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-slate-100 break-words">{title}</h2>
        {subtitle && (
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
        )}
      </div>
      <div className="ml-4 flex items-center gap-2 flex-shrink-0">
        {/* Status on desktop only */}
        {status && <div className="hidden sm:block">{status}</div>}
        {/* Right content (Edit icon) */}
        {right}
      </div>
    </header>
    <div className="px-3 py-2 sm:px-6 sm:py-6">{children}</div>
  </section>
);

export default SectionCard;

