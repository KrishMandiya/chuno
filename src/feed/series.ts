import type { Video } from '../types';

const NUMBERED = /^(.*?)\b(part|tutorial|day|video|class|lecture|lesson|episode)[\s#:.-]*(\d{1,3})\b/i;

/**
 * "Random forests part 2" is number 2 of that series by this teacher. For "lesson 2" and other words
 * the text before it often changes, so all lessons of the teacher are one series.
 */
export function partOf(v: Video): { series: string; n: number } | null {
  const m = NUMBERED.exec(v.title);
  if (!m) return null;
  const [, before, word, n] = m as unknown as [string, string, string, string], kind = word.toLowerCase();
  return { series: `${v.channelId} ${kind} ${kind === 'part' ? before.trim().toLowerCase() : ''}`, n: Number(n) };
}

/** Lessons of one course, and numbered parts by one teacher, share their places so that the first one comes first. */
export function inOrder(list: Video[], courses: string[][]): Video[] {
  const inCourse = new Map(courses.flatMap((ids, c) => ids.map((id, n) => [id, { series: `course ${c}`, n }] as const)));
  const groups = new Map<string, { at: number; n: number }[]>();
  list.forEach((v, at) => {
    const part = inCourse.get(v.id) ?? partOf(v);
    if (part) groups.set(part.series, [...(groups.get(part.series) ?? []), { at, n: part.n }]);
  });
  const out = [...list];
  for (const g of groups.values()) [...g].sort((a, b) => a.n - b.n).forEach((x, i) => { out[g[i]!.at] = list[x.at]!; });
  return out;
}
