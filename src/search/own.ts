import { judge, SHORT_SECONDS } from '../feed/judge';
import type { Lang, SubjectId, Video } from '../types';

const SMALL = new Set('a an the and or of in on to for with how what is do i my kaise kare karen kya hai ka ki ke ko me mein se aur'.split(' '));
/** Hinglish creators sometimes write these in Hindi script. */
const HINDI = new Map(Object.entries({ 'एआई': 'ai', 'वीडियो': 'video', 'विडियो': 'video', 'एडिटिंग': 'editing', 'हुक': 'hook', 'स्क्रिप्ट': 'script', 'यूट्यूब': 'youtube', 'चैनल': 'channel', 'थंबनेल': 'thumbnail', 'स्टोरी': 'story', 'स्टोरीटेलिंग': 'storytelling', 'टूल्स': 'tools', 'प्रॉम्प्ट': 'prompt', 'एजेंट': 'agent', 'रील्स': 'reels' }));

const split = (text: string): string[] => (text.normalize('NFC').toLowerCase().match(/[\p{L}\p{N}\p{M}]+/gu) ?? []).map((w) => HINDI.get(w) ?? w);

interface Entry { title: string[]; rest: string[] }
const entries = new WeakMap<Video, Entry>();
function entryOf(v: Video): Entry {
  let e = entries.get(v);
  if (!e) {
    e = { title: split(v.title), rest: split([v.channelTitle, ...v.tags, ...(v.chapters ?? []).map((c) => c.name)].join(' ')) };
    entries.set(v, e);
  }
  return e;
}

/** 0 when a word is missing. Otherwise higher is better. */
function score(e: Entry, wanted: string[]): number {
  const joined = wanted.join('');
  // The words next to each other, also when one side writes them as one word: "lang graph", "langgraph".
  const together = joined.length >= 4 && e.title.some((_, i) => e.title.slice(i).join('').startsWith(joined));
  let sum = together ? 5 : 0;
  for (const w of wanted) {
    if (e.title.includes(w)) sum += 4;
    else if (e.title.some((x) => x.startsWith(w))) sum += 3;
    else if (e.rest.some((x) => x.startsWith(w))) sum += 1;
    else if (!together) return 0;
  }
  return sum;
}

/** Finds videos that are already on the phone. Uses no internet. */
export function searchOwn(videos: Iterable<Video>, text: string, { subjects, langs }: { subjects: SubjectId[]; langs: Lang[] }): Video[] {
  const all = split(text);
  const useful = all.filter((w) => !SMALL.has(w));
  const wanted = useful.length ? useful : all;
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
