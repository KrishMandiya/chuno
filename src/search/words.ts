import { isReady, subject } from '../catalog/subjects';
import { TOPIC } from '../catalog/words';
import type { SubjectId, Video } from '../types';

const SMALL = new Set('a an the and or of in on to for with how what is do i my kaise kare karen kya hai ka ki ke ko me mein se aur likhe likhen banaye banaen sikhe sikhen seekhe seekhen'.split(' '));
/** Hinglish creators sometimes write these in Hindi script. */
const HINDI = new Map(Object.entries({ 'एआई': 'ai', 'वीडियो': 'video', 'विडियो': 'video', 'एडिटिंग': 'editing', 'हुक': 'hook', 'स्क्रिप्ट': 'script', 'यूट्यूब': 'youtube', 'चैनल': 'channel', 'थंबनेल': 'thumbnail', 'स्टोरी': 'story', 'स्टोरीटेलिंग': 'storytelling', 'टूल्स': 'tools', 'प्रॉम्प्ट': 'prompt', 'एजेंट': 'agent', 'रील्स': 'reels' }));

const split = (text: string): string[] => (text.normalize('NFC').toLowerCase().match(/[\p{L}\p{N}\p{M}]+/gu) ?? []).map((w) => HINDI.get(w) ?? w);

/** The part that stays the same: hooks and hook, keyframes and keyframing, stories and story. */
function stem(w: string): string {
  const short = w.replace(/(?:ies|ing|es|s|e|y)$/, '');
  return short.length >= 4 ? short : w.length > 3 ? w.replace(/s$/, '') : w;
}

export interface Entry { title: string[]; rest: string[] }
const entries = new WeakMap<Video, Entry>();
export function entryOf(v: Video): Entry {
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
export function score(e: Entry, wanted: string[]): number {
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
export function wantedWords(text: string): string[] {
  const all = split(text);
  const useful = all.filter((w) => !SMALL.has(w));
  return useful.length ? useful : all;
}

/** Are most of these words in the title? */
function speaksOf(e: Entry, title: string, text: string): boolean {
  const wanted = wantedWords(text);
  if (!wanted.length) return false;
  const found = wanted.filter((w, i) => hit(e, wanted, i) >= 3 || (w === 'ai' && TOPIC.ai.test(title))).length;
  return found >= (wanted.length <= 3 ? wanted.length : Math.ceil(wanted.length * 0.75));
}
/** Is the title really about these words? Tags do not count, because many people fill them with anything. */
export const isAbout = (v: Video, text: string): boolean => speaksOf(entryOf(v), v.title, text);
export const mentions = (title: string, text: string): boolean => speaksOf({ title: split(title), rest: [] }, title, text);

/** Words that say how something is taught, not what. */
const WEAK = new Set('learn learning basic basics skill skills course tutorial tutorials training lesson lessons tips beginner beginners advanced'.split(' '));
const sameWord = (x: string, wanted: string) => stem(x) === stem(wanted) || (stem(wanted).length >= 5 && x.startsWith(stem(wanted)));
/** Has the title one of the strong words of this name? That is enough for a teacher who was chosen for it. */
export function isNear(title: string, name: string): boolean {
  const all = wantedWords(name), strong = all.filter((w) => !WEAK.has(w)), words = split(title);
  return (strong.length ? strong : all).some((w) => words.some((x) => sameWord(x, w)));
}

/** Do these words belong to the subject? */
export const isTopic = (id: SubjectId, text: string): boolean => (isReady(id) ? TOPIC[id].test(text) : mentions(text, subject(id).name));

/** Titles that say the same three words twice, only to be found more often. */
export function repeatsItself(v: Video): boolean {
  const { title } = entryOf(v);
  const threes = title.slice(2).map((_, i) => title.slice(i, i + 3).join(' '));
  return new Set(threes).size < threes.length;
}
