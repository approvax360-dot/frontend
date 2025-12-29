import { Link } from 'react-router-dom';

const Section = ({ title, desc, bullets }: { title: string; desc: string; bullets: string[] }) => (
  <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
    <div className="text-lg font-semibold text-white">{title}</div>
    <div className="mt-2 text-sm text-slate-300">{desc}</div>
    <ul className="mt-4 space-y-2 text-sm text-slate-300">
      {bullets.map((b) => (
        <li key={b} className="flex gap-2">
          <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-cyan-400" />
          <span>{b}</span>
        </li>
      ))}
    </ul>
  </div>
);

export default function Features() {
  return (
    <div className="mx-auto max-w-[1440px] px-3 py-14 sm:px-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Features</div>
          <h1 className="mt-2 text-3xl font-semibold text-white">Everything you need to run approvals and recurring work.</h1>
          <p className="mt-3 text-sm text-slate-300">
            Built around the real workflow: assign → approve → track → repeat.
          </p>
        </div>
        <Link
          to="/signup"
          className="inline-flex items-center justify-center rounded-lg bg-gradient-to-r from-indigo-500 to-cyan-500 px-4 py-2 text-sm font-semibold text-white hover:opacity-95"
        >
          Get started
        </Link>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Section
          title="Approvals"
          desc="Bucket views, stages, and clear responsibility."
          bullets={[
            'Approval bucket for pending actions',
            '360° routing or specific approvers',
            'Activity logs for auditability',
          ]}
        />
        <Section
          title="Recurring tasks + reminders"
          desc="Automate repeat work with guardrails."
          bullets={[
            'Daily/weekly/monthly recurrence rules',
            'Weekly weekday selection + monthly day selection',
            'Reminders are mutually exclusive with recurrence (prevents spam/duplication)',
          ]}
        />
        <Section
          title="Task detail UX"
          desc="All context in one place."
          bullets={[
            'Timeline + comments + mentions',
            'Attachments and checklist support',
            'Status controls with consistent labels',
          ]}
        />
        <Section
          title="Admin controls"
          desc="Scale across teams."
          bullets={[
            'Departments, roles, and permissions',
            'Organization-level configuration',
            'Super admin tools (where applicable)',
          ]}
        />
      </div>
    </div>
  );
}
















