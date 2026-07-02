import { ReactNode } from 'react';

interface CollapsibleSectionProps {
  id: string;
  title: string;
  icon?: string | ReactNode;
  isExpanded: boolean;
  onToggle: () => void;
  badge?: number | string;
  children: ReactNode;
  className?: string;
}

const CollapsibleSection = ({
  id,
  title,
  icon,
  isExpanded,
  onToggle,
  badge,
  children,
  className = '',
}: CollapsibleSectionProps) => {
  return (
    <div className={className}>
      <button
        onClick={onToggle}
        className="flex w-full items-center justify-between rounded-md px-3 py-2.5 text-left text-body font-medium text-ink-secondary transition-colors duration-fast hover:bg-surface-raised hover:text-ink-primary"
        aria-expanded={isExpanded}
        aria-controls={`section-${id}`}
      >
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {icon && (
            <span className="flex-shrink-0 text-ink-secondary" aria-hidden="true">
              {typeof icon === 'string' ? icon : icon}
            </span>
          )}
          <span className="truncate">{title}</span>
          {badge !== undefined && badge !== null && (
            <span className="ml-auto flex-shrink-0 rounded-full bg-surface px-2 py-0.5 text-caption font-medium text-ink-secondary dark:bg-slate-800">
              {badge}
            </span>
          )}
        </div>
        <svg
          className={`ml-2 h-4 w-4 flex-shrink-0 text-slate-400 transition-transform ${
            isExpanded ? 'rotate-90' : ''
          }`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
      </button>
      
      {isExpanded && (
        <div
          id={`section-${id}`}
          className="mt-1 space-y-1 pl-4"
          role="region"
          aria-labelledby={`section-header-${id}`}
        >
          {children}
        </div>
      )}
    </div>
  );
};

export default CollapsibleSection;



