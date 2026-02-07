import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

/* ================================================================
   SCROLL ENGINE
   Zero React re-renders. Real physical trailing.
   Scroll is the only source of truth.
   ================================================================ */

interface Trail {
  current: number;
  target: number;
  /** Forward scroll friction (higher = faster response) */
  fwd: number;
  /** Backward scroll friction (lower = heavier, more resistant) */
  bwd: number;
}

function makeTrail(forwardFriction: number, backwardMultiplier = 0.5): Trail {
  return { current: 0, target: 0, fwd: forwardFriction, bwd: forwardFriction * backwardMultiplier };
}

function tick(t: Trail, dir: 'up' | 'down'): number {
  const f = dir === 'up' ? t.bwd : t.fwd;
  t.current += (t.target - t.current) * f;
  if (Math.abs(t.target - t.current) < 0.0005) t.current = t.target;
  return t.current;
}

/** Sticky-pin section progress: 0 → 1 over the scroll room of the spacer */
function stickyProgress(spacer: HTMLElement | null): number {
  if (!spacer) return 0;
  const rect = spacer.getBoundingClientRect();
  const range = rect.height - window.innerHeight;
  if (range <= 0) return 0;
  return Math.max(0, Math.min(1, -rect.top / range));
}

/** Overall page scroll 0 → 1 */
function pageScroll(): number {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? Math.max(0, Math.min(1, window.scrollY / max)) : 0;
}

/** Map a sub-range [start, end] of progress to 0 → 1 */
function sub(p: number, start: number, end: number): number {
  if (end <= start) return 0;
  return Math.max(0, Math.min(1, (p - start) / (end - start)));
}

/* ================================================================
   MANIFESTO — THE FIRST EXPERIENCE OF CLOSURE
   ================================================================ */

