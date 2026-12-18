import { Link } from 'react-router-dom';
import { useEffect, useRef } from 'react';
import { publicOrganizationSignupPath, publicSignupPath } from '../../lib/publicRegistration';
import AppDownloadButtons from '../../components/website/AppDownloadButtons';

export default function Home() {
  const heroRef = useRef<HTMLDivElement>(null);
  const problemRef = useRef<HTMLDivElement>(null);
  const breakthroughRef = useRef<HTMLDivElement>(null);
  const momentumRef = useRef<HTMLDivElement>(null);
  const execIntelRef = useRef<HTMLDivElement>(null);
  const differentRef = useRef<HTMLDivElement>(null);
  const founderRef = useRef<HTMLDivElement>(null);
  const finalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.remove('opacity-0');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -50px 0px' }
    );

    const refs = [heroRef, problemRef, breakthroughRef, momentumRef, execIntelRef, differentRef, founderRef, finalRef];

    const timeoutId = setTimeout(() => {
      refs.forEach((ref) => {
        if (!ref.current) return;
        if (ref.current.classList.contains('opacity-0')) {
          const rect = ref.current.getBoundingClientRect();
          const isInView = rect.top < window.innerHeight && rect.bottom > 0;
          if (isInView) {
            ref.current.classList.remove('opacity-0');
          } else {
            observer.observe(ref.current);
          }
        }
      });
    }, 50);

    return () => {
      clearTimeout(timeoutId);
      observer.disconnect();
    };
  }, []);

  return (
    <div className="relative">
      {/* ─── 1. HERO — White, floating gradient shapes ──────── */}
      <section className="relative min-h-[92vh] overflow-hidden bg-white">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-32 -right-32 h-[700px] w-[700px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(108,59,255,0.12),transparent_65%)]" />
          <div className="absolute top-1/2 -left-40 h-[550px] w-[550px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(0,198,255,0.1),transparent_65%)]" />
          <div className="absolute bottom-24 right-1/3 h-[450px] w-[450px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(108,59,255,0.06),transparent_65%)]" />
        </div>

        <div className="relative mx-auto max-w-5xl px-6 pt-32 pb-36 sm:px-8 lg:pt-44">
          <div ref={heroRef} className="max-w-3xl opacity-0 animate-fade-in-up">
            <div
              className="inline-flex items-center rounded-full px-4 py-1.5 text-xs font-semibold tracking-wide"
              style={{
                background: 'linear-gradient(90deg, rgba(108,59,255,0.12) 0%, rgba(0,198,255,0.08) 100%)',
                color: '#6C3BFF',
              }}
            >
              Execution Operating System
            </div>
            <h1 className="mt-8 text-[clamp(3rem,7vw,4.5rem)] font-bold leading-[1.05] tracking-tight text-slate-900">
              <span className="block">Work does not fail.</span>
              <span className="mt-1 block gradient-text">Follow-ups do.</span>
            </h1>
            <p className="mt-8 max-w-2xl text-[18px] leading-relaxed" style={{ color: '#4A5568' }}>
              ApprovaX is not another task tool. It ensures execution integrity: every task returns to its initiator
              before closure, with full auditability and closed loops.
            </p>
            <p className="mt-4 text-base" style={{ color: '#4A5568' }}>
              Built for ops, CFOs, and COOs who need to see work actually complete — not just move forward.
            </p>
            <div className="mt-12 flex flex-col gap-4 sm:flex-row sm:items-center">
              <Link
                to={publicSignupPath()}
                className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-[#6C3BFF] to-[#00C6FF] px-8 py-4 text-base font-semibold text-white shadow-[0_8px_32px_-8px_rgba(108,59,255,0.5)] transition hover:opacity-95 hover:shadow-[0_12px_40px_-8px_rgba(108,59,255,0.6)]"
              >
                Experience Closure
              </Link>
              <Link
                to="/manifesto"
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-8 py-4 text-base font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Read the Manifesto
              </Link>
            </div>
            <div className="mt-10 max-w-xl">
              <p className="text-sm font-semibold text-slate-800">Download the ApprovaX app</p>
              <p className="mt-1 text-sm" style={{ color: '#4A5568' }}>
                Get the latest stable Android and iOS builds.
              </p>
              <div className="mt-4">
                <AppDownloadButtons />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── 2. THE PROBLEM — Black with purple vignette ─────── */}
      <section
        className="relative overflow-hidden py-28 sm:py-36"
        style={{
          background: '#0a0a0f',
          boxShadow: 'inset 0 -80px 120px -60px rgba(108,59,255,0.08)',
        }}
      >
        <div
          className="pointer-events-none absolute -top-32 -left-32 h-[500px] w-[500px] rounded-full opacity-40"
          style={{
            background: 'radial-gradient(circle, rgba(108,59,255,0.2) 0%, transparent 70%)',
          }}
        />
        <div className="relative mx-auto max-w-4xl px-6 sm:px-8">
          <div ref={problemRef} className="space-y-16 opacity-0 animate-fade-in-up">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#a78bfa]">
                The problem
              </p>
              <h2 className="mt-5 text-[clamp(2.25rem,5vw,3rem)] font-bold leading-tight tracking-tight text-white">
                You assign the task. It moves forward. Someone marks it done.
              </h2>
              <p className="mt-8 text-xl text-slate-400">Pause.</p>
              <p className="mt-2 text-xl font-medium text-slate-200">But nothing really closes.</p>
            </div>
            <div className="pt-4">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#a78bfa]">
                Reality check
              </p>
              <p className="mt-5 text-xl text-slate-200">
                Tools like Jira and Monday move work forward. They don&apos;t bring it back.
              </p>
              <div className="mt-6 space-y-2 text-lg text-slate-400">
                <p>Every open loop lives in your head.</p>
                <p>Every follow-up costs attention.</p>
                <p>Every &quot;done&quot; you didn&apos;t verify became doubt.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── 3. BACKWARD ACCOUNTABILITY — White, flowing ────── */}
      <section className="relative overflow-hidden bg-white py-28 sm:py-36">
        <div className="mx-auto max-w-5xl px-6 sm:px-8">
          <div ref={breakthroughRef} className="space-y-16 opacity-0 animate-fade-in-up">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: '#6C3BFF' }}>
                The principle
              </p>
              <h2 className="mt-5 gradient-text text-[clamp(2.25rem,5vw,3rem)] font-bold leading-tight tracking-tight">
                Backward Accountability™
              </h2>
              <p className="mt-8 max-w-2xl text-[18px] leading-relaxed" style={{ color: '#4A5568' }}>
                Work moves freely across people and departments. But once completed, it must return — step by step —
                to where it began. Only the Initiator can close the loop.
              </p>
              <p className="mt-8 text-xl font-semibold text-slate-900">
                Delegation creates movement. Return creates truth.
              </p>
            </div>

            {/* Workflow comparison — floating, minimal boxes */}
            <div className="grid gap-10 pt-4 lg:grid-cols-2">
              <div className="rounded-2xl p-8 shadow-[0_4px_24px_-4px_rgba(0,0,0,0.06)]">
                <p className="text-sm font-semibold" style={{ color: '#4A5568' }}>Traditional workflow</p>
                <div className="mt-6 flex flex-wrap items-center gap-2 py-2">
                  <span className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium text-slate-700">Task</span>
                  <span className="text-slate-400">→</span>
                  <span className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium text-slate-700">Forward</span>
                  <span className="text-slate-400">→</span>
                  <span className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium text-slate-700">Forward</span>
                  <span className="text-slate-400">→</span>
                  <span className="rounded-lg bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800">Lost ownership</span>
                </div>
              </div>
              <div
                className="rounded-2xl p-8 shadow-[0_4px_24px_-4px_rgba(108,59,255,0.15)]"
                style={{ background: 'linear-gradient(135deg, rgba(108,59,255,0.06) 0%, rgba(0,198,255,0.04) 100%)' }}
              >
                <p className="text-sm font-semibold" style={{ color: '#6C3BFF' }}>ApprovaX workflow</p>
                <div className="mt-6 flex flex-wrap items-center gap-2 py-2">
                  <span className="rounded-lg bg-[#6C3BFF]/10 px-3 py-2 text-sm font-medium text-[#6C3BFF]">Initiator</span>
                  <span className="text-[#6C3BFF]/60">→</span>
                  <span className="rounded-lg bg-[#6C3BFF]/10 px-3 py-2 text-sm font-medium text-[#6C3BFF]">Execution</span>
                  <span className="text-[#6C3BFF]/60">→</span>
                  <span className="rounded-lg bg-[#6C3BFF]/10 px-3 py-2 text-sm font-medium text-[#6C3BFF]">Return</span>
                  <span className="text-[#6C3BFF]/60">→</span>
                  <span className="rounded-lg bg-gradient-to-r from-[#6C3BFF] to-[#00C6FF] px-3 py-2 text-sm font-medium text-white">Closure</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── 4. MOMENTUM OS — White + radial gradient glow ──── */}
      <section className="relative overflow-hidden bg-white py-28 sm:py-36">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: 'radial-gradient(ellipse 80% 60% at 50% 50%, rgba(108,59,255,0.08) 0%, transparent 70%)',
          }}
        />
        <div className="relative mx-auto max-w-5xl px-6 sm:px-8">
          <div ref={momentumRef} className="space-y-12 opacity-0 animate-fade-in-up">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: '#6C3BFF' }}>
                Behavioral intelligence
              </p>
              <h2 className="mt-5 gradient-text text-[clamp(2.25rem,5vw,3rem)] font-bold leading-tight tracking-tight">
                Momentum OS
              </h2>
              <p className="mt-8 max-w-2xl text-[18px] leading-relaxed" style={{ color: '#4A5568' }}>
                On top of task flow, ApprovaX observes how work actually behaves: decision velocity, response patterns,
                workflow congestion, and execution momentum.
              </p>
              <div className="mt-8 space-y-3 text-[18px]" style={{ color: '#4A5568' }}>
                <p>• Who responds quickly. Who blocks flow.</p>
                <p>• Where tasks pile up. Why approvals delay.</p>
                <p>• Whether the organization is building momentum or losing it.</p>
              </div>
            </div>

            <div className="mt-14 flex flex-wrap gap-5">
              <div className="rounded-2xl border border-slate-100 bg-white/80 px-8 py-6 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.06)] backdrop-blur-sm">
                <p className="text-xs font-semibold uppercase" style={{ color: '#6C3BFF' }}>Decision velocity</p>
                <p className="mt-2 text-base" style={{ color: '#4A5568' }}>Approval turnaround</p>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-white/80 px-8 py-6 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.06)] backdrop-blur-sm">
                <p className="text-xs font-semibold uppercase" style={{ color: '#6C3BFF' }}>Workflow congestion</p>
                <p className="mt-2 text-base" style={{ color: '#4A5568' }}>Where work stacks</p>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-white/80 px-8 py-6 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.06)] backdrop-blur-sm">
                <p className="text-xs font-semibold uppercase" style={{ color: '#6C3BFF' }}>Momentum patterns</p>
                <p className="mt-2 text-base" style={{ color: '#4A5568' }}>Building or losing</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── 5. EXECUTION INTELLIGENCE — Black + cyan glow ───── */}
      <section
        className="relative overflow-hidden py-28 sm:py-36"
        style={{ background: '#0c0f1a' }}
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: 'radial-gradient(ellipse 80% 60% at 80% 20%, rgba(0,198,255,0.12) 0%, transparent 55%), radial-gradient(ellipse 60% 50% at 20% 80%, rgba(108,59,255,0.08) 0%, transparent 55%)',
          }}
        />
        <div className="relative mx-auto max-w-5xl px-6 sm:px-8">
          <div ref={execIntelRef} className="space-y-8 opacity-0 animate-fade-in-up">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#67e8f9]">
                Control Tower
              </p>
              <h2 className="mt-5 text-[clamp(2.25rem,5vw,3rem)] font-bold leading-tight tracking-tight text-white">
                Execution Intelligence <span className="gradient-text">Dashboard</span>
              </h2>
              <p className="mt-8 max-w-2xl text-[18px] leading-relaxed text-slate-400">
                One view: approval turnaround, bottlenecks, backlog trends, congestion heat maps.
                No chasing status. No guessing. Just open the system.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <p className="text-[18px] text-slate-300">• OMI — Organizational Momentum Index</p>
              <p className="text-[18px] text-slate-300">• Approval velocity & depth distribution</p>
              <p className="text-[18px] text-slate-300">• Aging matrix by department</p>
              <p className="text-[18px] text-slate-300">• Bottleneck nodes with risk indicators</p>
            </div>
            <p className="text-xl font-medium text-slate-200">
              Appraisals become data. Conversations become calm.
            </p>
          </div>
        </div>
      </section>

      {/* ─── 6. WHY APPROVAX IS DIFFERENT — Black + contrast ─── */}
      <section
        className="relative overflow-hidden py-28 sm:py-36"
        style={{
          background: 'linear-gradient(180deg, #0a0a0f 0%, #0f1220 50%, #0a0a0f 100%)',
        }}
      >
        <div
          className="pointer-events-none absolute bottom-0 left-1/2 h-64 w-[600px] -translate-x-1/2 rounded-full opacity-30"
          style={{
            background: 'radial-gradient(ellipse, rgba(108,59,255,0.15) 0%, transparent 70%)',
          }}
        />
        <div className="relative mx-auto max-w-5xl px-6 sm:px-8">
          <div ref={differentRef} className="space-y-12 opacity-0 animate-fade-in-up">
            <h2 className="gradient-text text-[clamp(2.25rem,5vw,3rem)] font-bold leading-tight tracking-tight">
              Why this is different
            </h2>
            <div className="grid gap-8 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-700/50 bg-slate-900/50 p-10 backdrop-blur-sm">
                <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
                  Task tools (Jira, ClickUp, Monday)
                </p>
                <ul className="mt-6 space-y-3 text-[18px] text-slate-400">
                  <li>• Move work forward across statuses</li>
                  <li>• Anyone can mark &quot;done&quot;</li>
                  <li>• Visibility into assignments</li>
                  <li>• No built-in return path</li>
                </ul>
              </div>
              <div
                className="rounded-2xl border border-[#6C3BFF]/30 p-10 backdrop-blur-sm"
                style={{
                  background: 'linear-gradient(135deg, rgba(108,59,255,0.12) 0%, rgba(0,198,255,0.08) 100%)',
                  boxShadow: '0 0 60px -20px rgba(108,59,255,0.25)',
                }}
              >
                <p className="text-xs font-semibold uppercase tracking-widest text-[#a78bfa]">
                  ApprovaX
                </p>
                <ul className="mt-6 space-y-3 text-[18px] text-slate-200">
                  <li>• Work must return to the initiator</li>
                  <li>• Only the Initiator can close</li>
                  <li>• Execution intelligence + closed loops</li>
                  <li>• Audit trail by design</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── 7. FOUNDER NOTE — White ───────────────────────── */}
      <section className="relative bg-white py-28 sm:py-36">
        <div className="mx-auto max-w-3xl px-6 sm:px-8">
          <div ref={founderRef} className="opacity-0 animate-fade-in-up">
            <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: '#6C3BFF' }}>
              A note from the founder
            </p>
            <blockquote
              className="mt-8 border-l-4 pl-10"
              style={{ borderColor: '#6C3BFF' }}
            >
              <p className="text-xl leading-relaxed" style={{ color: '#4A5568' }}>
                ApprovaX began with a simple observation.
              </p>
              <p className="mt-6 text-xl leading-relaxed" style={{ color: '#4A5568' }}>
                Every organization works hard. Yet as work moves across people and teams, clarity quietly fades. Tasks progress, updates appear, but the people responsible are often left carrying uncertainty about where things truly stand.
              </p>
              <p className="mt-6 text-xl leading-relaxed" style={{ color: '#4A5568' }}>
                ApprovaX was crafted with a simple intention: to restore clarity to the flow of work — not only by closing execution loops, but by observing how work actually behaves inside the organization.
              </p>
              <p className="mt-6 text-xl leading-relaxed" style={{ color: '#4A5568' }}>
                So leaders can see reality clearly, and teams can move forward with confidence.
              </p>
              <p className="mt-8 text-[18px] font-medium text-slate-800">
                It became the system we wished we had.
              </p>
            </blockquote>
          </div>
        </div>
      </section>

      {/* ─── CTA — Dark gradient + glowing button ───────────── */}
      <section
        className="relative overflow-hidden py-28 sm:py-36"
        style={{
          background: 'linear-gradient(180deg, #0f172a 0%, #1e293b 50%, #0f172a 100%)',
        }}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            background: 'radial-gradient(ellipse 60% 50% at 50% 100%, rgba(108,59,255,0.25) 0%, transparent 70%)',
          }}
        />
        <div className="relative mx-auto max-w-3xl px-6 text-center sm:px-8">
          <div ref={finalRef} className="opacity-0 animate-fade-in-up">
            <h2 className="text-[clamp(2rem,5vw,3rem)] font-bold leading-tight tracking-tight text-white">
              Build a Self-Running Organization
            </h2>
            <div className="mt-12 flex flex-col items-center justify-center gap-5 sm:flex-row">
              <Link
                to={publicOrganizationSignupPath()}
                className="inline-flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#6C3BFF] to-[#00C6FF] px-10 py-4 text-base font-semibold text-white shadow-[0_0_40px_-8px_rgba(108,59,255,0.6)] transition hover:opacity-95 hover:shadow-[0_0_50px_-6px_rgba(108,59,255,0.7)] sm:w-auto"
              >
                Start the Closure Loop
              </Link>
              <Link
                to="/features"
                className="inline-flex w-full items-center justify-center rounded-xl border border-white/20 bg-white/5 px-10 py-4 text-base font-semibold text-white/90 backdrop-blur-sm transition hover:bg-white/10 sm:w-auto"
              >
                See the system mechanics
              </Link>
            </div>
            <div className="mx-auto mt-10 max-w-xl text-left">
              <p className="text-center text-sm font-semibold text-white">Download the latest stable app</p>
              <div className="mt-4">
                <AppDownloadButtons />
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
