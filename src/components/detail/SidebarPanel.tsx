import { cn } from '../../lib/cn';
import SectionLabel from './SectionLabel';

interface SidebarPanelProps {
  title: string;
  count?: number;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}

export default function SidebarPanel({
  title,
  count,
  defaultOpen = true,
  children,
  className,
}: SidebarPanelProps) {
  return (
    <details open={defaultOpen} className={cn('group', className)}>
      <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        <SectionLabel className="mb-0 inline-flex items-center hover:text-slate-500">
          {title}
          {count !== undefined && (
            <span className="ml-1.5 font-normal normal-case tabular-nums text-slate-400">
              ({count})
            </span>
          )}
        </SectionLabel>
      </summary>
      <div className="mt-2.5">{children}</div>
    </details>
  );
}
