export default function Security() {
  return (
    <div className="mx-auto max-w-[1440px] px-3 py-14 sm:px-4">
      <div>
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Security</div>
        <h1 className="mt-2 text-3xl font-semibold text-white">Designed for controlled access and auditability.</h1>
        <p className="mt-3 text-sm text-slate-300">
          ApprovaX360 keeps workflows structured and actions traceable.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {[
          {
            title: 'Role-based access',
            desc: 'Admin vs member controls and organization boundaries.',
          },
          {
            title: 'Activity logs',
            desc: 'Key task events are recorded to support audit trails.',
          },
          {
            title: 'Reminders + recurrence guardrails',
            desc: 'Mutual exclusivity prevents duplicate automation paths.',
          },
          {
            title: 'Operational visibility',
            desc: 'Approval bucket and overdue views keep teams aligned.',
          },
        ].map((item) => (
          <div key={item.title} className="rounded-2xl border border-white/10 bg-white/5 p-6">
            <div className="text-lg font-semibold text-white">{item.title}</div>
            <div className="mt-2 text-sm text-slate-300">{item.desc}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
















