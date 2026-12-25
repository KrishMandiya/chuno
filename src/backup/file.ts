import { SUBJECTS } from '../catalog/subjects';
import { isOwnId } from '../courses/own';
import { MAX_TOPICS } from '../explore/topics';
import { stepIndex } from '../feed/path';
import type { Found, Saved, Store } from '../store/db';
import { MAX_FOCUS, MAX_FOLLOWED } from '../subjects/followed';
import { applyEdit, knowSubjects, MAX_STEPS } from '../subjects/edit';
import { cleanSteps, toSubject } from '../subjects/own';
import type { ChannelChoice, Lang, OwnCourse, OwnId, OwnSubject, PathState, Place, ReadyId, Settings, StepEdit, SubjectEdit, SubjectId, Topic } from '../types';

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
  /** Subjects the person made. */
  mine: OwnSubject[];
  /** What the person changed in the ready-made subjects. */
  edits: SubjectEdit[];
}

export async function makeBackup(store: Store, now: number): Promise<Backup & { app: string; version: number }> {
  const [s, paths, places, saved, removed, courses, topics, found, channels, mine, edits] = await Promise.all([store.settings(), store.paths(), store.places(), store.saved(), store.removed(), store.courses(), store.topics(), store.found(), store.choices(), store.subjects(), store.edits()]);
  const settings: Backup['settings'] = s ? { subjects: s.subjects, langs: s.langs, ...(s.focus ? { focus: s.focus } : {}), ...(s.shorts === undefined ? {} : { shorts: s.shorts }), ...(s.remind === undefined ? {} : { remind: s.remind }), ...(s.hidden ? { hidden: s.hidden } : {}) } : {}; // named one by one, so the key cannot slip in
  return { app: 'chuno', version: VERSION, madeAt: now, settings, paths, places, saved, removed: [...removed], courses, topics, found, channels, mine, edits };
}

/* Reading a file: every part is checked, because the file can be changed or damaged. */
type Loose = Record<string, unknown>;
const isObject = (x: unknown): x is Loose => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNumber = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0;
const isVideo = (x: unknown): x is string => typeof x === 'string' && /^[\w-]{11}$/.test(x);
const isText = (x: unknown): x is string => typeof x === 'string' && x.trim() !== '' && x.length <= MAX_TEXT;
const isLang = (x: unknown): x is Lang => x === 'hinglish' || x === 'english';
const isOwn = (x: unknown): x is OwnId => typeof x === 'string' && /^my-\d{1,16}$/.test(x);
const isChannel = (x: unknown): x is string => typeof x === 'string' && /^UC[\w-]{1,30}$/.test(x);
const listOf = <T,>(x: unknown, is: (y: unknown) => y is T): T[] => (Array.isArray(x) ? [...new Set(x.filter(is))] : []);
const each = <T,>(x: unknown, read: (o: Loose) => T | null): T[] => (Array.isArray(x) ? x.filter(isObject).flatMap((o) => read(o) ?? []) : []);

