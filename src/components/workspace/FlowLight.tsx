/**
 * Faint, slow-moving light sweep mounted behind the workspace bar.
 * Reinforces the "work is flowing" identity without competing with content —
 * near-invisible opacity, no pointer events, and respects prefers-reduced-motion
 * via Tailwind's motion-safe: variant (static gradient when motion is reduced).
 */
export default function FlowLight() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <div className="absolute inset-y-0 left-[-30%] w-[40%] bg-gradient-to-r from-transparent via-accent/[0.05] to-transparent motion-safe:animate-flow-light" />
    </div>
  );
}
