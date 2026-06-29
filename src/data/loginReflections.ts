import type { LoginReflection } from '../types/loginReflection';

type LoginReflectionQuote = Omit<LoginReflection, 'imageUrl'>;

/** Calm office imagery — bright, meeting-table, natural light. No busy desk/gesture shots. */
export const CALM_LOGIN_IMAGES = [
  'photo-1517245386807-bb43f82c33c4', // small team, table meeting
  'photo-1600880292203-757bb62b4baf', // calm office discussion
  'photo-1556761175-5973dc0f32e7', // bright startup meeting room
  'photo-1556761175-b413da4baf72', // team at table, window light
  'photo-1497366216548-37526070297c', // bright modern office interior
  'photo-1497215843274-351b6856d169', // clean workspace, soft light
  'photo-1542744173-8e7e53415bb0', // professional meeting
  'photo-1552664730-d307ca884978', // diverse team, meeting table
  'photo-1454165804606-c3d57bc86b40', // calm desk, planning
  'photo-1607962833309-4d9c278d1738', // small group collaboration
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
