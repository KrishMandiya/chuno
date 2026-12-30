const two = (n: number) => String(n).padStart(2, '0');

/** 754 as 12:34, 3723 as 1:02:03. */
export function clock(seconds: number): string {
  const s = Math.floor(seconds), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}
/** 754 as 13 min, 3723 as 1 hr 2 min. */
export function minutes(seconds: number): string {
  const all = Math.max(1, Math.round(seconds / 60)), h = Math.floor(all / 60);
  return h ? `${h} hr${all % 60 ? ` ${all % 60} min` : ''}` : `${all} min`;
}
/** The day of a time, such as 3 Dec 2026. */
export const dayOf = (at: number | string, timeZone?: string): string => new Date(at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone });
/** YouTube's day of upload, '2026-12-03', as 3 Dec 2026. */
export const uploaded = (day: string): string => (Number.isNaN(Date.parse(day)) ? '' : dayOf(day, 'UTC'));
/** "AI", "AI and Content", "AI, Content and Business". */
export const listed = (names: string[]): string => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
export const videoCount = (n: number): string => (n === 0 ? 'No videos' : `${n} ${n === 1 ? 'video' : 'videos'}`);
