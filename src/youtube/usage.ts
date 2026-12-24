const pacific = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' });

/** YouTube's daily limit starts again at midnight Pacific time. Returns YYYY-MM-DD. */
export const pacificDate = (now: number): string => pacific.format(now);

export const DAILY_UNITS = 10_000;
export const DAILY_SEARCHES = 100;

const HOUR = 3_600_000;
/** The moment when both daily limits start again. */
export function nextReset(now: number): number {
  const today = pacificDate(now);
  let t = Math.floor(now / HOUR) * HOUR + HOUR;
  while (pacificDate(t) === today) t += HOUR;
  return t;
}
