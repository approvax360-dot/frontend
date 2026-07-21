import type { LoginReflection } from '../types/loginReflection';

type LoginReflectionQuote = Omit<LoginReflection, 'imageUrl'>;

/** Calm office imagery — empty rooms, natural light, soft landscapes. No people close-ups or busy desks. */
export const CALM_LOGIN_IMAGES = [
  'photo-1497366811353-6870744d04b2', // empty sunlit meeting room, wood table
  'photo-1462826303086-329426d1aef5', // quiet boardroom, mountain-view windows
  'photo-1497366754035-f200968a6e72', // calm glass corridor with lounge corner
  'photo-1497366216548-37526070297c', // clean modern office interior
  'photo-1524758631624-e2822e304c36', // soft pastel lounge, morning light
  'photo-1431540015161-0bf868a2d407', // empty conference room, warm daylight
  'photo-1604328698692-f76ea9498e76', // plant-filled bright office lounge
  'photo-1519974719765-e6559eac2575', // minimal white desk by a window
  'photo-1464029902023-f42eba355bde', // office lounge overlooking the city
  'photo-1471039497385-b6d6ba609f9c', // soft dusk skyline, office landscape
  'photo-1554469384-e58fac16e23a', // glass facades against a calm sky
] as const;

const unsplash = (photoId: string, cacheKey?: string) => {
  const params = new URLSearchParams({
    auto: 'format',
    fit: 'crop',
    w: '1600',
    h: '1100',
    q: '80',
  });
  if (cacheKey) {
    params.set('ixid', cacheKey);
  }
  return `https://images.unsplash.com/${photoId}?${params.toString()}`;
};

export const DEFAULT_LOGIN_HERO_IMAGE = unsplash(CALM_LOGIN_IMAGES[0]);

/** Reflective wisdom — rotates daily (Asia/Kolkata midnight). */
export const LOGIN_REFLECTIONS: LoginReflectionQuote[] = [
  {
    id: 'attention',
    message: 'The quality of your decisions is shaped by the quality of your attention.',
  },
  {
    id: 'calm',
    message: 'Calm minds make better decisions.',
  },
  {
    id: 'habits',
    message: 'The habits you repeat become the culture you create.',
  },
  {
    id: 'learning',
    message: 'Learning is not preparation for work. Learning is part of the work.',
  },
  {
    id: 'standards',
    message: 'The standard you walk past becomes the standard you accept.',
  },
  {
    id: 'excellence',
    message: 'Excellence is rarely dramatic. It is usually quiet consistency.',
  },
  {
    id: 'progress',
    message: 'Progress is often invisible until it becomes impossible to ignore.',
  },
  {
    id: 'challenge',
    message: 'Every challenge carries a lesson hidden inside it.',
  },
  {
    id: 'trust',
    message: 'Trust is built in small moments and tested in difficult ones.',
  },
  {
    id: 'career',
    message: 'A meaningful career is built through thousands of ordinary days lived well.',
  },
];

/** Absolute day index in Asia/Kolkata — changes at local midnight. */
export function getDayIndex(date = new Date(), timeZone = 'Asia/Kolkata'): number {
  const key = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
  const [y, m, d] = key.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

export function getDailyImageUrl(dayIndex: number): string {
  const imageIndex = dayIndex % CALM_LOGIN_IMAGES.length;
  return unsplash(CALM_LOGIN_IMAGES[imageIndex], `login-day-${imageIndex}`);
}

export function getDailyReflection(
  reflections: LoginReflectionQuote[] = LOGIN_REFLECTIONS,
  date = new Date()
): LoginReflection {
  const active = reflections.filter((r) => r.isActive !== false);
  const list = active.length > 0 ? active : LOGIN_REFLECTIONS;
  const dayIndex = getDayIndex(date);
  const quoteIndex = dayIndex % list.length;
  const reflection = list[quoteIndex];

  return {
    ...reflection,
    imageUrl: getDailyImageUrl(dayIndex),
  };
}
