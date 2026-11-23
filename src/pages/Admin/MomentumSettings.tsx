import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { detailPage } from '../../components/detail/styles';
import SectionLabel from '../../components/detail/SectionLabel';

type MomentumPoints = {
  clear_creation: number;
  meaningful_comment: number;
  fast_ack: number;
  task_completed: number;
  completed_early: number;
  completed_on_time: number;
  completed_late: number;
  task_overdue: number;
  approval_within_sla: number;
  first_pass: number;
  task_forwarded: number;
};

type MomentumConfig = {
  enabled: boolean;
  engineVersion: 'legacy' | 'v2';
  timezone: string;
  approvalSlaHours: number;
  earlyThresholdHours: number;
  dailyFloorEnabled: boolean;
  teamVisibilityEnabled: boolean;
  slaAwardsEnabled: boolean;
  points: MomentumPoints;
};

type HistoryRow = {
  id: string;
  version: number;
  note: string | null;
  changedByName: string | null;
  createdAt: string;
  config: MomentumConfig;
};

const POINT_GROUPS: Array<{
  title: string;
  keys: Array<{ key: keyof MomentumPoints; label: string; hint: string }>;
}> = [
  {
    title: 'Delivery',
    keys: [
      { key: 'clear_creation', label: 'Clear task creation', hint: 'Quality conditions required' },
      { key: 'task_completed', label: 'Task completion', hint: 'Assignee, at final approval' },
      { key: 'first_pass', label: 'First-pass quality', hint: 'No prior rejection in the cycle' },
    ],
  },
  {
    title: 'Timeliness',
    keys: [
      { key: 'completed_early', label: 'Completed early', hint: '≥ early threshold before deadline' },
      { key: 'completed_on_time', label: 'Completed on time', hint: 'On or before deadline' },
      { key: 'completed_late', label: 'Completed late', hint: 'Negative marking supported' },
      { key: 'task_overdue', label: 'Overdue', hint: 'One-time; attribution gate in engine' },
    ],
  },
  {
    title: 'Collaboration',
    keys: [
      { key: 'meaningful_comment', label: 'Meaningful comment', hint: 'Anti-spam filter, not quality proof' },
      { key: 'fast_ack', label: 'Fast acknowledgement', hint: 'Once per assignment cycle' },
      { key: 'task_forwarded', label: 'Forwarding', hint: 'Keep at 0 to avoid activity inflation' },
    ],
  },
  {
    title: 'Decisions',
    keys: [
      {
        key: 'approval_within_sla',
        label: 'Approval within SLA',
        hint: 'Only when activation time is reliable',
      },
    ],
  },
];

