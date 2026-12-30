import { CHANNELS } from '../catalog/channels';
import { SUBJECTS } from '../catalog/subjects';
import { isOwnId } from '../courses/own';
import { MAX_TOPICS } from '../explore/topics';
import { MAX_TRUSTED } from '../feed/channels';
import { stepIndex } from '../feed/path';
import { KNOWN, latest } from '../revise/plan';
import type { Found, Saved, Store } from '../store/db';
import { MAX_FOCUS, MAX_FOLLOWED } from '../subjects/followed';
import { applyEdit, isOriginal, knowSubjects, MAX_STEPS } from '../subjects/edit';
import { cleanSteps, MAX_TEACHERS, toSubject } from '../subjects/own';
import type { ChannelChoice, Lang, Note, OwnCourse, OwnId, OwnSubject, PathState, Place, Practice, ReadyId, Revise, Settings, StepEdit, SubjectEdit, SubjectId, Topic, Watched } from '../types';

const VERSION = 1;
const MAX_NAME = 60;
const MAX_TEXT = 200;
/** The longest note. */
export const MAX_NOTE = 500;
const DAY = 86_400_000;
/** Far more than a person makes. A file without an end would use up the daily searches, or stop the app. */
const MOST = { subjects: 100, lessons: 500, courses: 200, course: 1000, started: 5000, history: 20_000, notes: 5000, practice: 2000, saved: 5000, hidden: 1000, topics: 200, finished: 50_000, removed: 50_000, found: 50_000 };

/** What a person chose and did. Never the YouTube key, and nothing that YouTube wrote. */
export interface Backup {
  madeAt: number;
  settings: Partial<Omit<Settings, 'key' | 'privacyAt'>>;
  paths: PathState[];
  places: Place[];
  /** Missing in backups made before 30 December 2026. */
  history: Watched[];
  /** Missing in backups made before 31 December 2026, as is `revise`. */
  notes: Note[];
  revise: Revise[];
  practice: Practice[];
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
  /** The file had more than the app can use. */
  cut?: true;
}

export async function makeBackup(store: Store, now: number): Promise<Backup & { app: string; version: number }> {
  const [s, paths, places, history, notes, revise, practice, saved, removed, courses, topics, found, channels, mine, edits] = await Promise.all([store.settings(), store.paths(), store.places(), store.history(), store.notesOf(), store.revise(), store.practice(), store.saved(), store.removed(), store.courses(), store.topics(), store.found(), store.choices(), store.subjects(), store.edits()]);
  const settings: Backup['settings'] = s ? { subjects: s.subjects, langs: s.langs, ...(s.focus ? { focus: s.focus } : {}), ...(s.shorts === undefined ? {} : { shorts: s.shorts }), ...(s.remind === undefined ? {} : { remind: s.remind }), ...(s.revise === undefined ? {} : { revise: s.revise }), ...(s.hidden ? { hidden: s.hidden } : {}) } : {}; // named one by one, so the key cannot slip in
  return { app: 'chuno', version: VERSION, madeAt: now, settings, paths, places, history, notes, revise, practice, saved, removed: [...removed], courses, topics, found, channels, mine, edits };
}

/* Reading a file: every part is checked, because the file can be changed or damaged. */
type Loose = Record<string, unknown>;
const isObject = (x: unknown): x is Loose => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNumber = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0;
const isVideo = (x: unknown): x is string => typeof x === 'string' && /^[\w-]{11}$/.test(x);
const isText = (x: unknown): x is string => typeof x === 'string' && x.trim() !== '' && x.length <= MAX_TEXT;
const isWords = (x: unknown): x is string => typeof x === 'string' && x.trim() !== '';
const isNote = (x: unknown): x is Note['id'] => typeof x === 'string' && /^note-\d{1,16}$/.test(x);
const isLang = (x: unknown): x is Lang => x === 'hinglish' || x === 'english';
const isOwn = (x: unknown): x is OwnId => typeof x === 'string' && /^my-\d{1,16}$/.test(x);
const isChannel = (x: unknown): x is string => typeof x === 'string' && /^UC[\w-]{1,30}$/.test(x);
const listOf = <T,>(x: unknown, is: (y: unknown) => y is T): T[] => (Array.isArray(x) ? [...new Set(x.filter(is))] : []);
const each = <T,>(x: unknown, read: (o: Loose) => T | null): T[] => (Array.isArray(x) ? x.filter(isObject).flatMap((o) => read(o) ?? []) : []);

