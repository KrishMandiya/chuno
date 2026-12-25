import { isReady, subject } from '../catalog/subjects';
import { TOPIC } from '../catalog/words';
import type { Match, SubjectId, Video } from '../types';

const SMALL = new Set('a an the and or of in on to for with how what is do i my kaise kare karen kya hai ka ki ke ko me mein se aur likhe likhen banaye banaen sikhe sikhen seekhe seekhen'.split(' '));
/** Hinglish creators sometimes write these in Hindi script. */
const HINDI = new Map(Object.entries({ 'एआई': 'ai', 'वीडियो': 'video', 'विडियो': 'video', 'एडिटिंग': 'editing', 'हुक': 'hook', 'स्क्रिप्ट': 'script', 'यूट्यूब': 'youtube', 'चैनल': 'channel', 'थंबनेल': 'thumbnail', 'स्टोरी': 'story', 'स्टोरीटेलिंग': 'storytelling', 'टूल्स': 'tools', 'प्रॉम्प्ट': 'prompt', 'एजेंट': 'agent', 'रील्स': 'reels' }));

const split = (text: string): string[] => (text.normalize('NFC').toLowerCase().match(/[\p{L}\p{N}\p{M}]+/gu) ?? []).map((w) => HINDI.get(w) ?? w);

/** Fields and the people in them: philosophy, philosopher, philosophical. */
const FIELD = /(soph|graph|log|nom)(?:y|ies|ers?|ists?|ics?|ical(?:ly)?)$/;
/** The part that stays the same: hooks and hook, keyframes and keyframing, stories and story, India and Indian. */
function stem(w: string): string {
  const field = w.replace(FIELD, '$1');
  if (field !== w && field.length >= 6) return field;
  if (/[a-z]{3}ians?$/.test(w)) return w.replace(/ns?$/, '');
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

/** Words around a topic that teachers do not write in their titles. */
const VAGUE = new Set('from about by at his her their different various all other some many famous great greatest best top important types kinds'.split(' '));
function strongWords(text: string): string[] {
  const all = wantedWords(text), strong = all.filter((w) => !VAGUE.has(w));
  return strong.length ? strong : all;
}

/** Are most of these words in the title? */
const speaksOf = (e: Entry, title: string, text: string): boolean => hasMost(e, title, strongWords(text));
function hasMost(e: Entry, title: string, wanted: string[]): boolean {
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

/** The things a step names: "Plato, Socrates and Kant" are three. */
export const partsOf = (name: string): string[] => name.split(/[,;:|/()]|\s[&+–-]\s|\s(?:and|or|aur|ya|vs)\s/i).map((x) => x.trim()).filter((x) => /[\p{L}\p{N}]/u.test(x));

/**
 * How exactly a title fits the name of a step: 0 is not at all. One of the things in the name is enough.
 * Inside its subject the name of the subject says nothing: in Philosophy, "Western philosophers" is about "western".
 */
export function fitScore(title: string, name: string, subjectName = ''): number {
  const e: Entry = { title: split(title), rest: [] }, base = subjectName ? strongWords(subjectName) : [];
  return Math.max(0, ...partsOf(name).map((part) => {
    const words = strongWords(part), own = words.filter((w) => !base.some((b) => sameWord(w, b)));
    return own.length ? (hasMost(e, title, own) ? own.length : 0) : hasMost(e, title, words) ? 0.5 : 0;
  }));
}
/** Says for each title if it fits this step, and how exactly. */
export const titlesFor = (name: string, subjectName?: string): Match => ({ test: (title) => fitScore(title, name, subjectName) > 0, score: (title) => fitScore(title, name, subjectName) });

/** Has the title, a tag or the channel one strong word of this text? Enough for what YouTube answered to exactly this text. */
export function touches(v: Video, text: string): boolean {
  const { title, rest } = entryOf(v), all = strongWords(text), strong = all.filter((w) => !WEAK.has(w));
  return (strong.length ? strong : all).some((w) => title.some((x) => sameWord(x, w)) || rest.some((x) => sameWord(x, w)));
}

/** Do these words belong to the subject? */
export const isTopic = (id: SubjectId, text: string): boolean => (isReady(id) ? TOPIC[id].test(text) : mentions(text, subject(id).name));

/** Titles that say the same three words twice, only to be found more often. */
export function repeatsItself(v: Video): boolean {
  const { title } = entryOf(v);
  const threes = title.slice(2).map((_, i) => title.slice(i, i + 3).join(' '));
  return new Set(threes).size < threes.length;
}
