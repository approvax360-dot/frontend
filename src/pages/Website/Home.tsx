import { Link } from 'react-router-dom';
import TiltCard from '../../components/website/TiltCard';
import AppScreenshotMock from '../../components/website/AppScreenshotMock';
import ScreenshotCard from '../../components/website/ScreenshotCard';

const FeatureCard = ({
  title,
  desc,
  tone,
}: {
  title: string;
  desc: string;
  tone: 'indigo' | 'cyan' | 'amber' | 'rose';
}) => {
  const ring =
    tone === 'cyan'
      ? 'ring-cyan-400/25'
      : tone === 'amber'
      ? 'ring-amber-400/25'
      : tone === 'rose'
      ? 'ring-rose-400/25'
      : 'ring-indigo-400/25';
  const glow =
    tone === 'cyan'
      ? 'from-cyan-500/15 to-indigo-500/5'
      : tone === 'amber'
      ? 'from-amber-500/15 to-yellow-500/5'
      : tone === 'rose'
      ? 'from-rose-500/15 to-pink-500/5'
      : 'from-indigo-500/15 to-cyan-500/5';

  return (
    <div className={`rounded-2xl border border-white/10 bg-gradient-to-br ${glow} p-5 ring-1 ${ring}`}>
      <div className="text-sm font-semibold text-white">{title}</div>
      <div className="mt-2 text-sm text-slate-300">{desc}</div>
    </div>
  );
};

