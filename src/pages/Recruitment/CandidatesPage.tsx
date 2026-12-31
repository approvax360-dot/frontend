import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { detailPage } from '../../components/detail/styles';
import ResumeViewer, { resumeHref } from './ResumeViewer';
import ListSortControl from '../../components/lists/ListSortControl';
import { useListSort } from '../../hooks/useListSort';
import { sortByTime, timeOf } from '../../utils/listSort';

export default function CandidatesPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [previewResume, setPreviewResume] = useState<{ url: string; title: string } | null>(null);
  const { order: candidateOrder } = useListSort('candidates');
  const sortedRows = useMemo(
    () => sortByTime(rows, candidateOrder, (row) => timeOf(row.createdAt, row.updatedAt)),
    [rows, candidateOrder],
  );

  useEffect(() => {
    api.get('/recruitment/candidates')
      .then((res) => setRows(res.data || []))
      .catch((e) => setError(e?.response?.data?.error || 'Failed to load candidates'));
  }, []);

  return (
    <div className="h-full overflow-auto bg-slate-50 p-4 dark:bg-slate-900 sm:p-6">
      <div className="mx-auto max-w-4xl space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold">Candidates</h1>
          <div className="flex items-center gap-2">
            <ListSortControl tabId="candidates" />
            <Link to="/recruitment" className="text-sm text-indigo-700">Back</Link>
          </div>
        </div>
        {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}
        <ul className="rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
          {sortedRows.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 text-sm last:border-b-0 dark:border-slate-700">
              <div>
                <div className="font-medium">{row.name}</div>
                <div className="text-xs text-slate-500">{row.email} · {row.phone || 'No phone'} · {row.applications?.length || 0} applications</div>
              </div>
              {row.resumeUrl ? (
                <button
                  type="button"
                  className={detailPage.btnSecondary}
                  onClick={() => setPreviewResume({ url: row.resumeUrl, title: row.name || 'Resume' })}
                >
                  View resume
                </button>
              ) : (
                <span className="text-xs text-slate-400">No resume</span>
              )}
            </li>
          ))}
          {rows.length === 0 && <li className="px-4 py-6 text-sm text-slate-500">No candidates yet.</li>}
        </ul>
      </div>

      {previewResume && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button type="button" className="absolute inset-0 bg-slate-900/50" aria-label="Close resume window" onClick={() => setPreviewResume(null)} />
          <section className="relative z-10 flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 dark:border-slate-700">
              <div>
                <p className={detailPage.sectionLabel}>Resume view</p>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{previewResume.title}</h2>
              </div>
              <div className="flex gap-2">
                <a className={detailPage.btnSecondary} href={resumeHref(previewResume.url)} target="_blank" rel="noreferrer">
                  Open file
                </a>
                <button type="button" className={detailPage.btnGhost} onClick={() => setPreviewResume(null)}>Close</button>
              </div>
            </div>
            <div className="min-h-0 flex-1 bg-slate-100 dark:bg-slate-950">
              <ResumeViewer url={previewResume.url} title={previewResume.title} />
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
