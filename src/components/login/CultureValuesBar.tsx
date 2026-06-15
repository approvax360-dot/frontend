const VALUES = [
  {
    label: 'Ownership',
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
      />
    ),
  },
  {
    label: 'Visibility',
    icon: (
      <>
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
        />
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
        />
      </>
    ),
  },
  {
    label: 'Accountability',
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
      />
    ),
  },
];

const CultureValuesBar = () => {
  return (
    <div className="relative z-10 flex border-t border-white/[0.08] bg-slate-900/80 backdrop-blur-md">
      {VALUES.map((item, index) => (
        <div
          key={item.label}
          className={`flex flex-1 flex-col items-center justify-center gap-1.5 px-3 py-3 sm:flex-row sm:gap-2 sm:py-3.5 ${
            index > 0 ? 'border-l border-white/[0.08]' : ''
          }`}
        >
          <svg
            className="h-3.5 w-3.5 flex-shrink-0 text-cyan-400/80"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            {item.icon}
          </svg>
          <span className="font-sans text-[11px] font-normal tracking-wide text-white/80">
            {item.label}
          </span>
        </div>
      ))}
    </div>
  );
};

export default CultureValuesBar;
