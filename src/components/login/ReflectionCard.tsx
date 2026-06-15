import type { LoginReflection } from '../../types/loginReflection';

type ReflectionCardProps = {
  reflection: LoginReflection;
};

const ReflectionCard = ({ reflection }: ReflectionCardProps) => {
  return (
    <div className="max-w-lg rounded-2xl border border-white/10 bg-slate-900/45 px-7 py-6 shadow-2xl backdrop-blur-lg">
      <div className="flex items-start gap-1">
        <span
          className="font-playfair text-[3.25rem] leading-[0.85] text-sky-400 select-none"
          aria-hidden="true"
        >
          &ldquo;
        </span>
        <p className="pt-3 font-sans text-[10px] font-semibold uppercase tracking-[0.22em] text-sky-300/95">
          Today&apos;s Reflection
        </p>
      </div>

      <p className="mt-5 font-playfair text-[1.3rem] font-normal leading-[1.7] text-white md:text-[1.45rem]">
        {reflection.message}
      </p>

      <div className="mt-6 h-[3px] w-11 rounded-full bg-sky-400" />
    </div>
  );
};

export default ReflectionCard;