/** 'other' when the file is not a backup, 'newer' when this app is too old for it. */
export function readBackup(text: string): Backup | 'other' | 'newer' {
  let o: unknown;
  try { o = JSON.parse(text); } catch { return 'other'; }
  if (!isObject(o) || o.app !== 'chuno' || !isNumber(o.version)) return 'other';
  if (o.version > VERSION) return 'newer';
  const mine = each(o.mine, ({ id, name, teachers, steps, more, mains, madeAt }): OwnSubject | null => {
    if (!isOwn(id) || !isText(name) || !isNumber(madeAt)) return null;
    const lists = (x: unknown) => (isObject(x) ? Object.entries(x).map(([step, ids]) => [step, listOf(ids, isVideo)] as const).filter(([, ids]) => ids.length) : []);
    const searched = lists(more), lessons = lists(mains);
    return { id, name: name.trim().slice(0, MAX_NAME), teachers: each(teachers, (t) => (isChannel(t.id) && isLang(t.lang) ? { id: t.id, lang: t.lang } : null)), steps: cleanSteps(listOf(steps, isText).join('\n')), ...(searched.length ? { more: Object.fromEntries(searched) } : {}), ...(lessons.length ? { mains: Object.fromEntries(lessons) } : {}), madeAt };
  });
  const edits = each(o.edits, ({ id, name, steps, without }): SubjectEdit | null => {
    const base = SUBJECTS.find((s) => s.id === id);
    if (!base) return null;
    const list = each(steps, (s): StepEdit | null => {
      const ours = base.steps.some((x) => x.id === s.id), named = isText(s.name);
      if (!isText(s.id) || !(ours || (named && /^new-\d{1,16}$/.test(s.id)))) return null;
      const more = listOf(s.more, isVideo);
      return { id: s.id, ...(named ? { name: (s.name as string).trim().slice(0, MAX_NAME) } : {}), ...(Array.isArray(s.main) ? { main: listOf(s.main, isVideo) } : {}), ...(more.length ? { more } : {}) };
    }).filter((s, k, all) => all.findIndex((x) => x.id === s.id) === k).slice(0, MAX_STEPS);
    const out = listOf(without, isChannel);
    return { id: base.id as ReadyId, ...(isText(name) ? { name: name.trim().slice(0, MAX_NAME) } : {}), ...(list.length ? { steps: list } : {}), ...(out.length ? { without: out } : {}) };
  });
  const known = [...SUBJECTS.map((s) => { const e = edits.find((x) => x.id === s.id); return e ? applyEdit(e) : s; }), ...mine.map(toSubject)];
  const isSubject = (x: unknown): x is SubjectId => known.some((k) => k.id === x);
  const s = isObject(o.settings) ? o.settings : {}, subjects = listOf(s.subjects, isSubject).slice(0, MAX_FOLLOWED), langs = listOf(s.langs, isLang);
  return {
    madeAt: isNumber(o.madeAt) ? o.madeAt : 0,
    settings: { ...(subjects.length ? { subjects } : {}), ...(Array.isArray(s.focus) ? { focus: listOf(s.focus, isSubject).filter((x) => subjects.includes(x)).slice(0, MAX_FOCUS) } : {}), ...(langs.length ? { langs } : {}), ...(typeof s.shorts === 'boolean' ? { shorts: s.shorts } : {}), ...(typeof s.remind === 'boolean' ? { remind: s.remind } : {}), ...(Array.isArray(s.hidden) ? { hidden: listOf(s.hidden, isText) } : {}) },
    paths: each(o.paths, (p) => {
      const about = known.find((x) => x.id === p.subject);
      if (!about) return null;
      const isStep = p.stepId === 'end' || about.steps.some((x) => x.id === p.stepId);
      const past = listOf(p.past, isText).filter((x) => about.steps.some((s) => s.id === x));
      return { subject: about.id, stepId: isStep ? (p.stepId as string) : about.steps[0]!.id, done: listOf(p.done, isVideo), easy: p.easy === true, ...(isNumber(p.count) && p.count > 0 ? { count: Math.floor(p.count) } : {}), ...(past.length ? { past } : {}) };
    }),
    places: each(o.places, ({ id, at, when }) => (isVideo(id) && isNumber(at) && isNumber(when) ? { id, at, when } : null)),
    saved: each(o.saved, ({ id, when }) => (isVideo(id) && isNumber(when) ? { id, when } : null)),
    removed: listOf(o.removed, isVideo),
    courses: each(o.courses, ({ id, name, ids, madeAt }) => (typeof id === 'string' && isOwnId(id) && typeof name === 'string' && name.trim() && isNumber(madeAt) ? { id, name: name.trim().slice(0, MAX_NAME), ids: listOf(ids, isVideo), madeAt } : null)),
    topics: each(o.topics, ({ id, text: words, words: sent, subjects: about, addedAt }) => {
      const list = listOf(about, isSubject);
      return isText(id) && isText(words) && isText(sent) && isNumber(addedAt) && list.length ? { id, text: words, words: sent, subjects: list, addedAt } : null;
    }),
    channels: each(o.channels, ({ id, choice, subject, subjects: many, lang, at }) => {
      const about = listOf(many ?? [subject], isSubject); // one subject in backups made before 26 December 2026
      return isChannel(id) && (choice === 'trusted' || choice === 'hidden') && about.length && isLang(lang) && isNumber(at) ? { id, choice, subjects: about, lang, at } : null;
    }),
    found: each(o.found, ({ id, subject, lang }) => (isVideo(id) && isSubject(subject) && isLang(lang) ? { id, subject, lang } : null)),
    mine,
    edits,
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
  const mine = join(now.mine, b.mine, (here, file) => ({ ...file, teachers: join(file.teachers, here.teachers, (t) => t) }));
  const edits = join(now.edits, b.edits, (_, file) => file);
  knowSubjects(mine, edits); // before the steps are compared
  const paths = both(now.paths.map((p) => p.subject), b.paths.map((p) => p.subject)).flatMap((id) => {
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
    mine,
    edits,
  });
}
