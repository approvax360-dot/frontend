import { ReactNode, useEffect } from 'react';
import { useOrganizationStore } from '../../stores/organizationStore';
import { PCS_FEATURE_KEY } from '../types';

interface PcsFeatureGateProps {
  children: ReactNode;
}

/** Gates PCS routes on org `project_control` feature flag */
export default function PcsFeatureGate({ children }: PcsFeatureGateProps) {
  const { features, fetchFeatures, loading } = useOrganizationStore();
  const hasFetched = features.length > 0;

  useEffect(() => {
    if (!hasFetched) {
      fetchFeatures();
    }
  }, [hasFetched, fetchFeatures]);

  if (!hasFetched && loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <p className="text-body text-ink-secondary">Loading Project Control…</p>
      </div>
    );
  }

  const enabled = useOrganizationStore.getState().isFeatureEnabled(PCS_FEATURE_KEY);
  if (!enabled) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="text-section font-semibold text-ink-primary">Project Control</h1>
        <p className="mt-2 text-body text-ink-secondary">
          Project Control is not enabled for your organization. Contact your administrator to
          enable the <code className="text-caption">project_control</code> feature.
        </p>
        <a href="/workspace" className="mt-4 inline-block text-caption text-primary hover:underline">
          Back to workspace
        </a>
      </div>
    );
  }

  return <>{children}</>;
}