type AtMost = <T>(n: number, list: T[], at?: (x: T) => number) => T[];
const channelsAtMost = (list: ChannelChoice[], atMost: AtMost): ChannelChoice[] => [...atMost(MAX_TRUSTED, list.filter((c) => c.choice === 'trusted'), (c) => c.at), ...atMost(MOST.hidden, list.filter((c) => c.choice === 'hidden'), (c) => c.at)];

/** 'other' when the file is not a backup, 'newer' when this app is too old for it. */
export function readBackup(text: string, now = Date.now()): Backup | 'other' | 'newer' {
  let o: unknown;
  try { o = JSON.parse(text); } catch { return 'other'; }
  if (!isObject(o) || o.app !== 'chuno' || !isNumber(o.version)) return 'other';
  if (o.version > VERSION) return 'newer';
  let cut = false;
  /** The newest stay. Without `at` they are at the end of the list. */
  const atMost: AtMost = (n, list, at) => { if (list.length <= n) return list; cut = true; return (at ? [...list].sort((a, b) => at(a) - at(b)) : list).slice(-n); };
  /** Nothing was made in the future. Such a time would win from every later one. */
  const time = (x: number) => (x > now + DAY ? now : Math.floor(x));
  const mine = atMost(MOST.subjects, each(o.mine, ({ id, name, teachers, steps, more, mains, madeAt }): OwnSubject | null => {
    if (!isOwn(id) || !isText(name) || !isNumber(madeAt)) return null;
    const lists = (x: unknown) => (isObject(x) ? Object.entries(x).map(([step, ids]) => [step, atMost(MOST.lessons, listOf(ids, isVideo))] as const).filter(([, ids]) => ids.length) : []);
    const searched = lists(more), lessons = lists(mains);
    return { id, name: name.trim().slice(0, MAX_NAME), teachers: atMost(MAX_TEACHERS, each(teachers, (t) => (isChannel(t.id) && isLang(t.lang) ? { id: t.id, lang: t.lang } : null))), steps: cleanSteps(listOf(steps, isText).join('\n')), ...(searched.length ? { more: Object.fromEntries(searched) } : {}), ...(lessons.length ? { mains: Object.fromEntries(lessons) } : {}), madeAt: time(madeAt) };
  }));
  const edits = each(o.edits, ({ id, name, steps, without }): SubjectEdit | null => {
    const base = SUBJECTS.find((s) => s.id === id);
    if (!base) return null;
    const list = each(steps, (s): StepEdit | null => {
      const ours = base.steps.some((x) => x.id === s.id), named = isText(s.name);
      if (!isText(s.id) || !(ours || (named && /^new-\d{1,16}$/.test(s.id)))) return null;
      const more = atMost(MOST.lessons, listOf(s.more, isVideo));
      return { id: s.id, ...(named ? { name: (s.name as string).trim().slice(0, MAX_NAME) } : {}), ...(Array.isArray(s.main) ? { main: atMost(MOST.lessons, listOf(s.main, isVideo)) } : {}), ...(more.length ? { more } : {}) };
    }).filter((s, k, all) => all.findIndex((x) => x.id === s.id) === k).slice(0, MAX_STEPS);
    const out = listOf(without, isChannel).filter((x) => CHANNELS.some((c) => c.id === x && c.subjects.includes(base.id as ReadyId)));
    return { id: base.id as ReadyId, ...(isText(name) ? { name: name.trim().slice(0, MAX_NAME) } : {}), ...(list.length ? { steps: list } : {}), ...(out.length ? { without: out } : {}) };
  }).filter((e) => !isOriginal(e)); // one that changes nothing would wipe out what the person changed
  const known = [...SUBJECTS.map((s) => { const e = edits.find((x) => x.id === s.id); return e ? applyEdit(e) : s; }), ...mine.map(toSubject)];
  const isSubject = (x: unknown): x is SubjectId => known.some((k) => k.id === x);
  const s = isObject(o.settings) ? o.settings : {}, subjects = listOf(s.subjects, isSubject).slice(0, MAX_FOLLOWED), langs = listOf(s.langs, isLang);
  const read: Backup = {
    madeAt: isNumber(o.madeAt) ? time(o.madeAt) : 0,
    settings: { ...(subjects.length ? { subjects } : {}), ...(Array.isArray(s.focus) ? { focus: listOf(s.focus, isSubject).filter((x) => subjects.includes(x)).slice(0, MAX_FOCUS) } : {}), ...(langs.length ? { langs } : {}), ...(typeof s.shorts === 'boolean' ? { shorts: s.shorts } : {}), ...(typeof s.remind === 'boolean' ? { remind: s.remind } : {}), ...(typeof s.revise === 'boolean' ? { revise: s.revise } : {}), ...(Array.isArray(s.hidden) ? { hidden: atMost(MOST.hidden, listOf(s.hidden, isText)) } : {}) },
    paths: each(o.paths, (p) => {
      const about = known.find((x) => x.id === p.subject);
      if (!about) return null;
      const isStep = p.stepId === 'end' || about.steps.some((x) => x.id === p.stepId);
      const past = listOf(p.past, isText).filter((x) => about.steps.some((s) => s.id === x));
      const done = atMost(MOST.finished, listOf(p.done, isVideo)), covered = isObject(p.covered) ? Object.entries(p.covered).filter((x): x is [string, string] => isVideo(x[0]) && isVideo(x[1]) && done.includes(x[0])).slice(0, MOST.lessons) : [];
      return { subject: about.id, stepId: isStep ? (p.stepId as string) : about.steps[0]!.id, done, easy: p.easy === true, ...(isNumber(p.count) && p.count > 0 ? { count: Math.floor(p.count) } : {}), ...(past.length ? { past } : {}), ...(covered.length ? { covered: Object.fromEntries(covered) } : {}) };
    }),
    places: atMost(MOST.started, each(o.places, ({ id, at, when }) => (isVideo(id) && isNumber(at) && isNumber(when) ? { id, at, when: time(when) } : null)), (p) => p.when),
    history: atMost(MOST.history, each(o.history, ({ id, when, doneAt }) => (isVideo(id) && isNumber(when) ? { id, when: time(when), ...(isNumber(doneAt) ? { doneAt: time(doneAt) } : {}) } : null)), (w) => w.when),
    notes: atMost(MOST.notes, each(o.notes, ({ id, video, at, text: words, when }) => (isNote(id) && isVideo(video) && isNumber(at) && isWords(words) && isNumber(when) ? { id, video, at: Math.floor(at), text: words.trim().slice(0, MAX_NOTE), when: time(when) } : null)), (n) => n.when),
    revise: atMost(MOST.notes, each(o.revise, ({ id, line, times, due, when }): Revise | null => {
      if (!isVideo(id) || !isWords(line) || !isNumber(times) || !isNumber(when)) return null;
      const known = times >= KNOWN;
      return { id, line: line.trim().slice(0, MAX_NOTE), times: known ? KNOWN : Math.floor(times), ...(known ? {} : { due: isNumber(due) ? Math.min(due, latest(now)) : now }), when: time(when) };
    }), (r) => r.when),
    practice: atMost(MOST.practice, each(o.practice, ({ id, text: words, doneAt, when }) => (isText(id) && isSubject(id.split('|', 1)[0]) && id.includes('|') && isNumber(when) ? { id, ...(isWords(words) ? { text: words.trim().slice(0, MAX_NOTE) } : {}), ...(isNumber(doneAt) ? { doneAt: time(doneAt) } : {}), when: time(when) } : null)), (p) => p.when),
    saved: atMost(MOST.saved, each(o.saved, ({ id, when }) => (isVideo(id) && isNumber(when) ? { id, when: time(when) } : null)), (s) => s.when),
    removed: atMost(MOST.removed, listOf(o.removed, isVideo)),
    courses: atMost(MOST.courses, each(o.courses, ({ id, name, ids, madeAt }) => (typeof id === 'string' && isOwnId(id) && typeof name === 'string' && name.trim() && isNumber(madeAt) ? { id, name: name.trim().slice(0, MAX_NAME), ids: atMost(MOST.course, listOf(ids, isVideo)), madeAt: time(madeAt) } : null)), (c) => c.madeAt),
    topics: atMost(MOST.topics, each(o.topics, ({ id, text: words, words: sent, subjects: about, addedAt }) => {
      const list = listOf(about, isSubject);
      return isText(id) && isText(words) && isText(sent) && isNumber(addedAt) && list.length ? { id, text: words, words: sent, subjects: list, addedAt: time(addedAt) } : null;
    })),
    channels: channelsAtMost(each(o.channels, ({ id, choice, subject, subjects: many, lang, at }) => {
      const about = listOf(many ?? [subject], isSubject); // one subject in backups made before 26 December 2026
      return isChannel(id) && (choice === 'trusted' || choice === 'hidden') && about.length && isLang(lang) && isNumber(at) ? { id, choice, subjects: about, lang, at: time(at) } : null;
    }), atMost),
    found: atMost(MOST.found, each(o.found, ({ id, subject, lang }) => (isVideo(id) && isSubject(subject) && isLang(lang) ? { id, subject, lang } : null))),
    mine,
    edits,
  };
  return cut ? { ...read, cut } : read;
}

