import { useEffect, useState } from 'react';
import { appDownloadUrl, fetchPublicAppReleases, formatAppSize, type PublicAppReleases } from '../../lib/appReleases';

export default function AppDownloadButtons({ compact = false }: { compact?: boolean }) {
  const [releases, setReleases] = useState<PublicAppReleases>({ android: null, ios: null });

  useEffect(() => {
    fetchPublicAppReleases()
      .then(setReleases)
      .catch(() => setReleases({ android: null, ios: null }));
  }, []);

  const cards = [
    { key: 'android' as const, label: 'Android', empty: 'Android app coming soon' },
    { key: 'ios' as const, label: 'iOS', empty: 'iOS app coming soon' },
  ];

  return (
    <div id="download-apps" className={compact ? 'flex flex-col gap-3 sm:flex-row' : 'grid gap-4 sm:grid-cols-2'}>
      {cards.map((card) => {
        const release = releases[card.key];
        const ready = !!release;
        const href = release ? appDownloadUrl(release) : undefined;
        return (
          <a
            key={card.key}
            href={href}
            aria-disabled={!ready}
            className={`rounded-2xl border px-5 py-4 text-left transition ${
              ready
                ? 'border-slate-200 bg-white text-slate-900 hover:border-[#6C3BFF]/40 hover:shadow-[0_8px_24px_-12px_rgba(108,59,255,0.45)]'
                : 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400'
            }`}
            onClick={(event) => {
              if (!ready) event.preventDefault();
            }}
          >
            <p className="text-xs font-semibold uppercase tracking-wide">{card.label}</p>
            <p className="mt-1 text-base font-semibold">{ready ? `Download ${card.label}` : card.empty}</p>
            {release && (
              <p className="mt-1 text-xs text-slate-500">
                Stable {release.version}
                {release.size ? ` · ${formatAppSize(release.size)}` : ''}
              </p>
            )}
          </a>
        );
      })}
    </div>
  );
}
