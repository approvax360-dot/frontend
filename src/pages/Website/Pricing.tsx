import { Link } from 'react-router-dom';
import { publicSignupPath } from '../../lib/publicRegistration';

const Plan = ({
  name,
  price,
  desc,
  features,
  highlight,
}: {
  name: string;
  price: string;
  desc: string;
  features: string[];
  highlight?: boolean;
}) => (
  <div
    className={`rounded-2xl border p-6 ${
      highlight
        ? 'border-cyan-400/30 bg-gradient-to-br from-cyan-500/15 to-indigo-500/10 ring-1 ring-cyan-400/25'
        : 'border-white/10 bg-white/5'
    }`}
  >
    <div className="flex items-center justify-between gap-3">
      <div className="text-lg font-semibold text-white">{name}</div>
      {highlight && (
        <span className="rounded-full bg-cyan-500/15 px-2.5 py-1 text-xs font-semibold text-cyan-200">
          Most popular
        </span>
      )}
    </div>
    <div className="mt-2 text-sm text-slate-300">{desc}</div>
    <div className="mt-5 text-3xl font-semibold text-white">{price}</div>
    <ul className="mt-5 space-y-2 text-sm text-slate-300">
      {features.map((f) => (
        <li key={f} className="flex gap-2">
          <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-indigo-400" />
          <span>{f}</span>
        </li>
      ))}
    </ul>
    <Link
      to={publicSignupPath()}
      className={`mt-6 inline-flex w-full items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold ${
        highlight ? 'bg-white text-slate-900 hover:bg-slate-100' : 'bg-white/10 text-white hover:bg-white/15'
      }`}
    >
      Get started
    </Link>
  </div>
);

export default function Pricing() {
  return (
    <div className="mx-auto max-w-[1440px] px-3 py-14 sm:px-4">
      <div>
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Pricing</div>
        <h1 className="mt-2 text-3xl font-semibold text-white">Plans that scale closure and accountability.</h1>
        <p className="mt-3 text-sm text-slate-300">
          Start small, then expand across teams without losing system memory.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Plan
          name="Starter"
          price="₹0"
          desc="For testing workflows and small teams."
          features={['Core task management', 'Approvals bucket', 'Basic reminders']}
        />
        <Plan
          name="Team"
          price="₹789 / user"
          desc="For teams running recurring approvals at scale."
          features={['Recurring tasks', 'Advanced reminders', 'Departments + roles']}
          highlight
        />
        <Plan
          name="Enterprise"
          price="Contact"
          desc="For regulated teams and org-wide rollout."
          features={['SSO (roadmap)', 'Custom reporting', 'Dedicated support']}
        />
      </div>
    </div>
  );
}
















