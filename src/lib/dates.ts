/** Normalize ISO or date-only strings to YYYY-MM-DD for safe lexicographic compare. */
export function toDateOnly(value: string | null | undefined): string | null {
  if (!value) return null;
  return value.slice(0, 10);
}

export function isDateOnOrAfter(
  value: string | null | undefined,
  from: string | null | undefined,
): boolean {
  if (!from) return true;
  const day = toDateOnly(value);
  return !!day && day >= from;
}

export function isDateOnOrBefore(
  value: string | null | undefined,
  to: string | null | undefined,
): boolean {
  if (!to) return true;
  const day = toDateOnly(value);
  return !!day && day <= to;
}
