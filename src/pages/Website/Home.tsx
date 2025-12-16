import { Link } from 'react-router-dom';
import { useEffect, useRef } from 'react';
import TiltCard from '../../components/website/TiltCard';
import AppScreenshotMock from '../../components/website/AppScreenshotMock';
import ScreenshotCard from '../../components/website/ScreenshotCard';

const FeatureCard = ({
  title,
  desc,
  tone,
  animationClass = '',
  style,
}: {
  title: string;
  desc: string;
  tone: 'indigo' | 'cyan' | 'amber' | 'rose';
  animationClass?: string;
  style?: React.CSSProperties;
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
    <div className={`rounded-2xl border border-white/10 bg-gradient-to-br ${glow} p-5 ring-1 ${ring} opacity-0 ${animationClass}`} style={style}>
      <div className="text-sm font-semibold text-white">{title}</div>
      <div className="mt-2 text-sm text-slate-300">{desc}</div>
    </div>
  );
};

export default function Home() {
  const heroLeftRef = useRef<HTMLDivElement>(null);
  const heroRightRef = useRef<HTMLDivElement>(null);
  const heroCardsRef = useRef<HTMLDivElement>(null);
  const boomerangSectionRef = useRef<HTMLDivElement>(null);
  const boomerangCardsRef = useRef<HTMLDivElement>(null);
  const testimonialsRef = useRef<HTMLDivElement>(null);
  const stepsHeaderRef = useRef<HTMLDivElement>(null);
  const stepsCardsRef = useRef<HTMLDivElement>(null);
  const featuresRef = useRef<HTMLDivElement>(null);
  const finalCTARef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observerOptions = {
      threshold: 0.1,
      rootMargin: '0px 0px -50px 0px',
    };

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.remove('opacity-0');
          observer.unobserve(entry.target);
        }
      });
    }, observerOptions);

    // Function to observe elements and check if already in view
    const observeElements = () => {
      const refs = [
        heroLeftRef, heroRightRef, heroCardsRef,
        boomerangSectionRef, boomerangCardsRef,
        testimonialsRef, stepsHeaderRef, stepsCardsRef,
        featuresRef, finalCTARef
      ];

      refs.forEach((ref) => {
        if (ref.current) {
          // Check and observe container
          if (ref.current.classList.contains('opacity-0')) {
            // Check if already in view
            const rect = ref.current.getBoundingClientRect();
            const isInView = rect.top < window.innerHeight && rect.bottom > 0;
            if (isInView) {
              ref.current.classList.remove('opacity-0');
            } else {
              observer.observe(ref.current);
            }
          }
          
          // Check and observe children
          const children = ref.current.querySelectorAll('.opacity-0');
          children.forEach((child) => {
            const rect = child.getBoundingClientRect();
            const isInView = rect.top < window.innerHeight && rect.bottom > 0;
            if (isInView) {
              child.classList.remove('opacity-0');
            } else {
              observer.observe(child);
            }
          });
        }
      });
    };

    // Initial observation after DOM is ready
    const timeoutId = setTimeout(observeElements, 50);

    return () => {
      clearTimeout(timeoutId);
      observer.disconnect();
    };
  }, []);

  return (
    <div>
      {/* Hero */}
      <section className="relative">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-10 px-3 py-14 sm:px-4 md:py-20 lg:grid-cols-12 lg:items-center">
          <div ref={heroLeftRef} className="lg:col-span-6 opacity-0 animate-fade-in-right">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200">
              <span className="h-2 w-2 rounded-full bg-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.8)]" />
              The boomerang workflow for modern teams
            </div>
            <h1 className="mt-5 text-4xl font-semibold tracking-tight text-white sm:text-5xl">
              Send tasks out. They come back with results.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-300">
              ApprovaX360 makes leadership easier: <span className="text-white/90 font-semibold">Waiting On</span> tells you exactly what's stuck,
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

            <div ref={heroCardsRef} className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-white/10 bg-white/5 p-3 opacity-0 animate-fade-in-up" style={{ animationDelay: '150ms' }}>
                <div className="text-xs text-slate-400">Leaders get</div>
                <div className="mt-1 text-sm font-semibold text-white">Boilerplate‑free visibility</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-3 opacity-0 animate-fade-in-up" style={{ animationDelay: '300ms' }}>
                <div className="text-xs text-slate-400">Teams get</div>
                <div className="mt-1 text-sm font-semibold text-white">Milestones via checklists</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-3 opacity-0 animate-fade-in-up" style={{ animationDelay: '450ms' }}>
                <div className="text-xs text-slate-400">Orgs get</div>
                <div className="mt-1 text-sm font-semibold text-white">Compliance by recurrence</div>
              </div>
            </div>
          </div>

          {/* Tilt screenshots */}
          <div ref={heroRightRef} className="lg:col-span-6 opacity-0 animate-fade-in-left">
            <div className="relative">
              <div className="pointer-events-none absolute -inset-6 rounded-[32px] bg-gradient-to-br from-indigo-500/5 via-cyan-500/3 to-rose-500/3 blur-2xl" />
              <div className="grid grid-cols-1 gap-6">
                <div className="animate-[floaty_8s_ease-in-out_infinite]">
                  <TiltCard>
                    <div className="relative">
                      <div className="pointer-events-none absolute -inset-1 rounded-2xl bg-gradient-to-r from-indigo-500/8 via-cyan-500/6 to-rose-500/5 blur" />
                      <ScreenshotCard
                        src="/screenshots/dashboard.png"
                        alt="ApprovaX360 dashboard"
                        fallback={<AppScreenshotMock variant="dashboard" />}
                      />
                    </div>
                  </TiltCard>
                </div>
                <div className="hidden md:block animate-[floaty_10s_ease-in-out_infinite] [animation-delay:-2s]">
                  <TiltCard>
                    <div className="relative">
                      <div className="pointer-events-none absolute -inset-1 rounded-2xl bg-gradient-to-r from-cyan-500/6 via-indigo-500/5 to-amber-500/5 blur" />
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
        <div ref={boomerangSectionRef} className="rounded-3xl border border-white/10 bg-gradient-to-r from-indigo-500/15 via-cyan-500/10 to-transparent p-6 opacity-0 animate-fade-in-up">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Why it's a game changer</div>
          <h2 className="mt-2 text-2xl font-semibold text-white">Work doesn't disappear—it loops back with accountability.</h2>
          <p className="mt-2 text-sm text-slate-300">
            Tasks move forward, approvals return, waiting items are visible, reminders are acknowledged, and recurring work never slips.
          </p>

          <div ref={boomerangCardsRef} className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-4">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 opacity-0 animate-fade-in-up brightness-75 hover:brightness-100 hover:bg-white/10 transition-all duration-300 cursor-pointer" style={{ animationDelay: '150ms' }}>
              <div className="text-sm font-semibold text-white">Create + assign</div>
              <div className="mt-1 text-sm text-slate-300">Owner → assignee with due dates, priority, and clarity.</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 opacity-0 animate-fade-in-up brightness-75 hover:brightness-100 hover:bg-white/10 transition-all duration-300 cursor-pointer" style={{ animationDelay: '300ms' }}>
              <div className="text-sm font-semibold text-white">Templates + 360</div>
              <div className="mt-1 text-sm text-slate-300">Customize flows; tasks "boomerang" back with decisions.</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 opacity-0 animate-fade-in-up brightness-75 hover:brightness-100 hover:bg-white/10 transition-all duration-300 cursor-pointer" style={{ animationDelay: '450ms' }}>
              <div className="text-sm font-semibold text-white">Waiting On + reminders</div>
              <div className="mt-1 text-sm text-slate-300">See what's stuck. Reminders require acknowledgment.</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 opacity-0 animate-fade-in-up brightness-75 hover:brightness-100 hover:bg-white/10 transition-all duration-300 cursor-pointer" style={{ animationDelay: '600ms' }}>
              <div className="text-sm font-semibold text-white">Recurring compliance</div>
              <div className="mt-1 text-sm text-slate-300">Auto-repeat critical work—no missed deadlines.</div>
            </div>
          </div>
        </div>
      </section>

      {/* Short testimonials */}
      <section ref={testimonialsRef} className="mx-auto max-w-[1440px] px-3 py-4 sm:px-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-slate-950/30 p-5 opacity-0 animate-fade-in-left">
            <div className="text-sm text-slate-200">
              "I stopped chasing updates. Waiting On tells me exactly where work is stuck."
            </div>
            <div className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Team Lead</div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-slate-950/30 p-5 opacity-0 animate-fade-in-up" style={{ animationDelay: '200ms' }}>
            <div className="text-sm text-slate-200">
              "Reminders with acknowledgment eliminated the 'I didn't see it' excuse."
            </div>
            <div className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Operations Manager</div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-slate-950/30 p-5 opacity-0 animate-fade-in-right" style={{ animationDelay: '400ms' }}>
            <div className="text-sm text-slate-200">
              "Recurring tasks made compliance predictable—no last-minute panic."
            </div>
            <div className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Finance Controller</div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-[1440px] px-3 py-14 sm:px-4">
        <div ref={stepsHeaderRef} className="flex items-end justify-between gap-6 opacity-0 animate-fade-in-down">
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

        <div ref={stepsCardsRef} className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5 opacity-0 animate-fade-in-left">
            <div className="text-xs font-semibold text-cyan-200">Step 1</div>
            <div className="mt-2 text-base font-semibold text-white">Create and assign</div>
            <div className="mt-2 text-sm text-slate-300">Owner → assignee, due date, checklists, and clear milestones.</div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5 opacity-0 animate-fade-in-up" style={{ animationDelay: '200ms' }}>
            <div className="text-xs font-semibold text-indigo-200">Step 2</div>
            <div className="mt-2 text-base font-semibold text-white">Route approvals</div>
            <div className="mt-2 text-sm text-slate-300">Templates, 360 routing, and audit-ready timeline history.</div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5 opacity-0 animate-fade-in-right" style={{ animationDelay: '400ms' }}>
            <div className="text-xs font-semibold text-amber-200">Step 3</div>
            <div className="mt-2 text-base font-semibold text-white">Automate repeats</div>
            <div className="mt-2 text-sm text-slate-300">
              Weekly/monthly recurrence or reminders + acknowledgment (mutually exclusive by design).
            </div>
          </div>
        </div>
      </section>

      {/* Feature grid */}
      <section ref={featuresRef} className="mx-auto max-w-[1440px] px-3 pb-16 sm:px-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FeatureCard
            tone="indigo"
            title="Approval engine that matches reality"
            desc="360° routing, specific approvers, templates, and clean bucket views."
            animationClass="animate-fade-in-up"
            style={{ animationDelay: '150ms' }}
          />
          <FeatureCard
            tone="cyan"
            title="Recurring tasks, without chaos"
            desc="Daily/weekly/monthly rules with durations, ends, and safe parent/instance handling."
            animationClass="animate-fade-in-up"
            style={{ animationDelay: '300ms' }}
          />
          <FeatureCard
            tone="amber"
            title="Reminders that get acknowledged"
            desc="Due reminders create notifications and a clear &quot;acknowledge&quot; UX in the task detail."
            animationClass="animate-fade-in-up"
            style={{ animationDelay: '450ms' }}
          />
          <FeatureCard
            tone="rose"
            title="Timeline-first accountability"
            desc="Actions are logged. Comments, mentions, and status transitions stay visible."
            animationClass="animate-fade-in-up"
            style={{ animationDelay: '600ms' }}
          />
        </div>

        <div ref={finalCTARef} className="mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl border border-white/10 bg-gradient-to-r from-indigo-500/15 via-cyan-500/10 to-transparent p-6 sm:flex-row sm:items-center opacity-0 animate-fade-in-up" style={{ animationDelay: '750ms' }}>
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

