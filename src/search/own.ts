import { judge, SHORT_SECONDS } from '../feed/judge';
import type { Lang, SubjectId, Video } from '../types';
import { entryOf, score, wantedWords } from './words';

/** Finds videos that are already on the phone. Uses no internet. */
export function searchOwn(videos: Iterable<Video>, text: string, { subjects, langs }: { subjects: SubjectId[]; langs: Lang[] }): Video[] {
  const wanted = wantedWords(text);
  if (!wanted.length) return [];
  const found: { v: Video; s: number }[] = [];
  for (const v of videos) {
    if (v.seconds <= SHORT_SECONDS || !subjects.includes(v.subject) || !langs.includes(v.lang)) continue;
    const s = score(entryOf(v), wanted);
    if (!s) continue;
    const verdict = judge(v);
    if (!verdict.ok && (verdict.why === 'clickbait' || verdict.why === 'advert')) continue;
    found.push({ v, s: s + (v.picked ? 1 : 0) });
  }
  return found.sort((a, b) => b.s - a.s || (a.v.published < b.v.published ? 1 : -1)).map((x) => x.v);
}