export default function Manifesto() {
  // ── Spacer refs (one per beat) ──
  const spacers = useRef<(HTMLDivElement | null)[]>(new Array(8).fill(null));
  const sp = (i: number) => (el: HTMLDivElement | null) => {
    spacers.current[i] = el;
  };

  // ── Animated element refs ──
  const el = useRef<Record<string, HTMLElement | null>>({});
  const r = (key: string) => (node: HTMLElement | null) => {
    el.current[key] = node;
  };

  // ── Trailing values: directional friction ──
  const trails = useRef({
    b1: makeTrail(0.07),         // The Weight
    b2: makeTrail(0.06),         // The Cost
    b3: makeTrail(0.09),         // The Refusal (snappier)
    b4: makeTrail(0.06),         // The Truth
    b5: makeTrail(0.04),         // The Mechanism (heaviest — centerpiece)
    b6: makeTrail(0.07),         // System Memory
    b7: makeTrail(0.07),         // Culture
    b8: makeTrail(0.12, 1.0),    // Closure (equal friction — relief has no resistance)
    thread: makeTrail(0.03),     // Visual thread trails behind everything
  });

  // ── Direction tracking with hysteresis ──
  const dir = useRef<'up' | 'down'>('down');
  const prevY = useRef(0);
  const dirLock = useRef(0);

  // ── Scroll to top on mount ──
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // ── The animation loop (requestAnimationFrame, zero setState) ──
  useEffect(() => {
    let raf = 0;

    const loop = () => {
      // ─── Direction ───
      const y = window.scrollY;
      const delta = y - prevY.current;
      const now = Date.now();
      if (now >= dirLock.current && Math.abs(delta) > 2) {
        const d = delta > 0 ? 'down' : 'up';
        if (d !== dir.current) {
          dir.current = d;
          dirLock.current = now + 60;
        }
      }
      prevY.current = y;
      const d = dir.current;

      // ─── Raw section progress ───
      const raw = spacers.current.map((s) => stickyProgress(s));

      // ─── Update trails ───
      const T = trails.current;
      T.b1.target = raw[0]; const p1 = tick(T.b1, d);
      T.b2.target = raw[1]; const p2 = tick(T.b2, d);
      T.b3.target = raw[2]; const p3 = tick(T.b3, d);
      T.b4.target = raw[3]; const p4 = tick(T.b4, d);
      T.b5.target = raw[4]; const p5 = tick(T.b5, d);
      T.b6.target = raw[5]; const p6 = tick(T.b6, d);
      T.b7.target = raw[6]; const p7 = tick(T.b7, d);
      T.b8.target = raw[7]; const p8 = tick(T.b8, d);
      T.thread.target = pageScroll();
      const tp = tick(T.thread, d);

      const e = el.current;

      /* ═══════════════════════════════════════════
         VISUAL THREAD — The continuous line
         Starts broken. Closes only at the end.
         ═══════════════════════════════════════════ */
      if (e.threadFill) {
        e.threadFill.style.transform = `scaleY(${tp})`;
        // Color: slate-600 → cyan-400
        const cr = Math.round(71 + tp * (34 - 71));
        const cg = Math.round(85 + tp * (211 - 85));
        const cb = Math.round(105 + tp * (238 - 105));
        e.threadFill.style.backgroundColor = `rgb(${cr},${cg},${cb})`;
      }
      if (e.threadDot) {
        e.threadDot.style.opacity = tp > 0.01 ? '1' : '0';
      }
      // Gaps close progressively — open loops resolving
      const gapFade = (threshold: number) =>
        String(tp > threshold ? Math.max(0, 1 - (tp - threshold) / 0.1) : 1);
      if (e.gap1) e.gap1.style.opacity = gapFade(0.55);
      if (e.gap2) e.gap2.style.opacity = gapFade(0.75);
      if (e.gap3) e.gap3.style.opacity = gapFade(0.92);

      /* ═══════════════════════════════════════════
         BEAT 1 — THE WEIGHT
         "Founders do not lack tools. They lack closure."
         ═══════════════════════════════════════════ */
      const fade1 = 1 - sub(p1, 0.9, 1.0);

      if (e.b1l1) {
        const v = sub(p1, 0.15, 0.45);
        e.b1l1.style.opacity = String(v * fade1);
        e.b1l1.style.transform = `translate3d(${-4 * (1 - v)}vw, ${(1 - v) * 40}px, 0)`;
      }
      if (e.b1l2) {
        const v = sub(p1, 0.4, 0.7);
        e.b1l2.style.opacity = String(v * fade1);
        e.b1l2.style.transform = `translate3d(${-3 * (1 - v)}vw, ${(1 - v) * 30}px, 0)`;
      }
      // Incomplete circle — never closes (max 270°)
      if (e.b1circle) {
        const v = sub(p1, 0.05, 0.8);
        e.b1circle.style.opacity = String(v * 0.12 * fade1);
        e.b1circle.style.transform = `translate3d(20vw, -5vh, 0) rotate(${v * 270}deg) scale(${1 + v * 0.15})`;
      }
      // Scroll hint
      if (e.scrollHint) {
        e.scrollHint.style.opacity = String(Math.max(0, 1 - raw[0] * 6));
      }

      /* ═══════════════════════════════════════════
         BEAT 2 — THE COST
         Every open loop. Every follow-up. Every reminder.
         ═══════════════════════════════════════════ */
      const fade2 = 1 - sub(p2, 0.88, 1.0);

      ['b2l1', 'b2l2', 'b2l3'].forEach((key, i) => {
        const s = 0.12 + i * 0.22;
        const v = sub(p2, s, s + 0.26);
        if (e[key]) {
          e[key]!.style.opacity = String(v * fade2);
          const xDir = i % 2 === 0 ? 3 : -2;
          e[key]!.style.transform = `translate3d(${xDir * (1 - v)}vw, ${(1 - v) * 25}px, 0)`;
        }
      });

      /* ═══════════════════════════════════════════
         BEAT 3 — THE REFUSAL
         Sharp. No negotiation.
         ═══════════════════════════════════════════ */
      const fade3 = 1 - sub(p3, 0.88, 1.0);

      if (e.b3l1) {
        const v = sub(p3, 0.25, 0.65);
        e.b3l1.style.opacity = String(v * fade3);
        e.b3l1.style.transform = `translate3d(${-8 * (1 - v)}vw, 0, 0)`;
      }
      if (e.b3flash) {
        e.b3flash.style.opacity = String(sub(p3, 0.15, 0.35) * 0.5 * fade3);
      }

      /* ═══════════════════════════════════════════
         BEAT 4 — THE TRUTH
         Split screen. Tension. A line divides.
         ═══════════════════════════════════════════ */
      const fade4 = 1 - sub(p4, 0.88, 1.0);

      if (e.b4left) {
        const v = sub(p4, 0.15, 0.5);
        e.b4left.style.opacity = String(v * fade4);
        e.b4left.style.transform = `translate3d(${-10 * (1 - v)}vw, 0, 0)`;
      }
      if (e.b4right) {
        const v = sub(p4, 0.3, 0.65);
        e.b4right.style.opacity = String(v * fade4);
        e.b4right.style.transform = `translate3d(${10 * (1 - v)}vw, 0, 0)`;
      }
      if (e.b4div) {
        const v = sub(p4, 0.1, 0.75);
        e.b4div.style.transform = `scaleY(${v})`;
        e.b4div.style.opacity = String(v * 0.3 * fade4);
      }

      /* ═══════════════════════════════════════════
         BEAT 5 — BACKWARD ACCOUNTABILITY™
         The mechanism. Forward is easy. Backward is truth.
         ═══════════════════════════════════════════ */
      const fade5 = 1 - sub(p5, 0.92, 1.0);

      // Title
      if (e.b5title) {
        const v = sub(p5, 0.03, 0.18);
        e.b5title.style.opacity = String(v * fade5);
        e.b5title.style.transform = `translate3d(${4 * (1 - v)}vw, ${(1 - v) * 20}px, 0)`;
      }

      // Task path
      if (e.taskPath) {
        e.taskPath.style.opacity = String(Math.min(1, sub(p5, 0.12, 0.85) * 1.5) * fade5);
      }

      // Station labels
      if (e.lblA) e.lblA.style.opacity = String(sub(p5, 0.12, 0.22) * fade5);
      if (e.lblB) e.lblB.style.opacity = String(sub(p5, 0.22, 0.3) * fade5);
      if (e.lblC) e.lblC.style.opacity = String(sub(p5, 0.28, 0.36) * fade5);

      // ─── Task node movement ───
      // Forward: 0.18→0.42 (A → C) — light, easy
      // Pause:   0.42→0.52 (hesitate at C) — deadband, not timeout
      // Return:  0.52→0.82 (C → A) — heavy, inevitable
      const fwd = sub(p5, 0.18, 0.42);
      const bwd = sub(p5, 0.52, 0.82);

      let taskX: number;
      if (p5 < 0.42) {
        taskX = 10 + fwd * 80;       // 10% → 90%
      } else if (p5 < 0.52) {
        taskX = 90;                   // Paused at C
      } else {
        taskX = 90 - bwd * 80;       // 90% → 10%
      }

      if (e.taskNode) {
        e.taskNode.style.left = `${taskX}%`;
        const isPause = p5 >= 0.42 && p5 < 0.52;
        const isReturn = p5 >= 0.52;
        const glow = isPause ? 0.8 : isReturn ? 0.5 : 0.3;
        // Color blend: indigo (forward) → cyan (return)
        const blend = sub(p5, 0.48, 0.55);
        const nR = Math.round(99 + blend * (34 - 99));
        const nG = Math.round(102 + blend * (211 - 102));
        const nB = Math.round(241 + blend * (238 - 241));
        e.taskNode.style.backgroundColor = `rgb(${nR},${nG},${nB})`;
        e.taskNode.style.boxShadow = `0 0 ${glow * 25}px rgba(${nR},${nG},${nB},${glow})`;
        e.taskNode.style.opacity = String(sub(p5, 0.15, 0.2) * fade5);
      }

      // Direction labels
      if (e.fwdLabel) {
        const fIn = sub(p5, 0.22, 0.3);
        const fOut = sub(p5, 0.38, 0.5);
        e.fwdLabel.style.opacity = String(fIn * (1 - fOut) * fade5);
      }
      if (e.bwdLabel) {
        e.bwdLabel.style.opacity = String(sub(p5, 0.55, 0.65) * fade5);
      }

      // Text below
      if (e.b5t1) {
        const v = sub(p5, 0.6, 0.72);
        e.b5t1.style.opacity = String(v * fade5);
        e.b5t1.style.transform = `translate3d(0, ${(1 - v) * 15}px, 0)`;
      }
      if (e.b5t2) {
        const v = sub(p5, 0.66, 0.78);
        e.b5t2.style.opacity = String(v * fade5);
        e.b5t2.style.transform = `translate3d(0, ${(1 - v) * 15}px, 0)`;
      }
      if (e.b5t3) {
        const v = sub(p5, 0.78, 0.9);
        e.b5t3.style.opacity = String(v * fade5);
        e.b5t3.style.transform = `translate3d(0, ${(1 - v) * 12}px, 0)`;
      }

      /* ═══════════════════════════════════════════
         BEAT 6 — SYSTEM MEMORY
         Remembered. Not debated.
         ═══════════════════════════════════════════ */
      const fade6 = 1 - sub(p6, 0.88, 1.0);

      if (e.b6l1) {
        const v = sub(p6, 0.15, 0.5);
        e.b6l1.style.opacity = String(v * fade6);
        e.b6l1.style.transform = `translate3d(${-5 * (1 - v)}vw, ${(1 - v) * 20}px, 0)`;
      }
      if (e.b6l2) {
        const v = sub(p6, 0.35, 0.65);
        e.b6l2.style.opacity = String(v * fade6);
        e.b6l2.style.transform = `translate3d(${-3 * (1 - v)}vw, ${(1 - v) * 15}px, 0)`;
      }

      /* ═══════════════════════════════════════════
         BEAT 7 — CULTURE
         Not what you say. What the system allows.
         ═══════════════════════════════════════════ */
      const fade7 = 1 - sub(p7, 0.88, 1.0);

      if (e.b7l1) {
        const v = sub(p7, 0.15, 0.48);
        e.b7l1.style.opacity = String(v * fade7);
        e.b7l1.style.transform = `translate3d(${2 * (1 - v)}vw, ${(1 - v) * 15}px, 0)`;
      }
      if (e.b7l2) {
        const v = sub(p7, 0.35, 0.65);
        e.b7l2.style.opacity = String(v * fade7);
        e.b7l2.style.transform = `translate3d(${1.5 * (1 - v)}vw, ${(1 - v) * 10}px, 0)`;
      }
      if (e.b7l3) {
        const v = sub(p7, 0.58, 0.8);
        e.b7l3.style.opacity = String(v * fade7);
        e.b7l3.style.transform = `translate3d(0, ${(1 - v) * 8}px, 0)`;
      }

      /* ═══════════════════════════════════════════
         BEAT 8 — CLOSURE
         The only stable moment. Relief, not conversion.
         NO FADE-OUT. This stays.
         ═══════════════════════════════════════════ */
      if (e.b8l1) {
        const v = sub(p8, 0.12, 0.38);
        e.b8l1.style.opacity = String(v);
        e.b8l1.style.transform = `translate3d(0, ${(1 - v) * 25}px, 0)`;
      }
      if (e.b8l2) {
        const v = sub(p8, 0.28, 0.52);
        e.b8l2.style.opacity = String(v);
        e.b8l2.style.transform = `translate3d(0, ${(1 - v) * 18}px, 0)`;
      }
      if (e.b8cta) {
        const v = sub(p8, 0.5, 0.75);
        e.b8cta.style.opacity = String(v);
        e.b8cta.style.transform = `translate3d(0, ${(1 - v) * 12}px, 0) scale(${0.96 + v * 0.04})`;
      }
      if (e.b8tag) {
        e.b8tag.style.opacity = String(sub(p8, 0.65, 0.82));
      }
      if (e.b8meta) {
        e.b8meta.style.opacity = String(sub(p8, 0.82, 0.95));
      }
      // Background warmth — subtle, first time
      if (e.b8bg) {
        e.b8bg.style.opacity = String(sub(p8, 0.25, 0.65) * 0.04);
      }
      // Radial glow
      if (e.b8glow) {
        const gp = sub(p8, 0.35, 0.85);
        e.b8glow.style.opacity = String(gp * 0.2);
        e.b8glow.style.transform = `translate(-50%, -50%) scale(${0.8 + gp * 0.2})`;
      }
      // Complete circle — closure. The loop that Beat 1 denied.
      if (e.b8circle) {
        const cp = sub(p8, 0.25, 0.85);
        e.b8circle.style.opacity = String(cp * 0.15);
        e.b8circle.style.transform = `translate(-50%, -50%) rotate(${cp * 360}deg) scale(${0.85 + cp * 0.15})`;
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  /* ================================================================
     JSX — Structure only. All animation via refs.
     ================================================================ */
  return (
    <div className="relative bg-slate-950">

      {/* ─── VISUAL THREAD (fixed, desktop only) ─── */}
      <div className="fixed left-6 top-0 bottom-0 z-20 pointer-events-none hidden lg:flex items-center lg:left-10 xl:left-14">
        <div className="relative h-[65vh] w-[2px]">
          {/* Background track */}
          <div className="absolute inset-0 rounded-full bg-slate-800/20" />
          {/* Fill */}
          <div
            ref={r('threadFill')}
            className="absolute inset-x-0 top-0 h-full origin-top rounded-full"
            style={{ transform: 'scaleY(0)', backgroundColor: 'rgb(71,85,105)', willChange: 'transform' }}
          >
            {/* Leading dot */}
            <div
              ref={r('threadDot')}
              className="absolute -bottom-1 left-1/2 -translate-x-1/2 h-[6px] w-[6px] rounded-full bg-cyan-400"
              style={{ opacity: 0, boxShadow: '0 0 12px 2px rgba(34,211,238,0.5)', willChange: 'opacity' }}
            />
          </div>
          {/* Gaps — open loops */}
          <div ref={r('gap1')} className="absolute -left-[3px] -right-[3px] h-[8px] bg-slate-950 rounded-sm" style={{ top: '25%' }} />
          <div ref={r('gap2')} className="absolute -left-[3px] -right-[3px] h-[8px] bg-slate-950 rounded-sm" style={{ top: '50%' }} />
          <div ref={r('gap3')} className="absolute -left-[3px] -right-[3px] h-[8px] bg-slate-950 rounded-sm" style={{ top: '75%' }} />
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════
         BEAT 1 — THE WEIGHT
         250vh spacer → 150vh scroll room
         ═══════════════════════════════════════════════════ */}
      <div ref={sp(0)} style={{ height: '250vh' }}>
        <div className="sticky top-0 flex h-screen items-center justify-center overflow-hidden bg-slate-950">
          {/* Incomplete circle — the loop that never closes */}
          <div
            ref={r('b1circle')}
            className="absolute pointer-events-none"
            style={{ opacity: 0, willChange: 'transform, opacity' }}
          >
            <svg width="500" height="500" viewBox="0 0 500 500" fill="none">
              <circle
                cx="250" cy="250" r="220"
                stroke="rgba(148,163,184,0.2)" strokeWidth="1"
                strokeDasharray={`${Math.PI * 440 * 0.75} ${Math.PI * 440 * 0.25}`}
              />
            </svg>
          </div>

          <div className="relative z-10 max-w-4xl px-8 lg:px-16">
            <div ref={r('b1l1')} style={{ opacity: 0, willChange: 'transform, opacity' }}>
              <h1 className="text-[clamp(2rem,5vw,3.75rem)] font-extralight tracking-tight text-white leading-[1.1]">
                You delegated the work.
              </h1>
            </div>
            <div ref={r('b1l2')} className="mt-3" style={{ opacity: 0, willChange: 'transform, opacity' }}>
              <h1 className="text-[clamp(2rem,5vw,3.75rem)] font-extralight tracking-tight text-slate-400 leading-[1.1]">
                You never stopped carrying it.
              </h1>
            </div>
          </div>

          {/* Scroll hint — centered below text */}
          <div
            ref={r('scrollHint')}
            className="absolute left-1/2 -translate-x-1/2 flex flex-col items-center gap-3"
            style={{ bottom: '28vh' }}
          >
            <span className="text-xs font-medium tracking-[0.3em] text-slate-400 uppercase">
              Scroll to begin
            </span>
            <div className="flex h-10 w-6 items-start justify-center rounded-full border border-slate-600/50 p-1.5">
              <div className="h-2 w-1 animate-bounce rounded-full bg-slate-400" style={{ animationDuration: '1.8s' }} />
            </div>
            <svg className="h-5 w-5 text-slate-500 animate-bounce" style={{ animationDuration: '1.8s', animationDelay: '0.15s' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M7 13l5 5 5-5" />
              <path d="M7 7l5 5 5-5" />
            </svg>
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════
         BEAT 2 — THE COST
         200vh spacer → 100vh scroll room
         ═══════════════════════════════════════════════════ */}
      <div ref={sp(1)} style={{ height: '200vh' }}>
        <div className="sticky top-0 flex h-screen items-center overflow-hidden bg-slate-950">
          <div className="relative z-10 w-full max-w-3xl px-8 lg:px-16" style={{ marginLeft: '12%' }}>
            <div ref={r('b2l1')} style={{ opacity: 0, willChange: 'transform, opacity' }}>
              <p className="text-[clamp(1.25rem,3vw,1.875rem)] font-light text-slate-400 leading-relaxed">
                Every task you started still lives in your head.
              </p>
            </div>
            <div ref={r('b2l2')} className="mt-6" style={{ opacity: 0, willChange: 'transform, opacity' }}>
              <p className="text-[clamp(1.25rem,3vw,1.875rem)] font-light text-slate-400 leading-relaxed">
                Every "done" you didn't verify became doubt.
              </p>
            </div>
            <div ref={r('b2l3')} className="mt-6" style={{ opacity: 0, willChange: 'transform, opacity' }}>
              <p className="text-[clamp(1.25rem,3vw,1.875rem)] font-light text-slate-400 leading-relaxed">
                Every system you trusted stopped where you stopped watching.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════
         BEAT 3 — THE REFUSAL
         170vh spacer → 70vh scroll room
         ═══════════════════════════════════════════════════ */}
      <div ref={sp(2)} style={{ height: '170vh' }}>
        <div className="sticky top-0 flex h-screen items-center justify-center overflow-hidden bg-slate-950">
          {/* Dark flash */}
          <div ref={r('b3flash')} className="absolute inset-0 bg-black" style={{ opacity: 0 }} />
          <div
            ref={r('b3l1')}
            className="relative z-10 max-w-4xl px-8 lg:px-16"
            style={{ opacity: 0, willChange: 'transform, opacity' }}
          >
            <p className="text-[clamp(1.5rem,4.5vw,3rem)] font-semibold text-white leading-tight">
              We didn't build another way to start work.<br />
              <span className="text-slate-300">We built the first system that brings it back.</span>
            </p>
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════
         BEAT 4 — THE TRUTH
         200vh spacer → 100vh scroll room
         ═══════════════════════════════════════════════════ */}
      <div ref={sp(3)} style={{ height: '200vh' }}>
        <div className="sticky top-0 flex h-screen items-center overflow-hidden bg-slate-950">
          {/* Center divider — the line of truth */}
          <div
            ref={r('b4div')}
            className="absolute left-1/2 top-[15%] h-[70%] w-px origin-top bg-white/50"
            style={{ opacity: 0, transform: 'scaleY(0)', willChange: 'transform, opacity' }}
          />
          <div className="relative z-10 grid w-full grid-cols-2 gap-4 px-8 lg:gap-16 lg:px-16">
            <div
              ref={r('b4left')}
              className="flex items-center justify-end"
              style={{ opacity: 0, willChange: 'transform, opacity' }}
            >
              <p className="text-right text-[clamp(1.25rem,3.5vw,2.25rem)] font-light text-white leading-tight">
                Starting work<br />is a feature.
              </p>
            </div>
            <div
              ref={r('b4right')}
              className="flex items-center"
              style={{ opacity: 0, willChange: 'transform, opacity' }}
            >
              <p className="text-[clamp(1.25rem,3.5vw,2.25rem)] font-light text-white leading-tight">
                Closing it requires<br />an operating system.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════
         BEAT 5 — BACKWARD ACCOUNTABILITY™
         300vh spacer → 200vh scroll room (the centerpiece)
         ═══════════════════════════════════════════════════ */}
      <div ref={sp(4)} style={{ height: '300vh' }}>
        <div className="sticky top-0 flex h-screen flex-col items-center justify-center overflow-hidden bg-slate-950">
          <div className="relative z-10 w-full max-w-4xl px-8 lg:px-16">

            {/* Title */}
            <div ref={r('b5title')} className="mb-16" style={{ opacity: 0, willChange: 'transform, opacity' }}>
              <h2 className="text-[clamp(1.5rem,4vw,3rem)] font-semibold text-white leading-tight">
                Backward Accountability<span className="text-cyan-400">™</span>
              </h2>
            </div>

            {/* Task flow visualization */}
            <div className="relative h-28 w-full">
              {/* Path */}
              <div
                ref={r('taskPath')}
                className="absolute top-1/2 left-[10%] right-[10%] h-px -translate-y-1/2"
                style={{
                  opacity: 0,
                  background: 'linear-gradient(90deg, rgba(99,102,241,0.2), rgba(99,102,241,0.4), rgba(99,102,241,0.2))',
                }}
              />

              {/* Station A — Initiator */}
              <div className="absolute top-1/2 left-[10%] -translate-x-1/2 -translate-y-1/2">
                <div ref={r('lblA')} className="flex flex-col items-center gap-2" style={{ opacity: 0 }}>
                  <div className="h-3 w-3 rounded-full border border-slate-600 bg-slate-800" />
                  <span className="text-[10px] font-medium tracking-wider text-slate-600 uppercase">Initiator</span>
                </div>
              </div>

              {/* Station B — Assignee */}
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
                <div ref={r('lblB')} className="flex flex-col items-center gap-2" style={{ opacity: 0 }}>
                  <div className="h-3 w-3 rounded-full border border-slate-600 bg-slate-800" />
                  <span className="text-[10px] font-medium tracking-wider text-slate-600 uppercase">Assignee</span>
                </div>
              </div>

              {/* Station C — Approver */}
              <div className="absolute top-1/2 left-[90%] -translate-x-1/2 -translate-y-1/2">
                <div ref={r('lblC')} className="flex flex-col items-center gap-2" style={{ opacity: 0 }}>
                  <div className="h-3 w-3 rounded-full border border-slate-600 bg-slate-800" />
                  <span className="text-[10px] font-medium tracking-wider text-slate-600 uppercase">Completer</span>
                </div>
              </div>

              {/* Moving task node */}
              <div
                ref={r('taskNode')}
                className="absolute top-1/2 h-4 w-4 rounded-full"
                style={{
                  left: '10%',
                  transform: 'translate(-50%, -50%)',
                  opacity: 0,
                  backgroundColor: 'rgb(99, 102, 241)',
                  willChange: 'left, box-shadow, background-color, opacity',
                }}
              />

              {/* Direction labels */}
              <div
                ref={r('fwdLabel')}
                className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap text-xs font-medium text-indigo-400/70"
                style={{ opacity: 0 }}
              >
                Delegation flows forward →
              </div>
              <div
                ref={r('bwdLabel')}
                className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap text-xs font-medium text-cyan-400/70"
                style={{ opacity: 0 }}
              >
                ← Truth returns to the Initiator
              </div>
            </div>

            {/* Text */}
            <div className="mt-16 space-y-3">
              <div ref={r('b5t1')} style={{ opacity: 0, willChange: 'transform, opacity' }}>
                <p className="text-lg font-light text-slate-400">Delegation creates movement.</p>
              </div>
              <div ref={r('b5t2')} style={{ opacity: 0, willChange: 'transform, opacity' }}>
                <p className="text-lg font-light text-slate-400">Return creates truth.</p>
              </div>
              <div ref={r('b5t3')} className="pt-4" style={{ opacity: 0, willChange: 'transform, opacity' }}>
                <p className="text-xl font-medium text-white">
                  Only the Initiator can close reality.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════
         BEAT 6 — SYSTEM MEMORY
         180vh spacer → 80vh scroll room
         ═══════════════════════════════════════════════════ */}
      <div ref={sp(5)} style={{ height: '180vh' }}>
        <div className="sticky top-0 flex h-screen items-center overflow-hidden bg-slate-950">
          <div className="relative z-10 max-w-3xl px-8 lg:px-16" style={{ marginLeft: '8%' }}>
            <div ref={r('b6l1')} style={{ opacity: 0, willChange: 'transform, opacity' }}>
              <p className="text-[clamp(1.5rem,3.5vw,2.5rem)] font-light text-white leading-tight">
                The system remembers what people forget.
              </p>
            </div>
            <div ref={r('b6l2')} className="mt-4" style={{ opacity: 0, willChange: 'transform, opacity' }}>
              <p className="text-[clamp(1.5rem,3.5vw,2.5rem)] font-light text-slate-500 leading-tight">
                Performance becomes evidence. Appraisals become facts.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════
         BEAT 7 — CULTURE
         180vh spacer → 80vh scroll room
         ═══════════════════════════════════════════════════ */}
      <div ref={sp(6)} style={{ height: '180vh' }}>
        <div className="sticky top-0 flex h-screen items-center overflow-hidden bg-slate-950">
          <div className="relative z-10 mx-auto max-w-3xl px-8 lg:px-16">
            <div ref={r('b7l1')} style={{ opacity: 0, willChange: 'transform, opacity' }}>
              <p className="text-[clamp(1.5rem,3.5vw,2.5rem)] font-light text-slate-400 leading-tight">
                Every organization runs on momentum.
              </p>
            </div>
            <div ref={r('b7l2')} className="mt-4" style={{ opacity: 0, willChange: 'transform, opacity' }}>
              <p className="text-[clamp(1.5rem,3.5vw,2.5rem)] font-light text-slate-400 leading-tight">
                No one ever built the operating system for it.
              </p>
            </div>
            <div ref={r('b7l3')} className="mt-10" style={{ opacity: 0, willChange: 'transform, opacity' }}>
              <p className="text-[clamp(1.75rem,4vw,2.75rem)] font-semibold tracking-tight text-white">
                This is <span className="text-cyan-400">Momentum OS</span>.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════
         BEAT 8 — CLOSURE
         250vh spacer → 150vh scroll room
         The ONLY stable moment. First centered text.
         First complete circle. Relief.
         ═══════════════════════════════════════════════════ */}
      <div ref={sp(7)} style={{ height: '250vh' }}>
        <div className="sticky top-0 flex h-screen items-center justify-center overflow-hidden bg-slate-950">
          {/* Background warmth — first time */}
          <div ref={r('b8bg')} className="absolute inset-0 bg-white" style={{ opacity: 0 }} />

          {/* Radial glow */}
          <div
            ref={r('b8glow')}
            className="absolute left-1/2 top-1/2 h-[500px] w-[500px] rounded-full"
            style={{
              opacity: 0,
              transform: 'translate(-50%, -50%) scale(0.8)',
              background: 'radial-gradient(circle, rgba(34,211,238,0.08) 0%, transparent 70%)',
              willChange: 'transform, opacity',
            }}
          />

          {/* Complete circle — the loop that finally closes */}
          <div
            ref={r('b8circle')}
            className="absolute left-1/2 top-1/2 pointer-events-none"
            style={{ opacity: 0, willChange: 'transform, opacity' }}
          >
            <svg width="400" height="400" viewBox="0 0 400 400" fill="none">
              <circle cx="200" cy="200" r="180" stroke="rgba(34,211,238,0.15)" strokeWidth="1" />
            </svg>
          </div>

          {/* Content — centered for the first time */}
          <div className="relative z-10 mx-auto max-w-3xl px-8 text-center lg:px-16">
            <div ref={r('b8l1')} style={{ opacity: 0, willChange: 'transform, opacity' }}>
              <p className="text-[clamp(2rem,5vw,3.75rem)] font-extralight tracking-tight text-white leading-[1.1]">
                Stop carrying. Start closing.
              </p>
            </div>
            <div ref={r('b8l2')} className="mt-5" style={{ opacity: 0, willChange: 'transform, opacity' }}>
              <p className="text-[clamp(1.5rem,4vw,2.75rem)] font-extralight tracking-tight text-slate-200 leading-[1.15]">
                The system runs. Reality returns.
              </p>
            </div>
            <div ref={r('b8cta')} className="mt-14" style={{ opacity: 0, willChange: 'transform, opacity' }}>
              <Link
                to="/signup"
                className="inline-flex items-center rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-8 py-4 text-lg font-semibold text-white shadow-[0_20px_50px_-20px_rgba(34,211,238,0.5)] transition-shadow hover:shadow-[0_20px_60px_-15px_rgba(34,211,238,0.7)]"
              >
                Experience Momentum OS
              </Link>
            </div>
            <div ref={r('b8tag')} className="mt-8" style={{ opacity: 0 }}>
              <p className="text-sm font-light text-slate-500">
                Backward Accountability™ powers the engine. Momentum OS runs the organization.
              </p>
            </div>
            <div ref={r('b8meta')} className="mt-4" style={{ opacity: 0 }}>
              <p className="text-[11px] font-light tracking-wider text-slate-600 uppercase">
                This page was the demo.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