export default function MomentumSettings() {
  const [config, setConfig] = useState<MomentumConfig | null>(null);
  const [defaults, setDefaults] = useState<MomentumConfig | null>(null);
  const [draft, setDraft] = useState<MomentumConfig | null>(null);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [configRes, historyRes] = await Promise.all([
        api.momentum.getConfig(),
        api.momentum.getConfigHistory(20),
      ]);
      const nextConfig = configRes.data.config as MomentumConfig;
      const nextDefaults = configRes.data.defaults as MomentumConfig;
      setConfig(nextConfig);
      setDefaults(nextDefaults);
      setDraft({ ...nextConfig, points: { ...nextConfig.points } });
      setHistory((historyRes.data.history || []) as HistoryRow[]);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load Momentum configuration');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const dirty = useMemo(() => {
    if (!config || !draft) return false;
    return JSON.stringify(config) !== JSON.stringify(draft);
  }, [config, draft]);

  const stackPreview = useMemo(() => {
    if (!draft) return null;
    const p = draft.points;
    const maxEarn = p.task_completed + p.completed_early + p.first_pass;
    const maxCost = Math.abs(Math.min(0, p.completed_late)) + Math.abs(Math.min(0, p.task_overdue));
    return { maxEarn, maxCost };
  }, [draft]);

  const activityCouldOutweigh = useMemo(() => {
    if (!draft) return false;
    const activity =
      Math.max(0, draft.points.clear_creation) +
      Math.max(0, draft.points.meaningful_comment) +
      Math.max(0, draft.points.fast_ack);
    return activity > draft.points.task_completed && draft.points.task_completed > 0;
  }, [draft]);

  const updatePoint = (key: keyof MomentumPoints, value: string) => {
    if (!draft) return;
    const parsed = value === '' || value === '-' ? 0 : Number(value);
    if (!Number.isFinite(parsed)) return;
    setDraft({
      ...draft,
      points: { ...draft.points, [key]: Math.trunc(parsed) },
    });
  };

  const resetPoint = (key: keyof MomentumPoints) => {
    if (!draft || !defaults) return;
    setDraft({
      ...draft,
      points: { ...draft.points, [key]: defaults.points[key] },
    });
  };

  const handleSave = async () => {
    if (!draft) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await api.momentum.updateConfig({
        ...draft,
        note: note.trim() || undefined,
      });
      const saved = res.data.config as MomentumConfig;
      setConfig(saved);
      setDraft({ ...saved, points: { ...saved.points } });
      setNote('');
      setSuccess(res.data.message || 'Saved. Changes apply to future activity only.');
      const historyRes = await api.momentum.getConfigHistory(20);
      setHistory((historyRes.data.history || []) as HistoryRow[]);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to save configuration');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    if (!confirm('Reset Momentum configuration to system defaults? This writes a new revision and does not change historical scores.')) {
      return;
    }
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await api.momentum.resetConfig();
      const saved = res.data.config as MomentumConfig;
      setConfig(saved);
      setDraft({ ...saved, points: { ...saved.points } });
      setSuccess(res.data.message || 'Reset to defaults.');
      const historyRes = await api.momentum.getConfigHistory(20);
      setHistory((historyRes.data.history || []) as HistoryRow[]);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to reset configuration');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !draft) {
    return (
      <div className={`min-h-screen ${detailPage.bgMuted}`}>
        <div className={`${detailPage.container} py-10 text-sm text-slate-500`}>Loading Momentum OS…</div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${detailPage.bgMuted}`}>
      <div className={`${detailPage.container} py-8 pb-28`}>
        <div className="mb-2 text-sm text-slate-500">
          <Link to="/admin/panel" className="hover:text-slate-800 dark:hover:text-slate-200">
            Admin
          </Link>
          <span className="mx-2">/</span>
          <Link to="/admin/momentum" className="hover:text-slate-800 dark:hover:text-slate-200">
            Momentum OS
          </Link>
          <span className="mx-2">/</span>
          <span>Settings</span>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className={detailPage.title}>Momentum OS™ settings</h1>
            <p className={`mt-1 ${detailPage.subtitle}`}>
              Execution intelligence configuration. Measures reliable outcomes — not busywork.
            </p>
          </div>
          <Link to="/admin/momentum" className={detailPage.btnSecondary}>
            Back to score card
          </Link>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-200">
            {error}
          </div>
        )}
        {success && (
          <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-200">
            {success}
          </div>
        )}

        <div className="mt-8 border-t border-slate-100 dark:border-slate-800" />

        <div className="pt-6">
          <SectionLabel>System status</SectionLabel>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                className="mt-1"
                checked={draft.enabled}
                onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
              />
              <span>
                <span className="block text-sm font-medium text-slate-900 dark:text-slate-100">Enabled</span>
                <span className="block text-xs text-slate-500">
                  Keep off until the v2 scoring engine is validated. Current engine version:{' '}
                  <strong>{draft.engineVersion}</strong>.
                </span>
              </span>
            </label>
            <div>
              <label className={detailPage.fieldLabel}>Engine version</label>
              <select
                className={`mt-1 ${detailPage.fieldSelect}`}
                value={draft.engineVersion}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    engineVersion: e.target.value as 'legacy' | 'v2',
                  })
                }
              >
                <option value="legacy">legacy (current call sites)</option>
                <option value="v2">v2 (execution intelligence — activate after PR B)</option>
              </select>
            </div>
          </div>
          <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">
            New scoring rules stay inactive while engine is legacy or Momentum is disabled. Historical
            scores are never recalculated.
          </p>
        </div>

        <div className="mt-8 border-t border-slate-100 dark:border-slate-800" />

        <div className="pt-6">
          <SectionLabel>Organization parameters</SectionLabel>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className={detailPage.fieldLabel}>Timezone</label>
              <input
                className={`mt-1 ${detailPage.fieldInput}`}
                value={draft.timezone}
                onChange={(e) => setDraft({ ...draft, timezone: e.target.value })}
                placeholder="Asia/Kolkata"
              />
              <p className="mt-1 text-xs text-slate-500">
                Momentum deadline math uses this zone. System overdue markers may still use UTC until
                that job is assessed separately.
              </p>
            </div>
            <div>
              <label className={detailPage.fieldLabel}>Early threshold (hours)</label>
              <input
                type="number"
                min={1}
                className={`mt-1 ${detailPage.fieldInput}`}
                value={draft.earlyThresholdHours}
                onChange={(e) =>
                  setDraft({ ...draft, earlyThresholdHours: Number(e.target.value) || 24 })
                }
              />
            </div>
            <div>
              <label className={detailPage.fieldLabel}>Approval SLA (hours)</label>
              <input
                type="number"
                min={1}
                className={`mt-1 ${detailPage.fieldInput}`}
                value={draft.approvalSlaHours}
                onChange={(e) =>
                  setDraft({ ...draft, approvalSlaHours: Number(e.target.value) || 48 })
                }
              />
            </div>
          </div>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:gap-8">
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={draft.dailyFloorEnabled}
                onChange={(e) => setDraft({ ...draft, dailyFloorEnabled: e.target.checked })}
              />
              Daily score floor at 0
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={draft.teamVisibilityEnabled}
                onChange={(e) => setDraft({ ...draft, teamVisibilityEnabled: e.target.checked })}
              />
              Team-level visibility (private by default)
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={draft.slaAwardsEnabled}
                onChange={(e) => setDraft({ ...draft, slaAwardsEnabled: e.target.checked })}
              />
              SLA awards enabled
            </label>
          </div>
        </div>

        <div className="mt-8 border-t border-slate-100 dark:border-slate-800" />

        <div className="pt-6">
          <SectionLabel>Organization scoring configuration</SectionLabel>
          <p className="mt-2 text-sm text-slate-500">
            Integer points from −20 to +20. Zero-weight activities write no signal under the v2 award
            path. Character thresholds are anti-spam filters, not quality measurements.
          </p>

          {stackPreview && (
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
              A single delivery can earn up to{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                +{stackPreview.maxEarn}
              </span>{' '}
              and cost up to{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                −{stackPreview.maxCost}
              </span>{' '}
              from completion + timeliness + first-pass / overdue.
            </p>
          )}
          {activityCouldOutweigh && (
            <p className="mt-2 text-sm text-amber-700 dark:text-amber-300">
              Activity points (create / comment / ack) can outweigh completion. Prefer outcome-heavy
              weights.
            </p>
          )}

          <div className="mt-6 space-y-8">
            {POINT_GROUPS.map((group) => (
              <div key={group.title}>
                <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {group.title}
                </h3>
                <div className="mt-3 space-y-3">
                  {group.keys.map((item) => (
                    <div
                      key={item.key}
                      className="grid items-center gap-3 sm:grid-cols-[1fr_7rem_auto]"
                    >
                      <div>
                        <div className="text-sm text-slate-900 dark:text-slate-100">{item.label}</div>
                        <div className="text-xs text-slate-500">{item.hint}</div>
                        {defaults && (
                          <div className="text-[11px] text-slate-400">
                            Default {defaults.points[item.key] > 0 ? '+' : ''}
                            {defaults.points[item.key]}
                          </div>
                        )}
                      </div>
                      <input
                        type="number"
                        min={-20}
                        max={20}
                        className={detailPage.fieldInput}
                        value={draft.points[item.key]}
                        onChange={(e) => updatePoint(item.key, e.target.value)}
                      />
                      <button
                        type="button"
                        className={detailPage.btnGhost}
                        onClick={() => resetPoint(item.key)}
                      >
                        Reset
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-8 border-t border-slate-100 dark:border-slate-800" />

        <div className="pt-6">
          <SectionLabel>Configuration principles</SectionLabel>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
            <li>Organization-specific weights</li>
            <li>Changes effective prospectively</li>
            <li>Authorized administrators only</li>
            <li>Audit history of configuration changes</li>
          </ul>

          <div className="mt-4">
            <label className={detailPage.fieldLabel}>Revision note (optional)</label>
            <input
              className={`mt-1 ${detailPage.fieldInput}`}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Why is this changing?"
            />
          </div>

          <button
            type="button"
            className={`mt-6 ${detailPage.btnGhost}`}
            onClick={() => setShowHistory((v) => !v)}
          >
            {showHistory ? 'Hide' : 'Show'} change history
          </button>

          {showHistory && (
            <div className="mt-4 space-y-3">
              {history.length === 0 && (
                <p className="text-sm text-slate-500">No revisions yet.</p>
              )}
              {history.map((row) => (
                <div
                  key={row.id}
                  className="border-t border-slate-100 pt-3 text-sm dark:border-slate-800"
                >
                  <div className="font-medium text-slate-800 dark:text-slate-200">
                    v{row.version}
                    {row.note ? ` — ${row.note}` : ''}
                  </div>
                  <div className="text-xs text-slate-500">
                    {row.changedByName || 'Unknown'} ·{' '}
                    {new Date(row.createdAt).toLocaleString()} · enabled={String(row.config.enabled)}{' '}
                    · engine={row.config.engineVersion}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {(dirty || saving) && (
        <div className="fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
          <div className={`${detailPage.container} flex flex-wrap items-center justify-between gap-3`}>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Changes apply to future activity only.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                className={detailPage.btnSecondary}
                disabled={saving}
                onClick={() => {
                  if (config) setDraft({ ...config, points: { ...config.points } });
                }}
              >
                Discard
              </button>
              <button
                type="button"
                className={detailPage.btnSecondary}
                disabled={saving}
                onClick={handleResetDefaults}
              >
                Reset to defaults
              </button>
              <button
                type="button"
                className={detailPage.btnPrimary}
                disabled={saving || !dirty}
                onClick={handleSave}
              >
                {saving ? 'Saving…' : 'Save configuration'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
