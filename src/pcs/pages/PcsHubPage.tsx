import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useProjectStore } from '../../stores/projectStore';
import { useOrganizationStore } from '../../stores/organizationStore';
import PcsFeatureGate from '../components/PcsFeatureGate';

interface ProjectWithPcs {
  id: string;
  name: string;
  color?: string | null;
  pcsEnabled?: boolean;
  description?: string | null;
}

export default function PcsHubPage() {
  const { projects, fetchProjects, loading } = useProjectStore();
  const { fetchFeatures } = useOrganizationStore();

  useEffect(() => {
    fetchProjects(false);
    fetchFeatures();
  }, [fetchProjects, fetchFeatures]);

  const pcsProjects = (projects as ProjectWithPcs[]).filter(
    (p) => p.id !== 'all' && p.pcsEnabled === true
  );

  return (
    <PcsFeatureGate>
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-section font-semibold text-ink-primary">Project Control</h1>
            <p className="mt-2 text-body text-ink-secondary">
              Select a PCS-enabled project to configure Planning Units, Work Packages, and execution
              setup.
            </p>
          </div>
          <Link
            to="/pcs/library"
            className="shrink-0 rounded-md border border-border-subtle px-4 py-2 text-caption font-medium text-ink-secondary hover:border-primary/40 hover:text-primary"
          >
            Work Package library →
          </Link>
        </div>

        {loading && (
          <p className="mt-8 text-body text-ink-secondary">Loading projects…</p>
        )}

        {!loading && pcsProjects.length === 0 && (
          <div className="mt-8 rounded-lg border border-dashed border-border-subtle p-8 text-center">
            <p className="text-body text-ink-secondary">
              No projects have Project Control enabled yet.
            </p>
            <p className="mt-2 text-caption text-ink-caption">
              An admin can set <code className="text-xs">pcsEnabled: true</code> on a project in
              the database, and enable the <code className="text-xs">project_control</code> org
              feature.
            </p>
          </div>
        )}

        <ul className="mt-8 space-y-2">
          {pcsProjects.map((project) => (
            <li key={project.id}>
              <Link
                to={`/pcs/projects/${project.id}/setup`}
                className="flex items-center gap-3 rounded-lg border border-border-subtle bg-surface-raised px-4 py-4 transition-colors hover:border-primary/40 hover:bg-primary/5"
              >
                <span
                  className="h-3 w-3 shrink-0 rounded-full"
                  style={{ backgroundColor: project.color ?? '#6366f1' }}
                />
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-ink-primary">{project.name}</div>
                  {project.description && (
                    <div className="truncate text-caption text-ink-caption">{project.description}</div>
                  )}
                </div>
                <span className="text-caption text-primary">Open setup →</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </PcsFeatureGate>
  );
}
