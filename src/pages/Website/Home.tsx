import { Link } from 'react-router-dom';
import { useEffect, useRef } from 'react';

export default function Home() {
  const heroRef = useRef<HTMLDivElement>(null);
  const painRef = useRef<HTMLDivElement>(null);
  const realityRef = useRef<HTMLDivElement>(null);
  const breakthroughRef = useRef<HTMLDivElement>(null);
  const feelsRef = useRef<HTMLDivElement>(null);
  const performanceRef = useRef<HTMLDivElement>(null);
  const cultureRef = useRef<HTMLDivElement>(null);
  const reliefRef = useRef<HTMLDivElement>(null);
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

    const refs = [
      heroRef,
      painRef,
      realityRef,
      breakthroughRef,
      feelsRef,
      performanceRef,
      cultureRef,
      reliefRef,
      finalRef,
    ];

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
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.12),transparent_55%)]" />
        <div className="mx-auto max-w-[1440px] px-3 py-16 sm:px-4 md:py-24">
          <div ref={heroRef} className="max-w-3xl opacity-0 animate-fade-in-up">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200">
              Backward Accountability System(TM)
            </div>
            <h1 className="mt-5 text-4xl font-semibold tracking-tight text-white sm:text-5xl">
              <span className="block">Work does not fail.</span>
              <span className="block text-slate-200">Follow-ups do.</span>
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-300">
              ApprovaX is a Backward Accountability System(TM) that brings every task back to its
              owner - automatically.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                to="/signup"
                className="inline-flex items-center justify-center rounded-lg bg-gradient-to-r from-indigo-500 to-cyan-500 px-5 py-3 text-sm font-semibold text-white shadow-[0_16px_40px_-18px_rgba(59,130,246,0.9)] hover:opacity-95"
              >
                Experience Closure
              </Link>
              <Link
                to="/manifesto"
                className="inline-flex items-center justify-center rounded-lg border border-white/10 bg-white/5 px-5 py-3 text-sm font-semibold text-slate-100 hover:bg-white/10"
              >
                Read the Manifesto
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-3 py-10 sm:px-4">
        <div ref={painRef} className="rounded-3xl border border-white/10 bg-white/5 p-6 opacity-0 animate-fade-in-up">
          <p className="text-sm font-semibold uppercase tracking-wide text-slate-400">The pain</p>
          <h2 className="mt-2 text-2xl font-semibold text-white">
            You assign the task. It moves forward. Someone marks it done.
          </h2>
          <p className="mt-3 text-lg text-slate-300">Pause.</p>
          <p className="mt-2 text-lg text-slate-200">But nothing really closes.</p>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-3 py-8 sm:px-4">
        <div ref={realityRef} className="grid gap-4 rounded-3xl border border-white/10 bg-slate-950/40 p-6 opacity-0 animate-fade-in-up">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Reality check</div>
          <p className="text-lg text-white">Founders do not lack tools. They lack closure.</p>
          <div className="grid gap-2 text-sm text-slate-300">
            <p>Every open loop lives in your head.</p>
            <p>Every follow-up costs attention.</p>
            <p>Every reminder weakens culture.</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-3 py-12 sm:px-4">
        <div ref={breakthroughRef} className="rounded-3xl border border-white/10 bg-gradient-to-r from-indigo-500/15 via-cyan-500/10 to-transparent p-6 opacity-0 animate-fade-in-up">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">The breakthrough</p>
          <h2 className="mt-2 text-3xl font-semibold text-white">Backward Accountability(TM)</h2>
          <p className="mt-3 text-sm text-slate-300">
            In ApprovaX, work can move freely across people and departments. But once completed, it
            must return - step by step - to where it began.
          </p>
          <p className="mt-4 text-base font-semibold text-white">Only the Initiator can close reality.</p>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-3 py-8 sm:px-4">
        <div ref={feelsRef} className="grid gap-4 rounded-3xl border border-white/10 bg-white/5 p-6 opacity-0 animate-fade-in-up">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">How it feels</p>
          <div className="grid gap-2 text-lg text-white">
            <p>No chasing.</p>
            <p>No guessing.</p>
            <p>No emotional appraisals.</p>
          </div>
          <p className="text-sm text-slate-300">Just a system that remembers.</p>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-3 py-12 sm:px-4">
        <div ref={performanceRef} className="rounded-3xl border border-white/10 bg-slate-950/40 p-6 opacity-0 animate-fade-in-up">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Performance layer</p>
          <h2 className="mt-2 text-2xl font-semibold text-white">Performance, without opinions</h2>
          <p className="mt-3 text-sm text-slate-300">
            ApprovaX captures execution as it happens. Who delays. Who completes. Who blocks flow.
          </p>
          <p className="mt-3 text-sm text-slate-200">
            Appraisals become data. Conversations become calm.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-3 py-8 sm:px-4">
        <div ref={cultureRef} className="rounded-3xl border border-white/10 bg-white/5 p-6 opacity-0 animate-fade-in-up">
          <h2 className="text-2xl font-semibold text-white">Culture is not motivation. Culture is structure.</h2>
          <p className="mt-3 text-sm text-slate-300">
            ApprovaX does not push people. It pulls accountability back.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-3 py-12 sm:px-4">
        <div ref={reliefRef} className="rounded-3xl border border-white/10 bg-gradient-to-r from-slate-900/60 via-slate-950/70 to-slate-900/60 p-6 opacity-0 animate-fade-in-up">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Founder relief</p>
          <p className="mt-3 text-lg text-white">You do not need to ask.</p>
          <p className="text-lg text-slate-200">You just need to open the system.</p>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-3 pb-16 sm:px-4">
        <div ref={finalRef} className="flex flex-col gap-6 rounded-3xl border border-white/10 bg-white/5 p-8 text-center opacity-0 animate-fade-in-up">
          <h2 className="text-3xl font-semibold text-white">Build a Self-Running Organization</h2>
          <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              to="/signup/organization"
              className="inline-flex items-center justify-center rounded-lg bg-white px-5 py-3 text-sm font-semibold text-slate-900 hover:bg-slate-100"
            >
              Start the Closure Loop
            </Link>
            <Link
              to="/features"
              className="inline-flex items-center justify-center rounded-lg border border-white/10 bg-white/5 px-5 py-3 text-sm font-semibold text-slate-200 hover:bg-white/10"
            >
              See the system mechanics
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

