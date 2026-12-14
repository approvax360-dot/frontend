import React from 'react';
import { Link } from 'react-router-dom';

type BrandLogoProps = {
  /** Force light-theme colors (e.g. login page always on white). */
  lightOnly?: boolean;
  /** Hide tagline — used on login form to match minimal branding. */
  compact?: boolean;
};

const BrandLogo = ({ lightOnly = false, compact = false }: BrandLogoProps) => {
  const iconWrap = lightOnly
    ? 'rounded-md p-1 bg-gradient-to-br from-slate-100 to-slate-50 text-cyan-500'
    : 'rounded-md p-1 bg-gradient-to-br from-slate-800/40 to-slate-700/30 dark:from-slate-700/40 dark:to-slate-800/30 text-cyan-400';
  const titleClass = lightOnly
    ? 'text-base font-semibold tracking-tight text-slate-900'
    : 'text-base font-semibold tracking-tight text-slate-900 dark:text-white';
  const taglineClass = lightOnly
    ? 'text-xs text-slate-500'
    : 'text-xs text-slate-600 dark:text-slate-300';

  return (
    <Link
      to="/"
      aria-label="ApprovaX360 — go to dashboard"
      className="flex items-center gap-3 hover:translate-y-[-1px] hover:scale-[1.01] transition-transform duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-cyan-400"
      role="link"
    >
      <div className={iconWrap}>
        <svg
          className="w-6 h-6 flex-shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          role="img"
        >
          <path
            d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="3" fill="currentColor" />
        </svg>
      </div>
      <div className="min-w-0 leading-tight">
        <div className={titleClass}>ApprovaX360</div>
        {!compact && (
          <div className={`${taglineClass} hidden min-[380px]:block`}>
            workFlow intelligence
          </div>
        )}
      </div>
    </Link>
  );
};

export default BrandLogo;