const both = <T,>(a: T[], b: T[]): T[] => [...new Set([...a, ...b])];
/** One entry for each ID. When both have it, `pick` decides. */
function join<T extends { id: string }>(here: T[], file: T[], pick: (here: T, file: T) => T): T[] {
  const all = new Map(here.map((x) => [x.id, x]));
  for (const x of file) { const mine = all.get(x.id); all.set(x.id, mine ? pick(mine, x) : x); }
  return [...all.values()];
}

const newest = <T extends { when: number }>(here: T, file: T): T => (file.when > here.when ? file : here);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** What on this device makes place for the file: names of subjects that both have, and the settings. The rest is only added. */
export async function replacedBy(store: Store, b: Backup): Promise<{ subjects: string[]; settings: boolean }> {
  const [mine, edits, settings] = await Promise.all([store.subjects(), store.edits(), store.settings()]);
  const own = mine.filter((s) => b.mine.some((x) => x.id === s.id && !same([x.name, x.steps, x.mains], [s.name, s.steps, s.mains])));
  const ours = edits.filter((e) => b.edits.some((x) => x.id === e.id && !same([x.name, x.steps, x.without], [e.name, e.steps, e.without])));
  return { subjects: [...own.map((s) => s.name), ...ours.map((e) => applyEdit(e).name)], settings: settings !== null && Object.entries(b.settings).some(([k, v]) => !same(v, settings[k as keyof Settings])) };
}
/** At most this many, or as many as were here already. What is here comes first. */
const fill = <T extends { id: string }>(all: T[], here: T[], most: number): T[] => { const isHere = new Set(here.map((x) => x.id)); return [...all.filter((x) => isHere.has(x.id)), ...all.filter((x) => !isHere.has(x.id))].slice(0, Math.max(most, here.length)); };

