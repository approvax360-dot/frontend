import type { LoginReflection } from '../types/loginReflection';

const unsplash = (photoId: string) =>
  `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=1600&h=1100&q=80`;

export const DEFAULT_LOGIN_HERO_IMAGE = unsplash('photo-1517245386807-bb43f82c33c4');

/** Reflective wisdom — rotates daily (Asia/Kolkata midnight). */
export const LOGIN_REFLECTIONS: LoginReflection[] = [
  {
    id: 'attention',
    message: 'The quality of your decisions is shaped by the quality of your attention.',
    imageUrl: unsplash('photo-1517245386807-bb43f82c33c4'),
  },
  {
    id: 'calm',
    message: 'Calm minds make better decisions.',
    imageUrl: unsplash('photo-1497366216548-37526070297c'),
  },
  {
    id: 'habits',
    message: 'The habits you repeat become the culture you create.',
    imageUrl: unsplash('photo-1600880292089-90e2454e47d9'),
  },
  {
    id: 'learning',
    message: 'Learning is not preparation for work. Learning is part of the work.',
    imageUrl: unsplash('photo-1521737716866-2744bc4e444b'),
  },
  {
    id: 'standards',
    message: 'The standard you walk past becomes the standard you accept.',
    imageUrl: unsplash('photo-1556761175-5973dc0f32e7'),
  },
  {
    id: 'excellence',
    message: 'Excellence is rarely dramatic. It is usually quiet consistency.',
    imageUrl: unsplash('photo-1600880292203-757bb62b4baf'),
  },
  {
    id: 'progress',
    message: 'Progress is often invisible until it becomes impossible to ignore.',
    imageUrl: unsplash('photo-1573164574572-cbc4b410fdf6'),
  },
  {
    id: 'challenge',
    message: 'Every challenge carries a lesson hidden inside it.',
    imageUrl: unsplash('photo-1559136555-9303baea8ebd'),
  },
  {
    id: 'trust',
    message: 'Trust is built in small moments and tested in difficult ones.',
    imageUrl: unsplash('photo-1556761175-b413da4baf72'),
  },
  {
    id: 'career',
    message: 'A meaningful career is built through thousands of ordinary days lived well.',
    imageUrl: unsplash('photo-1552664730-d307ca884978'),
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

export function getDailyReflection(
  reflections: LoginReflection[] = LOGIN_REFLECTIONS,
  date = new Date()
): LoginReflection {
  const active = reflections.filter((r) => r.isActive !== false);
  const list = active.length > 0 ? active : LOGIN_REFLECTIONS;
  const index = getDayIndex(date) % list.length;
  return list[index];
}
