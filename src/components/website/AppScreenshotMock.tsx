type AppScreenshotMockProps = {
  variant?: 'dashboard' | 'task';
};

const Pill = ({ label, active }: { label: string; active?: boolean }) => (
  <span
    className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
      active
        ? 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200'
        : 'border-slate-700/70 bg-slate-900/40 text-slate-300'
    }`}
  >
    {label}
  </span>
);

const Stat = ({ label, value, tone }: { label: string; value: string; tone: 'cyan' | 'amber' | 'rose' }) => {
  const toneClass =
    tone === 'cyan'
      ? 'from-cyan-500/20 to-indigo-500/10 border-cyan-400/30'
      : tone === 'amber'
      ? 'from-amber-500/20 to-yellow-500/10 border-amber-400/30'
      : 'from-rose-500/20 to-pink-500/10 border-rose-400/30';
  return (
    <div className={`rounded-xl border bg-gradient-to-br ${toneClass} p-3`}>
      <div className="text-[11px] uppercase tracking-wide text-slate-300/80">{label}</div>
      <div className="mt-1 text-lg font-semibold text-white">{value}</div>
    </div>
  );
};

export default function AppScreenshotMock({ variant = 'dashboard' }: AppScreenshotMockProps) {
  return (
    <div className="rounded-2xl border border-white/10 bg-slate-950/40 shadow-[0_20px_60px_-30px_rgba(0,0,0,0.8)] backdrop-blur">
      {/* Window chrome */}
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/70" />
          <span className="ml-3 text-xs font-semibold text-slate-200">ApprovaX360</span>
        </div>
        <div className="hidden sm:flex items-center gap-2">
          <Pill label="Dashboard" active={variant === 'dashboard'} />
          <Pill label="Tasks" active={variant === 'task'} />
          <Pill label="Approvals" />
        </div>
      </div>

      {/* Body */}
      <div className="grid grid-cols-12 gap-3 p-4">
        {/* Sidebar */}
        <div className="col-span-4 sm:col-span-3">
          <div className="space-y-2 rounded-xl border border-white/10 bg-slate-900/30 p-3">
            <div className="text-[11px] font-semibold text-slate-200">Workspace</div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between rounded-lg bg-slate-950/40 px-2.5 py-2 text-[12px] text-slate-200">
                <span>My Tasks</span>
                <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] text-cyan-200">12</span>
              </div>
              <div className="flex items-center justify-between rounded-lg px-2.5 py-2 text-[12px] text-slate-400">
                <span>Approval Bucket</span>
                <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-200">4</span>
              </div>
              <div className="flex items-center justify-between rounded-lg px-2.5 py-2 text-[12px] text-slate-400">
                <span>Waiting on</span>
                <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] text-rose-200">2</span>
              </div>
            </div>
            <div className="mt-3 text-[11px] font-semibold text-slate-200">Projects</div>
            <div className="space-y-1.5">
              <div className="rounded-lg border border-white/10 bg-slate-950/30 px-2.5 py-2 text-[12px] text-slate-200">
                Finance Ops
              </div>
              <div className="rounded-lg px-2.5 py-2 text-[12px] text-slate-400">Vendor Onboarding</div>
            </div>
          </div>
        </div>

        {/* Main */}
        <div className="col-span-8 sm:col-span-9 space-y-3">
          {/* Header strip */}
          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-900/25 px-4 py-3">
            <div>
              <div className="text-xs uppercase tracking-wide text-slate-400">
                {variant === 'dashboard' ? 'Overview' : 'Task detail'}
              </div>
              <div className="mt-0.5 text-sm font-semibold text-white">
                {variant === 'dashboard' ? 'Today at a glance' : 'Invoice approval — Q4 vendor'}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline-flex rounded-lg bg-indigo-500/15 px-3 py-1.5 text-xs font-semibold text-indigo-200">
                New Task
              </span>
              <span className="inline-flex rounded-lg border border-white/10 bg-slate-950/30 px-3 py-1.5 text-xs text-slate-300">
                Search…
              </span>
            </div>
          </div>

          {variant === 'dashboard' ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Stat label="Open" value="18" tone="cyan" />
                <Stat label="Pending approval" value="6" tone="amber" />
                <Stat label="Overdue" value="3" tone="rose" />
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-900/20 p-4">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-semibold text-white">Recent activity</div>
                  <div className="text-xs text-slate-400">Live</div>
                </div>
                <div className="mt-3 space-y-2">
                  {[
                    { label: 'Assigned to you', tone: 'cyan' },
                    { label: 'Comment mention', tone: 'indigo' },
                    { label: 'Reminder due', tone: 'amber' },
                  ].map((row, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between rounded-lg border border-white/10 bg-slate-950/30 px-3 py-2"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            row.tone === 'cyan'
                              ? 'bg-cyan-400'
                              : row.tone === 'amber'
                              ? 'bg-amber-400'
                              : 'bg-indigo-400'
                          }`}
                        />
                        <span className="text-[12px] text-slate-200">{row.label}</span>
                      </div>
                      <span className="text-[11px] text-slate-400">just now</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              <div className="lg:col-span-2 rounded-xl border border-white/10 bg-slate-900/20 p-4">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-semibold text-white">Timeline</div>
                  <div className="text-xs text-slate-400">Auto‑logged</div>
                </div>
                <div className="mt-3 space-y-2">
                  {[
                    { label: 'Created by Owner', tone: 'indigo' },
                    { label: 'Forwarded to Approver', tone: 'cyan' },
                    { label: 'Status → Pending approval', tone: 'amber' },
                  ].map((row, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between rounded-lg border border-white/10 bg-slate-950/30 px-3 py-2"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            row.tone === 'cyan'
                              ? 'bg-cyan-400'
                              : row.tone === 'amber'
                              ? 'bg-amber-400'
                              : 'bg-indigo-400'
                          }`}
                        />
                        <span className="text-[12px] text-slate-200">{row.label}</span>
                      </div>
                      <span className="text-[11px] text-slate-400">2m</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-900/20 p-4">
                <div className="text-sm font-semibold text-white">Control loop</div>
                <div className="mt-3 space-y-2">
                  <div className="rounded-lg border border-white/10 bg-slate-950/30 px-3 py-2 text-[12px] text-slate-200">
                    Waiting on: Approver
                  </div>
                  <div className="rounded-lg border border-white/10 bg-slate-950/30 px-3 py-2 text-[12px] text-slate-200">
                    Reminder due: Acknowledge
                    <div className="mt-2">
                      <span className="inline-flex items-center rounded-md bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
                        Acknowledge
                      </span>
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-slate-950/30 px-3 py-2 text-[12px] text-slate-200">
                    Recurs: Every 2 weeks • Mon, Wed
                  </div>
                </div>
                <div className="mt-4 text-xs text-slate-400">Recurrence and reminders are mutually exclusive.</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
















