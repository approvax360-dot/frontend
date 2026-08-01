import { Link, useLocation, useParams } from 'react-router-dom';
import { cn } from '../../lib/cn';

interface PcsProjectNavProps {
  projectName?: string;
}

const TABS = [
  { id: 'setup', label: 'Planning Setup', path: 'setup' },
  { id: 'packages', label: 'Work Packages', path: 'packages' },
] as const;

export default function PcsProjectNav({ projectName }: PcsProjectNavProps) {
  const { projectId } = useParams<{ projectId: string }>();
  const location = useLocation();
  const base = `/pcs/projects/${projectId}`;

  return (
    <div className="border-b border-border-subtle bg-surface-raised/60">
      <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
        <nav className="mb-1 text-caption text-ink-caption">
          <Link to="/pcs" className="hover:text-primary">
            Project Control
          </Link>
          <span className="mx-1.5">/</span>
          <span className="text-ink-secondary">{projectName ?? 'Project'}</span>
        </nav>
        <h1 className="text-section font-semibold text-ink-primary">
          {projectName ? `${projectName} — Control Setup` : 'Project Control Setup'}
        </h1>
        <div className="mt-4 flex gap-1 border-b border-transparent">
          {TABS.map((tab) => {
            const href = `${base}/${tab.path}`;
            const active = location.pathname.startsWith(href);
            return (
              <Link
                key={tab.id}
                to={href}
                className={cn(
                  'rounded-t-md px-4 py-2 text-caption font-medium transition-colors',
                  active
                    ? 'border border-b-0 border-border-subtle bg-surface text-primary'
                    : 'text-ink-secondary hover:bg-surface-sunken hover:text-ink-primary'
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
