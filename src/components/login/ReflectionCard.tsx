import type { LoginReflection } from '../../types/loginReflection';

type ReflectionCardProps = {
  reflection: LoginReflection;
};

const ReflectionCard = ({ reflection }: ReflectionCardProps) => {
  return (
    <div className="relative max-w-lg overflow-hidden rounded-2xl border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.35)]">
      {/* Opaque glass backing — keeps quote text fully legible */}
      <div className="absolute inset-0 bg-slate-900/88 backdrop-blur-xl" aria-hidden="true" />
      <div
        className="absolute inset-0 bg-gradient-to-br from-slate-800/50 via-slate-900/20 to-slate-950/70"
        aria-hidden="true"
      />

      <div className="relative px-7 py-6">
        <div className="flex items-start gap-1">
          <span
            className="font-playfair text-[3.25rem] leading-[0.85] bg-gradient-to-b from-violet-400 to-indigo-400 bg-clip-text text-transparent select-none"
            aria-hidden="true"
          >
            &ldquo;
          </span>
          <p className="pt-3 font-sans text-[10px] font-semibold uppercase tracking-[0.22em] text-indigo-300">
            Today&apos;s Reflection
          </p>
        </div>

        <p className="mt-5 font-playfair text-[1.3rem] font-normal leading-[1.7] text-white md:text-[1.45rem]">
          {reflection.message}
        </p>

        <div className="mt-6 h-[3px] w-11 rounded-full bg-indigo-400" />
      </div>
    </div>
  );
};

export default ReflectionCard;
