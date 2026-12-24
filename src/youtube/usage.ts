const pacific = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' });

/** YouTube's daily limit starts again at midnight Pacific time. Returns YYYY-MM-DD. */
export const pacificDate = (now: number): string => pacific.format(now);

export const DAILY_UNITS = 10_000;