/** Adds a backup to what is on this device. Where both have the same subject or setting, that of the file is used: see `replacedBy`. */
export async function restoreBackup(store: Store, b: Backup): Promise<void> {
  const now = await makeBackup(store, 0), settings = await store.settings();
  const mine = join(now.mine, b.mine, (here, file) => ({ ...file, teachers: fill(join(file.teachers, here.teachers, (t) => t), here.teachers, MAX_TEACHERS) }));
  const edits = join(now.edits, b.edits, (_, file) => file);
  knowSubjects(mine, edits); // before the steps are compared
  const paths = both(now.paths.map((p) => p.subject), b.paths.map((p) => p.subject)).flatMap((id) => {
    const here = now.paths.find((p) => p.subject === id), file = b.paths.find((p) => p.subject === id);
    if (!here || !file) return here ?? file ?? [];
    const covered = { ...file.covered, ...here.covered };
    return { ...(stepIndex(here) > stepIndex(file) ? here : file), done: both(here.done, file.done), ...(Object.keys(covered).length ? { covered } : {}) };
  });
  const topics = join(now.topics, b.topics, (here) => here);
  const channels = join(now.channels, b.channels, (here, file) => (file.at > here.at ? file : here)), are = (list: ChannelChoice[], choice: ChannelChoice['choice']) => list.filter((c) => c.choice === choice);
  await store.writeAll({
    settings: settings && { ...settings, ...b.settings },
    paths,
    places: join(now.places, b.places, (here, file) => (file.when > here.when ? file : here)),
    history: join(now.history, b.history, (here, file) => { const doneAt = here.doneAt ?? file.doneAt; return { ...(file.when > here.when ? file : here), ...(doneAt ? { doneAt } : {}) }; }),
    notes: join(now.notes, b.notes, newest),
    revise: join(now.revise, b.revise, newest),
    practice: join(now.practice, b.practice, newest),
    saved: join(now.saved, b.saved, (here) => here),
    removed: both(now.removed, b.removed),
    courses: join(now.courses, b.courses, (here, file) => ({ ...file, ids: both(file.ids, here.ids) })),
    topics: topics.slice(0, Math.max(MAX_TOPICS, now.topics.length)), // each topic uses a search every day
    channels: [...fill(are(channels, 'trusted'), are(now.channels, 'trusted'), MAX_TRUSTED), ...are(channels, 'hidden')], // each of them is read twice a day
    found: join(now.found, b.found, (here) => here),
    mine,
    edits,
  }).catch((e: unknown) => { knowSubjects(now.mine, now.edits); throw e; }); // nothing was changed
}
