const MINUTE = 60_000;
const AFTER = 20 * MINUTE;
/** Nobody reads one card for longer. */
const READING = MINUTE;
const BREAK = 5 * MINUTE;

/** Counts how long a person scrolls without opening a video. */
export function createReminder(now: () => number) {
  let last: number | null = null, sum = 0;
  return {
    /** Call it at every movement. True when it is time for the reminder; then the time starts again. */
    scrolled(): boolean {
      const t = now(), pause = last === null ? 0 : t - last;
      last = t;
      if (pause >= BREAK) sum = 0;
      else if (pause <= READING) sum += pause;
      if (sum < AFTER) return false;
      sum = 0;
      return true;
    },
    /** A video was opened. */
    reset() { sum = 0; last = null; },
  };
}
