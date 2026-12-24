import { TOPIC } from '../catalog/words';
import { judge, SHORT_SECONDS } from '../feed/judge';
import type { Lang, SubjectId, Video } from '../types';

const SMALL = new Set('a an the and or of in on to for with how what is do i my kaise kare karen kya hai ka ki ke ko me mein se aur likhe likhen banaye banaen sikhe sikhen seekhe seekhen'.split(' '));
/** Hinglish creators sometimes write these in Hindi script. */
const HINDI = new Map(Object.entries({ 'एआई': 'ai', 'वीडियो': 'video', 'विडियो': 'video', 'एडिटिंग': 'editing', 'हुक': 'hook', 'स्क्रिप्ट': 'script', 'यूट्यूब': 'youtube', 'चैनल': 'channel', 'थंबनेल': 'thumbnail', 'स्टोरी': 'story', 'स्टोरीटेलिंग': 'storytelling', 'टूल्स': 'tools', 'प्रॉम्प्ट': 'prompt', 'एजेंट': 'agent', 'रील्स': 'reels' }));

const split = (text: string): string[] => (text.normalize('NFC').toLowerCase().match(/[\p{L}\p{N}\p{M}]+/gu) ?? []).map((w) => HINDI.get(w) ?? w);

/** The part that stays the same: hooks and hook, keyframes and keyframing, stories and story. */
function stem(w: string): string {
  const short = w.replace(/(?:ies|ing|es|s|e|y)$/, '');
  return short.length >= 4 ? short : w.length > 3 ? w.replace(/s$/, '') : w;
}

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

/** How well one wanted word fits: 4 exact in the title, 3 in the title, 1 elsewhere, 0 missing. */
function hit(e: Entry, wanted: string[], i: number): number {
  const w = wanted[i]!, root = stem(w);
  if (e.title.includes(w)) return 4;
  if (e.title.some((x) => x.startsWith(root))) return 3;
  // One word that the title writes as two: "keyframes", "Key frames".
  if (root.length >= 6 && e.title.some((x, k) => `${x}${e.title[k + 1] ?? ''}`.startsWith(root))) return 3;
  // Two words that the title writes as one: "premiere pro", "#premierepro".
  const pairs = [`${wanted[i - 1] ?? ' '}${w}`, `${w}${wanted[i + 1] ?? ' '}`];
  if (e.title.some((x) => pairs.some((p) => x.startsWith(p)))) return 3;
  return e.rest.some((x) => x.startsWith(root)) ? 1 : 0;
}

/** 0 when a word is missing. Otherwise higher is better. */
function score(e: Entry, wanted: string[]): number {
  const joined = wanted.join('');
  // The words next to each other, also when one side writes them as one word: "lang graph", "langgraph".
  const together = joined.length >= 4 && e.title.some((_, i) => e.title.slice(i).join('').startsWith(joined));
  let sum = together ? 5 : 0;
  for (const i of wanted.keys()) {
    const h = hit(e, wanted, i);
    if (!h && !together) return 0;
    sum += h;
  }
  return sum;
}

/** The words that matter in a text. */
function wantedWords(text: string): string[] {
  const all = split(text);
  const useful = all.filter((w) => !SMALL.has(w));
  return useful.length ? useful : all;
}

/** Is the title really about these words? Tags do not count, because many people fill them with anything. */
export function isAbout(v: Video, text: string): boolean {
  const wanted = wantedWords(text), e = entryOf(v);
  if (!wanted.length) return false;
  const found = wanted.filter((w, i) => hit(e, wanted, i) >= 3 || (w === 'ai' && TOPIC.ai.test(v.title))).length;
  return found >= (wanted.length <= 3 ? wanted.length : Math.ceil(wanted.length * 0.75));
}

/** Titles that say the same three words twice, only to be found more often. */
export function repeatsItself(v: Video): boolean {
  const { title } = entryOf(v);
  const threes = title.slice(2).map((_, i) => title.slice(i, i + 3).join(' '));
  return new Set(threes).size < threes.length;
}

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
