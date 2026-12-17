import { Link } from 'react-router-dom';

interface PcsProjectNavProps {
  projectName?: string;
}

export default function PcsProjectNav({ projectName }: PcsProjectNavProps) {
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
          {projectName ?? 'Project'}
        </h1>
        <p className="mt-1 text-caption text-ink-caption">Snagger</p>
      </div>
    </div>
  );
}
