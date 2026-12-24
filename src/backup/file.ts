import { SUBJECTS } from '../catalog/subjects';
import { isOwnId } from '../courses/own';
import { MAX_TOPICS } from '../explore/topics';
import { stepIndex } from '../feed/path';
import type { Found, Saved, Store } from '../store/db';
import type { ChannelChoice, Lang, OwnCourse, PathState, Place, Settings, SubjectId, Topic } from '../types';

const VERSION = 1;
const MAX_NAME = 60;
const MAX_TEXT = 200;

/** What a person chose and did. Never the YouTube key, and nothing that YouTube wrote. */
export interface Backup {
  madeAt: number;
  settings: Partial<Omit<Settings, 'key' | 'privacyAt'>>;
  paths: PathState[];
  places: Place[];
  saved: Saved[];
  removed: string[];
  courses: OwnCourse[];
  topics: Topic[];
  found: Found[];
  /** Missing in backups made before 25 December 2026. */
  channels: ChannelChoice[];
}

export async function makeBackup(store: Store, now: number): Promise<Backup & { app: string; version: number }> {
  const [s, paths, places, saved, removed, courses, topics, found, channels] = await Promise.all([store.settings(), store.paths(), store.places(), store.saved(), store.removed(), store.courses(), store.topics(), store.found(), store.choices()]);
  const settings: Backup['settings'] = s ? { subjects: s.subjects, langs: s.langs, ...(s.shorts === undefined ? {} : { shorts: s.shorts }), ...(s.hidden ? { hidden: s.hidden } : {}) } : {}; // named one by one, so the key cannot slip in
  return { app: 'chuno', version: VERSION, madeAt: now, settings, paths, places, saved, removed: [...removed], courses, topics, found, channels };
}

/* Reading a file: every part is checked, because the file can be changed or damaged. */
type Loose = Record<string, unknown>;
const isObject = (x: unknown): x is Loose => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNumber = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0;
const isVideo = (x: unknown): x is string => typeof x === 'string' && /^[\w-]{11}$/.test(x);
const isText = (x: unknown): x is string => typeof x === 'string' && x.trim() !== '' && x.length <= MAX_TEXT;
const isLang = (x: unknown): x is Lang => x === 'hinglish' || x === 'english';
const isSubject = (x: unknown): x is SubjectId => SUBJECTS.some((s) => s.id === x);
const listOf = <T,>(x: unknown, is: (y: unknown) => y is T): T[] => (Array.isArray(x) ? [...new Set(x.filter(is))] : []);
const each = <T,>(x: unknown, read: (o: Loose) => T | null): T[] => (Array.isArray(x) ? x.filter(isObject).flatMap((o) => read(o) ?? []) : []);

/** 'other' when the file is not a backup, 'newer' when this app is too old for it. */
export function readBackup(text: string): Backup | 'other' | 'newer' {
  let o: unknown;
  try { o = JSON.parse(text); } catch { return 'other'; }
  if (!isObject(o) || o.app !== 'chuno' || !isNumber(o.version)) return 'other';
  if (o.version > VERSION) return 'newer';
  const s = isObject(o.settings) ? o.settings : {}, subjects = listOf(s.subjects, isSubject), langs = listOf(s.langs, isLang);
  return {
    madeAt: isNumber(o.madeAt) ? o.madeAt : 0,
    settings: { ...(subjects.length ? { subjects } : {}), ...(langs.length ? { langs } : {}), ...(typeof s.shorts === 'boolean' ? { shorts: s.shorts } : {}), ...(Array.isArray(s.hidden) ? { hidden: listOf(s.hidden, isText) } : {}) },
    paths: each(o.paths, (p) => {
      const about = SUBJECTS.find((x) => x.id === p.subject);
      if (!about) return null;
      const known = p.stepId === 'end' || about.steps.some((x) => x.id === p.stepId);
      return { subject: about.id, stepId: known ? (p.stepId as string) : about.steps[0]!.id, done: listOf(p.done, isVideo), easy: p.easy === true };
    }),
    places: each(o.places, ({ id, at, when }) => (isVideo(id) && isNumber(at) && isNumber(when) ? { id, at, when } : null)),
    saved: each(o.saved, ({ id, when }) => (isVideo(id) && isNumber(when) ? { id, when } : null)),
    removed: listOf(o.removed, isVideo),
    courses: each(o.courses, ({ id, name, ids, madeAt }) => (typeof id === 'string' && isOwnId(id) && typeof name === 'string' && name.trim() && isNumber(madeAt) ? { id, name: name.trim().slice(0, MAX_NAME), ids: listOf(ids, isVideo), madeAt } : null)),
    topics: each(o.topics, ({ id, text: words, words: sent, subjects: about, addedAt }) => {
      const list = listOf(about, isSubject);
      return isText(id) && isText(words) && isText(sent) && isNumber(addedAt) && list.length ? { id, text: words, words: sent, subjects: list, addedAt } : null;
    }),
    channels: each(o.channels, ({ id, choice, subject, lang, at }) => (typeof id === 'string' && /^UC[\w-]{1,30}$/.test(id) && (choice === 'trusted' || choice === 'hidden') && isSubject(subject) && isLang(lang) && isNumber(at) ? { id, choice, subject, lang, at } : null)),
    found: each(o.found, ({ id, subject, lang }) => (isVideo(id) && isSubject(subject) && isLang(lang) ? { id, subject, lang } : null)),
  };
}

const both = <T,>(a: T[], b: T[]): T[] => [...new Set([...a, ...b])];
/** One entry for each ID. When both have it, `pick` decides. */
function join<T extends { id: string }>(here: T[], file: T[], pick: (here: T, file: T) => T): T[] {
  const all = new Map(here.map((x) => [x.id, x]));
  for (const x of file) { const mine = all.get(x.id); all.set(x.id, mine ? pick(mine, x) : x); }
  return [...all.values()];
}

/** Adds a backup to what is on this device. Nothing here is deleted. */
export async function restoreBackup(store: Store, b: Backup): Promise<void> {
  const now = await makeBackup(store, 0), settings = await store.settings();
  const paths = SUBJECTS.flatMap(({ id }) => {
    const here = now.paths.find((p) => p.subject === id), file = b.paths.find((p) => p.subject === id);
    if (!here || !file) return here ?? file ?? [];
    return { ...(stepIndex(here) > stepIndex(file) ? here : file), done: both(here.done, file.done) };
  });
  const topics = join(now.topics, b.topics, (here) => here);
  await store.writeAll({
    settings: settings && { ...settings, ...b.settings },
    paths,
    places: join(now.places, b.places, (here, file) => (file.when > here.when ? file : here)),
    saved: join(now.saved, b.saved, (here) => here),
    removed: both(now.removed, b.removed),
    courses: join(now.courses, b.courses, (here, file) => ({ ...file, ids: both(file.ids, here.ids) })),
    topics: topics.slice(0, Math.max(MAX_TOPICS, now.topics.length)), // each topic uses a search every day
    channels: join(now.channels, b.channels, (here, file) => (file.at > here.at ? file : here)),
    found: join(now.found, b.found, (here) => here),
  });
}
