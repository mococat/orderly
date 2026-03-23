/**
 * Formats a Date object as "YYYY-MM-DD".
 */
export function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Returns the Monday of the week containing the given date.
 * Treats Monday as the first day of the week.
 */
export function getMonday(d: Date): Date {
  const date = new Date(d);
  const day = date.getDay();
  // day=0 is Sunday, so Monday offset: (day + 6) % 7
  const diff = (day + 6) % 7;
  date.setDate(date.getDate() - diff);
  return date;
}