export default function Home() {
  return (
    <div>
      {/* Hero */}
      <section className="relative">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-10 px-3 py-14 sm:px-4 md:py-20 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200">
              <span className="h-2 w-2 rounded-full bg-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.8)]" />
              The boomerang workflow for modern teams
            </div>
            <h1 className="mt-5 text-4xl font-semibold tracking-tight text-white sm:text-5xl">
              Send tasks out. They come back with results.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-300">
              ApprovaX360 makes leadership easier: <span className="text-white/90 font-semibold">Waiting On</span> tells you exactly what’s stuck,
              <span className="text-white/90 font-semibold"> reminders require acknowledgment</span>, and
              <span className="text-white/90 font-semibold"> recurring tasks prevent compliance misses</span>.
              Clean UI, high accountability—without chasing people.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                to="/signup"
                className="inline-flex items-center justify-center rounded-lg bg-gradient-to-r from-indigo-500 to-cyan-500 px-5 py-3 text-sm font-semibold text-white shadow-[0_16px_40px_-18px_rgba(59,130,246,0.9)] hover:opacity-95"
              >
                Create your workspace
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center justify-center rounded-lg border border-white/10 bg-white/5 px-5 py-3 text-sm font-semibold text-slate-100 hover:bg-white/10"
              >
                Sign in
              </Link>
              <Link
                to="/features"
                className="inline-flex items-center justify-center px-2 py-3 text-sm font-semibold text-slate-300 hover:text-white"
              >
                See how it works →
              </Link>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="text-xs text-slate-400">Leaders get</div>
                <div className="mt-1 text-sm font-semibold text-white">Boilerplate‑free visibility</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="text-xs text-slate-400">Teams get</div>
                <div className="mt-1 text-sm font-semibold text-white">Milestones via checklists</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="text-xs text-slate-400">Orgs get</div>
                <div className="mt-1 text-sm font-semibold text-white">Compliance by recurrence</div>
              </div>
            </div>
          </div>

          {/* Tilt screenshots */}
          <div className="lg:col-span-6">
            <div className="relative">
              <div className="pointer-events-none absolute -inset-6 rounded-[32px] bg-gradient-to-br from-indigo-500/20 via-cyan-500/10 to-rose-500/10 blur-2xl" />
              <div className="grid grid-cols-1 gap-6">
                <TiltCard className="animate-[floaty_8s_ease-in-out_infinite]">
                  <div className="relative">
                    <div className="pointer-events-none absolute -inset-1 rounded-2xl bg-gradient-to-r from-indigo-500/30 via-cyan-500/25 to-rose-500/20 blur" />
                    <ScreenshotCard
                      src="/screenshots/dashboard.png"
                      alt="ApprovaX360 dashboard"
                      fallback={<AppScreenshotMock variant="dashboard" />}
                    />
                  </div>
                </TiltCard>
                <div className="hidden md:block">
                  <TiltCard className="animate-[floaty_10s_ease-in-out_infinite] [animation-delay:-2s]">
                    <div className="relative">
                      <div className="pointer-events-none absolute -inset-1 rounded-2xl bg-gradient-to-r from-cyan-500/25 via-indigo-500/20 to-amber-500/20 blur" />
                      <ScreenshotCard
                        src="/screenshots/task-detail.png"
                        alt="ApprovaX360 task detail"
                        fallback={<AppScreenshotMock variant="task" />}
                      />
                    </div>
                  </TiltCard>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Boomerang Loop */}
      <section className="mx-auto max-w-[1440px] px-3 pb-14 sm:px-4">
        <div className="rounded-3xl border border-white/10 bg-gradient-to-r from-indigo-500/15 via-cyan-500/10 to-transparent p-6">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Why it’s a game changer</div>
          <h2 className="mt-2 text-2xl font-semibold text-white">Work doesn’t disappear—it loops back with accountability.</h2>
          <p className="mt-2 text-sm text-slate-300">
            Tasks move forward, approvals return, waiting items are visible, reminders are acknowledged, and recurring work never slips.
          </p>

          <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-4">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="text-sm font-semibold text-white">Create + assign</div>
              <div className="mt-1 text-sm text-slate-300">Owner → assignee with due dates, priority, and clarity.</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="text-sm font-semibold text-white">Templates + 360</div>
              <div className="mt-1 text-sm text-slate-300">Customize flows; tasks “boomerang” back with decisions.</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="text-sm font-semibold text-white">Waiting On + reminders</div>
              <div className="mt-1 text-sm text-slate-300">See what’s stuck. Reminders require acknowledgment.</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="text-sm font-semibold text-white">Recurring compliance</div>
              <div className="mt-1 text-sm text-slate-300">Auto-repeat critical work—no missed deadlines.</div>
            </div>
          </div>
        </div>
      </section>

      {/* Short testimonials */}
      <section className="mx-auto max-w-[1440px] px-3 py-4 sm:px-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-slate-950/30 p-5">
            <div className="text-sm text-slate-200">
              “I stopped chasing updates. Waiting On tells me exactly where work is stuck.”
            </div>
            <div className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Team Lead</div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-slate-950/30 p-5">
            <div className="text-sm text-slate-200">
              “Reminders with acknowledgment eliminated the ‘I didn’t see it’ excuse.”
            </div>
            <div className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Operations Manager</div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-slate-950/30 p-5">
            <div className="text-sm text-slate-200">
              “Recurring tasks made compliance predictable—no last-minute panic.”
            </div>
            <div className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Finance Controller</div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-[1440px] px-3 py-14 sm:px-4">
        <div className="flex items-end justify-between gap-6">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Core flow</div>
            <h2 className="mt-2 text-2xl font-semibold text-white">Step‑by‑step, the way teams actually work.</h2>
            <p className="mt-2 text-sm text-slate-300">
              The essentials first—then scale into templates, automation, admin controls, and reporting.
            </p>
          </div>
          <Link to="/features" className="hidden sm:inline-flex text-sm font-semibold text-slate-300 hover:text-white">
            Explore features →
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <div className="text-xs font-semibold text-cyan-200">Step 1</div>
            <div className="mt-2 text-base font-semibold text-white">Create and assign</div>
            <div className="mt-2 text-sm text-slate-300">Owner → assignee, due date, checklists, and clear milestones.</div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <div className="text-xs font-semibold text-indigo-200">Step 2</div>
            <div className="mt-2 text-base font-semibold text-white">Route approvals</div>
            <div className="mt-2 text-sm text-slate-300">Templates, 360 routing, and audit-ready timeline history.</div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <div className="text-xs font-semibold text-amber-200">Step 3</div>
            <div className="mt-2 text-base font-semibold text-white">Automate repeats</div>
            <div className="mt-2 text-sm text-slate-300">
              Weekly/monthly recurrence or reminders + acknowledgment (mutually exclusive by design).
            </div>
          </div>
        </div>
      </section>

      {/* Feature grid */}
      <section className="mx-auto max-w-[1440px] px-3 pb-16 sm:px-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FeatureCard
            tone="indigo"
            title="Approval engine that matches reality"
            desc="360° routing, specific approvers, templates, and clean bucket views."
          />
          <FeatureCard
            tone="cyan"
            title="Recurring tasks, without chaos"
            desc="Daily/weekly/monthly rules with durations, ends, and safe parent/instance handling."
          />
          <FeatureCard
            tone="amber"
            title="Reminders that get acknowledged"
            desc="Due reminders create notifications and a clear “acknowledge” UX in the task detail."
          />
          <FeatureCard
            tone="rose"
            title="Timeline-first accountability"
            desc="Actions are logged. Comments, mentions, and status transitions stay visible."
          />
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl border border-white/10 bg-gradient-to-r from-indigo-500/15 via-cyan-500/10 to-transparent p-6 sm:flex-row sm:items-center">
          <div>
            <div className="text-sm font-semibold text-white">Ready to build your workflow?</div>
            <div className="mt-1 text-sm text-slate-300">Spin up an org and start assigning work in minutes.</div>
          </div>
          <Link
            to="/signup/organization"
            className="inline-flex items-center justify-center rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100"
          >
            Create organization
          </Link>
        </div>
      </section>
    </div>
  );
}


