import { Link } from 'react-router-dom';
import { publicSignupPath } from '../../lib/publicRegistration';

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
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">System mechanics</div>
          <h1 className="mt-2 text-3xl font-semibold text-white">Backward accountability in motion.</h1>
          <p className="mt-3 text-sm text-slate-300">
            Pain, belief, system, outcome. The mechanics that make closure inevitable.
          </p>
        </div>
        <Link
          to={publicSignupPath()}
          className="inline-flex items-center justify-center rounded-lg bg-gradient-to-r from-indigo-500 to-cyan-500 px-4 py-2 text-sm font-semibold text-white hover:opacity-95"
        >
          Get started
        </Link>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Section
          title="Backward Accountability™"
          desc="Closure must return to the Initiator."
          bullets={[
            'Forward flow moves freely across teams',
            'Backward flow returns step by step',
            'Initiator authority defines final closure',
          ]}
        />
        <Section
          title="Execution Intelligence Dashboard"
          desc="One view: bottlenecks, velocity, congestion."
          bullets={[
            'OMI — Organizational Momentum Index',
            'Approval turnaround & depth distribution',
            'Aging matrix and bottleneck nodes',
            'Control Tower for ops and leadership',
          ]}
        />
        <Section
          title="Momentum OS"
          desc="Behavioral layer on top of task flow."
          bullets={[
            'Decision velocity and response patterns',
            'Workflow congestion by department',
            'Execution momentum, not just status',
          ]}
        />
        <Section
          title="System Memory"
          desc="Performance captured without opinion."
          bullets={[
            'Execution signature built from real work',
            'Friction index highlights slow points',
            'Appraisals grounded in history, not debate',
          ]}
        />
        <Section
          title="Silent Follow-Up"
          desc="The system does the chasing."
          bullets={[
            'Automated reminders with acknowledgment',
            'Return state visibility for every task',
            'Closure loop prevents silent leaks',
          ]}
        />
        <Section
          title="Culture Layer"
          desc="Structure, not slogans."
          bullets={[
            'Trust-by-design through routing',
            'Clear audit trails for ownership',
            'Consistent closure behavior at scale',
          ]}
        />
      </div>
    </div>
  );
}
















