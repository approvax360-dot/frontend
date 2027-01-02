import type { ReactNode } from 'react';

const iconClass = 'h-4 w-4';

function Svg({ children, viewBox = '0 0 24 24' }: { children: ReactNode; viewBox?: string }) {
  return (
    <svg
      className={iconClass}
      fill="none"
      viewBox={viewBox}
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}

const ICONS: Record<string, () => JSX.Element> = {
  pin: () => (
    <Svg>
      <path d="M12 17v5M9 3h6l1 7h4l-7 8v-6H8l1-9z" />
    </Svg>
  ),
  chart: () => (
    <Svg>
      <path d="M3 3v18h18M7 16l4-8 4 5 5-9" />
    </Svg>
  ),
  tasks: () => (
    <Svg>
      <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
    </Svg>
  ),
  check: () => (
    <Svg>
      <path d="M20 6L9 17l-5-5" />
    </Svg>
  ),
  bell: () => (
    <Svg>
      <path d="M15 17h5l-1.4-1.4A2 2 0 0118 14.2V11a6 6 0 10-12 0v3.2c0 .5-.2 1-.6 1.4L4 17h5m6 0v1a3 3 0 11-6 0v-1" />
    </Svg>
  ),
  refresh: () => (
    <Svg>
      <path d="M4 4v5h5M20 20v-5h-5M20 8a8 8 0 00-14.9-3M4 16a8 8 0 0014.9 3" />
    </Svg>
  ),
  location: () => (
    <Svg>
      <path d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </Svg>
  ),
  clock: () => (
    <Svg>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </Svg>
  ),
  document: () => (
    <Svg>
      <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
      <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" />
    </Svg>
  ),
  mail: () => (
    <Svg>
      <path d="M4 4h16v16H4z" />
      <path d="M22 6l-10 7L2 6" />
    </Svg>
  ),
  edit: () => (
    <Svg>
      <path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4 12.5-12.5z" />
    </Svg>
  ),
  notes: () => (
    <Svg>
      <path d="M7 3h8l4 4v14H7a2 2 0 01-2-2V5a2 2 0 012-2z" />
      <path d="M15 3v5h5M9 12h6M9 16h4" />
    </Svg>
  ),
  upload: () => (
    <Svg>
      <path d="M12 3v12M7 8l5-5 5 5M5 21h14" />
    </Svg>
  ),
  undo: () => (
    <Svg>
      <path d="M3 10h10a5 5 0 015 5v2M3 10l4-4M3 10l4 4" />
    </Svg>
  ),
  'check-circle': () => (
    <Svg>
      <circle cx="12" cy="12" r="9" />
      <path d="M9 12l2 2 4-4" />
    </Svg>
  ),
  megaphone: () => (
    <Svg>
      <path d="M3 11v2a4 4 0 004 4h1l6 4V3L8 7H7a4 4 0 00-4 4z" />
      <path d="M16 8a5 5 0 010 8" />
    </Svg>
  ),
  inbox: () => (
    <Svg>
      <path d="M22 12h-6l-2 3H10l-2-3H4a2 2 0 01-2-2V6a2 2 0 012-2h16a2 2 0 012 2v4a2 2 0 01-2 2z" />
    </Svg>
  ),
  plus: () => (
    <Svg>
      <path d="M12 5v14M5 12h14" />
    </Svg>
  ),
  finance: () => (
    <Svg>
      <path d="M12 2v20M17 5H9.5a3.5 3.5 0 000 7H14a3.5 3.5 0 010 7H6" />
    </Svg>
  ),
  executive: () => (
    <Svg>
      <path d="M3 3v18h18M7 14l3-3 4 4 5-6" />
    </Svg>
  ),
  settings: () => (
    <Svg>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4" />
    </Svg>
  ),
  users: () => (
    <Svg>
      <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
    </Svg>
  ),
  template: () => (
    <Svg>
      <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
      <path d="M14 2v6h6M8 13h8M8 17h5" />
    </Svg>
  ),
  star: () => (
    <Svg>
      <path d="M12 2l3.1 6.3 7 .9-5 4.9 1.2 7.1L12 17.8 5.7 21.2 7 13.1 2 9.2l7-.9L12 2z" />
    </Svg>
  ),
  folder: () => (
    <Svg>
      <path d="M3 7a2 2 0 012-2h5l2 2h9a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />
    </Svg>
  ),
  control: () => (
    <Svg>
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" />
      <circle cx="12" cy="12" r="4" />
    </Svg>
  ),
  snag: () => (
    <Svg>
      <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2" />
      <path d="M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
      <path d="M9 12l2 2 4-4" />
    </Svg>
  ),
  default: () => (
    <Svg>
      <circle cx="12" cy="12" r="2" />
    </Svg>
  ),
};

export function NavIcon({ name }: { name?: string }) {
  if (!name) return null;
  const Icon = ICONS[name] ?? ICONS.default;
  return <Icon />;
}

export default NavIcon;
