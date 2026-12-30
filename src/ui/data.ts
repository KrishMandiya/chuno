import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CHANNELS } from '../catalog/channels';
import { PRACTICE } from '../catalog/practice';
import { isChosen, isReady, placeByHand, searchedFor, subject, SUBJECTS } from '../catalog/subjects';
import { coursesInOrder } from '../courses/build';
import { moveTo } from '../courses/own';
import { buildFeed } from '../feed/build';
import { isWithout, offFeed, withChannels } from '../feed/channels';
import { allDone, currentStep, finish, goTo, isPast, jumpTo, keepPlace, mainsFor, NEED, newPath, nextStepId, notDone, stepIndex } from '../feed/path';
import { judge, SHORT_SECONDS } from '../feed/judge';
import { mayEnter, placeVideo } from '../feed/place';
import { isSameDay } from '../history/build';
import { MIN_SECONDS, type Places } from '../player/place';
import { makePlan } from '../plan/build';
import { answer, dueNow, firstTime, isDue } from '../revise/plan';
import type { Playlist, Saved, Store, TopicVideos } from '../store/db';
import { freeId } from '../store/ids';
import { focusOf, follow } from '../subjects/followed';
import { changeSteps, isOriginal, knowSubjects, originalName, type Shape, type StepChange } from '../subjects/edit';
import type { ChannelChoice, Chapter, Lang, Note, OwnCourse, OwnId, OwnSubject, PathState, Place, Plan, Practice, ReadyId, Revise, Settings, Step, SubjectEdit, SubjectId, Topic, Video, Watched } from '../types';

export interface Data {
  settings: Settings | null;
  videos: Map<string, Video>;
  paths: PathState[];
  /** Videos the person refused, one by one. */
  refused: Set<string>;
  /** Everything that no feed may show: refused videos, and videos of hidden channels. */
  removed: Set<string>;
  /** Channels the person trusts or hides. */
  channels: ChannelChoice[];
  /** Lessons YouTube no longer has. */
  lost: Set<string>;
  /** Those, and chosen lessons of hidden teachers: other main lessons take their place. */
  gone: Set<string>;
  places: Map<string, Place>;
  /** What was watched, without Shorts. */
  history: Map<string, Watched>;
  /** What the person wrote in videos, by the ID of the note. */
  notes: Map<string, Note>;
  /** What was learned, by the ID of the video. */
  revise: Map<string, Revise>;
  /** Tasks that were done or written anew, by subject and step. */
  practice: Map<string, Practice>;
  /** The last plan. It is over the next day. */
  plan: Plan | null;
  saved: Saved[];
  /** Goes up when the feed must be built again. Otherwise the feed stays still while scrolling. */
  version: number;
  topics: Topic[];
  playlists: Map<string, Playlist>;
  /** Courses the person made, newest first. */
  courses: OwnCourse[];
  /** Subjects the person made, oldest first. */
  mine: OwnSubject[];
  /** What the person changed in the ready-made subjects. */
  edits: SubjectEdit[];
  topicVideos: Map<string, TopicVideos>;
  /** The same as `version`, for Explore. */
  exploreVersion: number;
}
const ours = new Set(CHANNELS.map((c) => c.id));
const isOurs = (id: string) => ours.has(id);
/** What Undo puts back. */
interface Before extends Pick<Data, 'paths' | 'refused' | 'topics'> { lesson?: { course: string; id: string; at: number }; hidden?: string; place?: Place; watched?: { id: string; old?: Watched }; line?: { id: string; old?: Revise }; note?: Note; shape?: { id: SubjectId; shape: Shape; path: PathState } }
export interface Opened { subject: SubjectId; from: string }
export type AppData = NonNullable<ReturnType<typeof useAppData>>;

/** The step of a subject as it is saved, with what was finished there. */
const savedPath = (d: Data, id: SubjectId): PathState => d.paths.find((p) => p.subject === id) ?? newPath(id);
const finished = new WeakMap<PathState[], string[]>();
/** Was this video finished, in any subject? */
export const isDone = (d: Data, id: string): boolean => allDone(d.paths).has(id);
/** The step of a subject. A video counts as finished in every subject, because teachers and lessons can belong to more than one. */
export function pathOf(d: Data, id: SubjectId): PathState {
  let done = finished.get(d.paths);
  if (!done) finished.set(d.paths, done = [...allDone(d.paths)]);
  return { ...savedPath(d, id), done };
}

/** The main lessons of a step as the person sees them. */
export const lessonsShown = (d: Data, step: Step): string[] => mainsFor(step, d.settings!.langs, d.gone).filter((x) => !d.removed.has(x));

/** For videos that are not on this device yet, such as answers of a search. */
export const isHidden = (d: Data, channel: string) => d.channels.some((c) => c.id === channel && c.choice === 'hidden');

/** Main lessons of the current step: how many are done, and how many there are. Without main lessons, finished videos. */
export function progress(d: Data, id: SubjectId): { done: number; all: number } {
  const path = pathOf(d, id), step = currentStep(path);
  if (!step) return { done: 0, all: 0 };
  if (!step.main.length) return { done: Math.min(path.count ?? 0, NEED), all: NEED };
  const mains = lessonsShown(d, step);
  return { done: mains.filter((x) => isDone(d, x)).length, all: mains.length };
}

/** The video that was watched last and is not finished. */
export function unfinished(d: Data, shown: SubjectId[]): { v: Video; p: Place } | undefined {
  const { subjects } = d.settings!;
  return [...d.places.values()].sort((a, b) => b.when - a.when).flatMap((p) => { const v = d.videos.get(p.id); return v ? [{ v, p }] : []; })
    .find(({ v }) => (shown.includes(v.subject) || !subjects.includes(v.subject)) && !d.removed.has(v.id) && !isDone(d, v.id));
}

/** Lessons to revise today, in the subjects on the screen. Those without details wait until they are here. */
export const reviseNow = (d: Data, shown: SubjectId[], now: number): Revise[] => (d.settings!.revise === false ? [] : dueNow(d.revise.values(), now).filter((r) => { const v = d.videos.get(r.id); return v !== undefined && shown.includes(v.subject) && isDone(d, r.id); }));

/** The task of a step: the person's own words, ours, or a general one for a step the person made. */
export function practiceOf(d: Data, id: SubjectId, step: Step): { text: string; own: boolean; doneAt?: number } {
  const p = d.practice.get(`${id}|${step.id}`), ours = isReady(id) && !step.own ? PRACTICE[step.id] : undefined;
  return { text: p?.text ?? ours ?? `Use what you learned about ${step.name}. Make or do one small thing with it, and finish it.`, own: p?.text !== undefined, ...(p?.doneAt === undefined ? {} : { doneAt: p.doneAt }) };
}

const dayKey = (now: number) => new Date(now).toDateString();
/** Today's plan. That of another day is over. */
export const planNow = (d: Data, now: number): Plan | null => (d.plan?.day === dayKey(now) ? d.plan : null);
/** How far the plan is. A part of a long lesson is done when the person has watched up to its end. `next`: a video, or 'revise'. */
export function planState(d: Data, plan: Plan, now: number) {
  const items = plan.items.flatMap((item) => {
    const video = d.videos.get(item.id);
    if (!video) return [];
    const whole = item.from + item.part >= video.seconds;
    return [{ item, video, whole, done: isDone(d, item.id) || d.removed.has(item.id) || (!whole && (d.places.get(item.id)?.at ?? 0) >= item.from + item.part - 15) }];
  });
  const revised = !plan.revise.some((id) => isDue(d.revise.get(id), now) && isDone(d, id) && d.videos.has(id)), hasLines = plan.revise.length > 0;
  return {
    items, revised, all: items.length + (hasLines ? 1 : 0), done: items.filter((i) => i.done).length + (hasLines && revised ? 1 : 0),
    seconds: items.reduce((s, i) => s + i.item.part, 0) + plan.revise.length * 60, next: hasLines && !revised ? 'revise' : items.find((i) => !i.done)?.item.id,
  };
}

/** Finished videos that fit the current step and are neither main lessons nor in the place of one. Shorts do not count. */
export function othersDone(d: Data, id: SubjectId): number {
  const path = pathOf(d, id), step = currentStep(path), k = stepIndex(path);
  if (!step) return 0;
  const not = new Set([...lessonsShown(d, step), ...Object.values(path.covered ?? {})]);
  return path.done.filter((x) => { const v = d.videos.get(x); return v !== undefined && !not.has(x) && v.subject === id && v.seconds > SHORT_SECONDS && placeVideo(v) === k; }).length;
}
/** Main lessons that this finished video could cover. */
export function canCover(d: Data, v: Video): string[] {
  const path = pathOf(d, v.subject), step = currentStep(path);
  if (!step || v.seconds <= SHORT_SECONDS || !d.settings!.subjects.includes(v.subject) || !isDone(d, v.id) || coversOf(d, v.id)) return [];
  const mains = lessonsShown(d, step);
  return mains.includes(v.id) ? [] : mains.filter((x) => !isDone(d, x) && d.videos.has(x));
}
/** Does this video count in the place of a main lesson? */
export const coversOf = (d: Data, id: string): boolean => d.paths.some((p) => Object.values(p.covered ?? {}).includes(id));
/** The video that covers this lesson. */
export const coveredBy = (d: Data, id: string): string | undefined => d.paths.map((p) => p.covered?.[id]).find((x) => x);

/** What `progress` counts. */
export const unit = (d: Data, id: SubjectId) => (currentStep(pathOf(d, id))?.main.length === 0 ? 'videos' : 'main lessons');

function hideOff(d: Data): Data {
  const hidden = new Set(d.channels.filter((c) => c.choice === 'hidden').map((c) => c.id));
  const theirs = hidden.size || d.edits.some((e) => e.without) ? [...d.videos.values()].filter((v) => v.picked && (hidden.has(v.channelId) || (isWithout(d.edits, v.subject, v.channelId) && !isChosen(v.id)))).map((v) => v.id) : [];
  return { ...d, gone: theirs.length ? new Set([...d.lost, ...theirs]) : d.lost, removed: offFeed(d.refused, d.channels, [d.videos.values(), ...[...d.topicVideos.values()].map((t) => t.videos)], d.edits) };
}

/** Every video in its subject. */
const inSubjects = (d: Pick<Data, 'channels' | 'settings' | 'mine' | 'edits'>, videos: Iterable<Video>): Map<string, Video> => new Map(withChannels([...videos], d.channels, d.settings?.subjects ?? ['ai'], d.mine, d.edits).map((v) => [v.id, v]));

type Own = Pick<Data, 'settings' | 'paths' | 'refused' | 'places' | 'history' | 'notes' | 'revise' | 'practice' | 'plan' | 'saved' | 'topics' | 'courses' | 'channels' | 'mine' | 'edits'>;
/** Reads everything the person made or chose. */
async function loadOwn(store: Store, places: Places): Promise<Own> {
  const [saveds, paths, refused, placeMap, history, notes, revise, practice, plan, saved, topics, courses, channels, mine, edits] = await Promise.all([store.settings(), store.paths(), store.removed(), places.load(), store.history(), store.notesOf(), store.revise(), store.practice(), store.plan(), store.saved(), store.topics(), store.courses(), store.choices(), store.subjects(), store.edits()]);
  const subjects = saveds?.subjects.filter((id) => SUBJECTS.some((s) => s.id === id) || mine.some((s) => s.id === id)) ?? [];
  return { settings: saveds && { ...saveds, subjects }, paths, refused, places: placeMap, history: new Map(history.map((w) => [w.id, w])), notes: new Map(notes.map((n) => [n.id, n])), revise: new Map(revise.map((r) => [r.id, r])), practice: new Map(practice.map((p) => [p.id, p])), plan, saved, topics, courses, channels, mine, edits };
}
const inRow = <T,>(list: Iterable<T>, key: (x: T) => string): T[] => [...list].sort((a, b) => (key(a) < key(b) ? -1 : 1));
const idOf = (x: { id: string }) => x.id;
/** The same text for the same things, in whatever order they were read. */
const printOf = (o: Own): string => JSON.stringify([o.settings, o.plan, inRow(o.paths, (p) => p.subject), [...o.refused].sort(), ...[o.places.values(), o.history.values(), o.notes.values(), o.revise.values(), o.practice.values(), o.saved, o.topics, o.courses, o.channels, o.mine, o.edits].map((list) => inRow<{ id: string }>(list, idOf))]);

/** Reads everything that is saved on this device. */
async function loadAll(store: Store, places: Places): Promise<Data> {
  const [own, videos, lost, topicVideos, playlists] = await Promise.all([loadOwn(store, places), store.videos(), store.gone(), store.topicVideos(), store.playlists()]);
  knowSubjects(own.mine, own.edits);
  return hideOff({ ...own, removed: own.refused, videos: inSubjects(own, videos), lost, gone: lost, version: 0, playlists: new Map(playlists.map((p) => [p.id, p])), topicVideos: new Map(topicVideos.map((t) => [t.id, t])), exploreVersion: 0 });
}

/** Everything the screens show, and everything a person can do. Null while loading. */
export function useAppData(store: Store, places: Places, now: () => number) {
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState<{ why: unknown } | null>(null);
  if (failed) throw failed.why; // the screen with Save a backup takes over
  const latest = useRef<Data | null>(null);
  const before = useRef<Before | null>(null);

  const change = useCallback((patch: Partial<Data>, rebuild = false) => {
    const d = latest.current!;
    const next = { ...d, ...patch, version: d.version + (rebuild ? 1 : 0) };
    latest.current = patch.refused || patch.channels || patch.videos || patch.topicVideos || patch.lost ? hideOff(next) : next;
    setData(latest.current);
  }, []);

  useEffect(() => {
    let stopped = false;
    void loadAll(store, places).then((loaded) => { if (!stopped) { latest.current = loaded; setData(loaded); } }, (why: unknown) => { if (!stopped) setFailed({ why }); });
    return () => { stopped = true; };
  }, [store, places]);

  const actions = useMemo(() => {
    const d = () => latest.current!;
    const keep = (more: Pick<Before, 'lesson' | 'hidden' | 'place' | 'watched' | 'line' | 'note' | 'shape'> = {}) => { before.current = { paths: d().paths, refused: d().refused, topics: d().topics, ...more }; };
    const saveCourse = (c: OwnCourse) => {
      void store.saveCourse(c);
      change({ courses: d().courses.some((x) => x.id === c.id) ? d().courses.map((x) => (x.id === c.id ? c : x)) : [c, ...d().courses] });
    };
    const courseOf = (id: string) => d().courses.find((c) => c.id === id);
    /** Chosen since the app was opened. An update can read the saved list just before they were in it. */
    const lately = new Map<string, Video>();
    /** Keeps the details of videos that were chosen, so their place, Save and refreshing work. */
    const keepVideos = (list: Video[]) => {
      const fresh = [...inSubjects(d(), list.filter((v) => !d().videos.has(v.id))).values()];
      if (!fresh.length) return;
      void store.putVideos(fresh);
      for (const v of fresh) lately.set(v.id, v);
      for (const v of fresh) if (v.found) void store.saveFound({ id: v.id, subject: v.subject, lang: v.lang });
      change({ videos: new Map([...d().videos, ...fresh.map((v) => [v.id, v] as const)]) });
    };
    const takeOut = (course: string, id: string) => {
      const c = courseOf(course), at = c?.ids.indexOf(id) ?? -1;
      if (!c || at < 0) return undefined;
      saveCourse({ ...c, ids: c.ids.filter((x) => x !== id) });
      return { course, id, at };
    };
    const saveHidden = (hidden: string[]) => { const settings = { ...d().settings!, hidden }; void store.saveSettings(settings); change({ settings }); };
    const savePath = (p: PathState, rebuild: boolean) => {
      void store.savePath(p);
      change({ paths: [...d().paths.filter((x) => x.subject !== p.subject), p] }, rebuild);
    };
    const withoutPlace = (id: string) => { places.forget(id); const next = new Map(d().places); next.delete(id); change({ places: next }); };
    const saveWatched = (w: Watched) => { void store.saveWatched(w); change({ history: new Map(d().history).set(w.id, w) }); };
    const saveNote = (n: Note) => { void store.saveNoteOf(n); change({ notes: new Map(d().notes).set(n.id, n) }); };
    const saveLine = (r: Revise) => { void store.saveRevise(r); change({ revise: new Map(d().revise).set(r.id, r) }); };
    const deleteLine = (id: string) => { void store.deleteRevise(id); const revise = new Map(d().revise); revise.delete(id); change({ revise }); };
    const savePractice = (p: Practice) => { void store.savePractice(p); change({ practice: new Map(d().practice).set(p.id, p) }); };
    const forgetWatched = (id: string) => { void store.forgetWatched(id); const history = new Map(d().history); history.delete(id); change({ history }); };
    /** Called every few seconds while a video plays, so it only writes when something is new. */
    const watched = (id: string) => {
      const old = d().history.get(id), at = now();
      if (old && isSameDay(old.when, at) && ![...d().history.values()].some((w) => w.when > old.when)) return;
      saveWatched({ ...old, id, when: at });
    };
    const refuse = (id: string) => { void store.remove(id); withoutPlace(id); change({ refused: new Set([...d().refused, id]) }); };
    /** Teachers that a person chose. Ours are always known. */
    const chosenTeachers = (x: Pick<Data, 'channels' | 'mine'>) => new Set([...x.channels.filter((c) => c.choice === 'trusted').map((c) => c.id), ...x.mine.flatMap((s) => s.teachers.map((t) => t.id))]);
    /**
     * After a change of subjects, teachers or channels: every video goes to its subject. The videos of a teacher who left
     * leave the phone; those the person chose stay, as found videos. `open` is the video on the screen, which must stay.
     */
    const settle = (patch: Partial<Data>, open?: string, rebuild = true) => {
      const next = { ...d(), ...patch }, now = chosenTeachers(next), left = [...chosenTeachers(d())].filter((id) => !now.has(id) && !isOurs(id));
      const videos = new Map(next.videos);
      if (left.length) {
        const chosen = new Set([...d().saved.map((s) => s.id), ...d().places.keys(), ...d().history.keys(), ...d().revise.keys(), ...[...d().notes.values()].map((n) => n.video), ...d().courses.flatMap((c) => c.ids), ...(open ? [open] : [])]);
        const stay: Video[] = [];
        for (const v of videos.values()) {
          if (!left.includes(v.channelId) || (v.picked && !isChosen(v.id))) continue;
          videos.delete(v.id);
          lately.delete(v.id);
          if (chosen.has(v.id) || isChosen(v.id)) stay.push({ ...v, found: true });
        }
        const kept = [...inSubjects(next, stay).values()];
        for (const v of kept) { videos.set(v.id, v); lately.set(v.id, v); void store.saveFound({ id: v.id, subject: v.subject, lang: v.lang }); }
        void store.deleteChannelVideos(left, new Set([...videos.keys(), ...chosen])); // also what an update has just saved
        void store.putVideos(kept);
        for (const id of left) void store.deleteChannelState(id); // choosing it again reads everything again
      }
      change({ ...patch, videos: inSubjects(next, videos.values()) }, rebuild);
    };
    const saveChoice = (c: ChannelChoice, open?: string) => {
      void store.saveChoice(c);
      settle({ channels: [c, ...d().channels.filter((x) => x.id !== c.id)] }, open);
    };
    const saveMine = (s: OwnSubject) => {
      const mine = d().mine.some((x) => x.id === s.id) ? d().mine.map((x) => (x.id === s.id ? s : x)) : [...d().mine, s];
      knowSubjects(mine, d().edits); // first, so that what cannot be used is never saved
      void store.saveSubject(s);
      return mine;
    };
    const saveEdit = (e: SubjectEdit) => {
      const others = d().edits.filter((x) => x.id !== e.id), edits = isOriginal(e) ? others : [...others, e];
      knowSubjects(d().mine, edits);
      void (isOriginal(e) ? store.deleteEdit(e.id) : store.saveEdit(e));
      return edits;
    };
    const shapeOf = (id: SubjectId): Shape => (isReady(id) ? { edit: d().edits.find((e) => e.id === id) ?? { id } } : { own: d().mine.find((s) => s.id === id)! });
    /** Saves a changed subject, and keeps the person's place in it. */
    const saveShape = (id: SubjectId, next: Shape, renamed?: { from: string; to: string }) => {
      const old = savedPath(d(), id), before = subject(id).steps.map((s) => (s.id === renamed?.from ? { ...s, id: renamed.to } : s));
      const named = (x: string) => (x === renamed?.from ? renamed.to : x), path = { ...old, stepId: named(old.stepId), ...(old.past ? { past: old.past.map(named) } : {}) };
      const patch = next.own ? { mine: saveMine(next.own) } : { edits: saveEdit(next.edit!) };
      const kept = keepPlace(path, before, subject(id).steps);
      if (JSON.stringify(kept) !== JSON.stringify(old)) savePath(kept, false);
      const task = renamed && renamed.from !== renamed.to && d().practice.get(`${id}|${renamed.from}`);
      if (task) { void store.deletePractice(task.id); const practice = new Map(d().practice); practice.delete(task.id); change({ practice }); savePractice({ ...task, id: `${id}|${renamed.to}` }); }
      settle(patch);
    };

    /** Would this video be new in a step the person made? Also one of a teacher, when its title did not show that it belongs here. */
    const isNewIn = (id: SubjectId, stepId: string, v: Video): boolean => {
      const { steps } = subject(id), step = steps.find((x) => x.id === stepId), here = d().videos.get(v.id);
      if (!step?.own || searchedFor(v.id) || placeByHand(v.id) || d().removed.has(v.id) || isHidden(d(), v.channelId) || isWithout(d().edits, id, v.channelId) || isDone(d(), v.id)) return false;
      return !(here?.subject === id && mayEnter(here, step) && judge(here).ok && steps[placeVideo(here)] === step);
    };

    const readAgain = async () => {
      before.current = null;
      const { version, exploreVersion } = d();
      latest.current = { ...(await loadAll(store, places)), version: version + 1, exploreVersion: exploreVersion + 1 };
      setData(latest.current);
    };

    return {
      /** The newest data, also inside a function that was made earlier. */
      current: d,
      /** Returns the finished step when a new one opened. */
      done(id: string): Opened | null {
        const v = d().videos.get(id);
        if (!v) return null;
        keep({ place: d().places.get(id), watched: { id, old: d().history.get(id) }, line: { id, old: d().revise.get(id) } });
        saveWatched({ id, when: now(), doneAt: now() });
        const path = pathOf(d(), v.subject), own = savedPath(d(), v.subject).done;
        const r = finish(path, id, d().removed, d().settings!.langs, d().gone, placeVideo(v) === stepIndex(path));
        withoutPlace(id);
        savePath({ ...r.path, done: own.includes(id) ? own : [...own, id] }, r.opened);
        return r.opened && d().settings!.subjects.includes(v.subject) ? { subject: v.subject, from: currentStep(path)!.name } : null;
      },
      /** Takes back Done, at any time. Returns the step to go back to, when this was a main lesson of a step that is over. */
      notDone(id: string): { subject: SubjectId; stepId: string; name: string } | null {
        const v = d().videos.get(id), old = d().history.get(id);
        if (!isDone(d(), id)) return null;
        keep({ watched: { id, old } });
        const over = d().settings!.subjects.flatMap((s) => { const path = pathOf(d(), s); return subject(s).steps.filter((x) => isPast(path, x.id) && lessonsShown(d(), x).includes(id)).map((x) => ({ subject: s, stepId: x.id, name: x.name })); })[0] ?? null;
        for (const p of d().paths) if (p.done.includes(id)) savePath(notDone(p, id, v !== undefined && v.subject === p.subject && !currentStep(p)?.main.length && placeVideo(v) === stepIndex(p)), true);
        if (old?.doneAt) saveWatched({ id, when: old.when });
        return over;
      },
      /** This finished video counts in the place of a main lesson. Returns the finished step when a new one opened. */
      cover(video: string, lesson: string): Opened | null {
        const id = d().videos.get(video)!.subject, path = pathOf(d(), id), own = savedPath(d(), id).done;
        keep();
        const r = finish(path, lesson, d().removed, d().settings!.langs, d().gone);
        savePath({ ...r.path, done: own.includes(lesson) ? own : [...own, lesson], covered: { ...r.path.covered, [lesson]: video } }, r.opened);
        return r.opened ? { subject: id, from: currentStep(path)!.name } : null;
      },
      /** A Short that was watched or passed. It does not come back, and there is nothing to undo. */
      seen(id: string) {
        const v = d().videos.get(id);
        if (!v) return;
        const p = savedPath(d(), v.subject);
        if (!p.done.includes(id)) savePath({ ...p, done: [...p.done, id] }, false);
      },
      /** Inside an own course the video also leaves that course. */
      notUseful(id: string, course?: string) { keep({ place: d().places.get(id) }); const lesson = course && takeOut(course, id); if (lesson) before.current!.lesson = lesson; refuse(id); },
      cannotPlay(id: string) { before.current = null; refuse(id); },
      tooHard(id: string) {
        const v = d().videos.get(id);
        if (!v) return;
        keep({ place: d().places.get(id) });
        refuse(id);
        savePath({ ...savedPath(d(), v.subject), easy: true }, true);
      },
      showAll(id: SubjectId) { keep(); savePath({ ...savedPath(d(), id), easy: false }, true); },
      skip(id: SubjectId) { keep(); const p = savedPath(d(), id); savePath(goTo(p, nextStepId(p)), true); },
      jump(id: SubjectId, stepId: string) { keep(); savePath(jumpTo(savedPath(d(), id), stepId), true); },
      undo() {
        const old = before.current;
        if (!old) return;
        before.current = null;
        if (old.shape) {
          const { id, shape, path } = old.shape, patch = shape.own ? { mine: saveMine(shape.own) } : { edits: saveEdit(shape.edit!) };
          savePath({ ...path, done: savedPath(d(), id).done }, false);
          return settle(patch);
        }
        for (const id of d().refused) if (!old.refused.has(id)) void store.restore(id);
        const paths = d().paths.map((p) => old.paths.find((x) => x.subject === p.subject) ?? newPath(p.subject));
        paths.forEach((p) => void store.savePath(p));
        const moved = paths.some((p, i) => p.stepId !== d().paths[i]!.stepId || p.easy !== d().paths[i]!.easy);
        const c = old.lesson && courseOf(old.lesson.course);
        if (c && !c.ids.includes(old.lesson!.id)) saveCourse({ ...c, ids: c.ids.toSpliced(old.lesson!.at, 0, old.lesson!.id) });
        if (old.hidden) saveHidden((d().settings!.hidden ?? []).filter((x) => x !== old.hidden));
        for (const t of old.topics) if (!d().topics.includes(t)) void store.saveTopic(t);
        const { place, watched: seen, line } = old;
        if (line) { if (line.old) saveLine(line.old); else if (d().revise.has(line.id)) deleteLine(line.id); }
        if (old.note) saveNote(old.note);
        if (seen) { if (seen.old) saveWatched(seen.old); else forgetWatched(seen.id); }
        if (place) places.restore(place);
        change({ ...(place ? { places: new Map(d().places).set(place.id, place) } : {}), paths, refused: old.refused, topics: old.topics, exploreVersion: d().exploreVersion + (old.topics === d().topics ? 0 : 1) }, moved);
      },
      remember(id: string, at: number) {
        const v = d().videos.get(id);
        if (!v) return;
        if (at >= MIN_SECONDS) watched(id);
        const place = places.remember(id, at, v.seconds);
        const next = new Map(d().places);
        if (place) next.set(id, place); else next.delete(id);
        change({ places: next });
      },
      /** Takes a video out of History. What was finished, and where it stopped, stays. */
      forgetWatched(id: string) { keep({ watched: { id, old: d().history.get(id) } }); forgetWatched(id); },
      clearHistory() { before.current = null; void store.clearHistory(); change({ history: new Map() }); },
      /** A new note, or with `id` a changed one. */
      writeNote({ id, video, at, text }: { id?: Note['id']; video: string; at: number; text: string }) { saveNote({ id: id ?? freeId('note-', now(), [...d().notes.keys()]), video, at, text, when: now() }); },
      deleteNote(id: Note['id']) {
        const note = d().notes.get(id);
        if (!note) return;
        keep({ note });
        void store.deleteNoteOf(id);
        const notes = new Map(d().notes);
        notes.delete(id);
        change({ notes });
      },
      /** The line about a lesson that was just finished. Undo of Done takes it back too. */
      learned(id: string, line: string) { saveLine(firstTime(id, line, now())); },
      changeLine(id: string, line: string) { const r = d().revise.get(id); if (r) saveLine({ ...r, line, when: now() }); },
      deleteLine(id: string) { keep({ line: { id, old: d().revise.get(id) } }); deleteLine(id); },
      answerLine(id: string, remembered: boolean): Revise | undefined {
        const old = d().revise.get(id);
        if (!old) return undefined;
        keep({ line: { id, old } });
        const next = answer(old, remembered, now());
        saveLine(next);
        return next;
      },
      tickPractice(id: SubjectId, stepId: string, done: boolean) {
        const key = `${id}|${stepId}`, { doneAt: _, ...rest } = d().practice.get(key) ?? { id: key };
        savePractice({ ...rest, ...(done ? { doneAt: now() } : {}), when: now() });
      },
      /** The person's own task. Without words ours comes back. */
      writePractice(id: SubjectId, stepId: string, text: string | undefined) {
        const key = `${id}|${stepId}`, { text: _, ...rest } = d().practice.get(key) ?? { id: key };
        savePractice({ ...rest, ...(text ? { text } : {}), when: now() });
      },
      /** What fits into this time: due lessons, the started video, then the feed from its top. Returns false when there is nothing. */
      makePlan(minutes: number): boolean {
        const x = d(), { subjects, langs } = x.settings!, before = unfinished(x, subjects)?.v;
        const feed = buildFeed({ videos: [...x.videos.values()], paths: subjects.map((s) => pathOf(x, s)), removed: x.removed, langs, gone: x.gone, day: dayKey(now()), focus: focusOf(x.settings!), courses: coursesInOrder(x.playlists, x.videos) });
        const list = [...(before ? [before] : []), ...feed.filter((i) => i.why !== 'next' && i.video.id !== before?.id).map((i) => i.video)];
        const made = makePlan(minutes, list.map((v) => { const from = x.places.get(v.id)?.at ?? 0; return { id: v.id, from, left: v.seconds - from }; }), reviseNow(x, subjects, now()).map((r) => r.id));
        if (!made.items.length && !made.revise.length) return false;
        const plan: Plan = { id: 'today', day: dayKey(now()), ...made };
        void store.savePlan(plan);
        change({ plan });
        return true;
      },
      forgetPlan() { void store.forgetPlan(); change({ plan: null }); },
      toggleSaved(id: string) {
        const has = d().saved.some((s) => s.id === id);
        const when = now();
        void (has ? store.unsave(id) : store.save(id, when));
        change({ saved: has ? d().saved.filter((s) => s.id !== id) : [{ id, when }, ...d().saved] });
      },
      addTopic(t: Topic) {
        before.current = null;
        void store.saveTopic(t);
        change({ topics: [...d().topics.filter((x) => x.id !== t.id), t], exploreVersion: d().exploreVersion + 1 });
      },
      removeTopic(id: string) {
        keep();
        void store.deleteTopic(id);
        const topicVideos = new Map(d().topicVideos);
        topicVideos.delete(id);
        change({ topics: d().topics.filter((t) => t.id !== id), topicVideos, exploreVersion: d().exploreVersion + 1 });
      },
      async reloadTopicVideos() {
        const list = await store.topicVideos();
        change({ topicVideos: new Map(list.map((t) => [t.id, t])), exploreVersion: d().exploreVersion + 1 });
      },
      /** Keeps a video from a YouTube search when it is opened, so its place and Save work. */
      keep(v: Video) {
        keepVideos([v]);
      },
      makeCourse(name: string, videos: Video[] = []): OwnCourse {
        keepVideos(videos);
        const madeAt = Math.max(now(), ...d().courses.map((c) => c.madeAt + 1)); // the newest stays first
        const c: OwnCourse = { id: freeId('own-', madeAt, d().courses.map((x) => x.id)), name: name.trim(), ids: videos.map((v) => v.id), madeAt };
        saveCourse(c);
        return c;
      },
      renameCourse(id: string, name: string) { const c = courseOf(id); if (c && name.trim() && name.trim() !== c.name) saveCourse({ ...c, name: name.trim() }); },
      /** Adds the ones that are not in the course yet, at its end. */
      addLessons(id: string, videos: Video[]) {
        const c = courseOf(id);
        if (!c) return;
        keepVideos(videos);
        saveCourse({ ...c, ids: [...new Set([...c.ids, ...videos.map((v) => v.id)])] });
      },
      removeLesson(course: string, id: string) { keep({ lesson: takeOut(course, id) }); },
      moveLesson(course: string, id: string, to: number) { const c = courseOf(course); if (c) saveCourse({ ...c, ids: moveTo(c.ids, id, to) }); },
      reverseCourse(id: string) { const c = courseOf(id); if (c) saveCourse({ ...c, ids: [...c.ids].reverse() }); },
      deleteCourse(id: string) { before.current = null; void store.deleteCourse(id); change({ courses: d().courses.filter((c) => c.id !== id) }); },
      /** One channel can teach several subjects. */
      trustChannel(v: Pick<Video, 'channelId' | 'lang'>, subjects: SubjectId[]) { saveChoice({ id: v.channelId, choice: 'trusted', subjects, lang: v.lang, at: now() }); },
      hideChannel(v: Pick<Video, 'channelId' | 'subject' | 'lang'> & { id?: string }) { saveChoice({ id: v.channelId, choice: 'hidden', subjects: [v.subject], lang: v.lang, at: now() }, v.id); },
      /** Stop trusting, or Show again. `open` is the video on the screen, which must stay. */
      forgetChannel(id: string, open?: string) {
        void store.deleteChoice(id);
        settle({ channels: d().channels.filter((c) => c.id !== id) }, open);
      },

      /** Returns false when 5 subjects are followed already. Then it is saved, but not followed. */
      addSubject(o: Omit<OwnSubject, 'id' | 'madeAt'>): { id: OwnId; followed: boolean } {
        const madeAt = Math.max(now(), ...d().mine.map((s) => s.madeAt + 1)), id: OwnId = freeId('my-', madeAt, d().mine.map((s) => s.id));
        const mine = saveMine({ ...o, id, madeAt }), settings = follow(d().settings!, id, true);
        void store.saveSettings(settings);
        settle({ mine, settings });
        return { id, followed: settings.subjects.includes(id) };
      },
      /** An empty name is not kept. A ready-made subject then has its own name again. */
      renameSubject(id: SubjectId, text: string) {
        const name = text.trim().replace(/\s+/g, ' '), shape = shapeOf(id);
        if (name === subject(id).name || (!name && shape.own)) return;
        before.current = null;
        if (shape.own) return saveShape(id, { own: { ...shape.own, name } });
        const { name: _, ...rest } = shape.edit!;
        saveShape(id, { edit: name && name !== originalName(id) ? { ...rest, name } : rest });
      },
      /** Adds, moves, renames or removes a step, or changes its lessons. Undo brings back a removed step. */
      changeSteps(id: SubjectId, what: StepChange) {
        const shape = shapeOf(id);
        const r = changeSteps(shape, what, freeId('new-', now(), (shape.edit?.steps ?? []).map((s) => s.id)));
        before.current = null;
        if ('remove' in what) keep({ shape: { id, shape, path: savedPath(d(), id) } });
        saveShape(id, r.shape, r.renamed);
        return r.renamed?.to;
      },
      /** Main lessons of a step, in the person's order. The videos are kept on this device. */
      setLessons(id: SubjectId, stepId: string, main: string[] | undefined, added: Video[] = []) {
        before.current = null;
        keepVideos(added);
        saveShape(id, changeSteps(shapeOf(id), { lessons: stepId, main }, '').shape);
      },
      /** An own subject without own steps goes from easy to hard. */
      sortByLevel(id: OwnId) { const { own } = shapeOf(id); if (own) saveShape(id, { own: { ...own, steps: [] } }); },
      /** Everything as it was made for everybody. What was finished stays finished. */
      resetSubject(id: ReadyId) { before.current = null; saveShape(id, { edit: { id } }); },
      setTeachers(id: SubjectId, on: { id: string; lang: Lang }[], off: string[]) {
        before.current = null;
        const { own, edit } = shapeOf(id);
        if (own) return saveShape(id, { own: { ...own, teachers: on } });
        const ours = (x: string) => CHANNELS.some((c) => c.id === x && c.subjects.includes(id as ReadyId));
        const without = off.filter(ours), { without: _, ...rest } = edit!;
        // Other teachers are trusted for this subject, as with the Trust button.
        const trusted = new Map(d().channels.map((c) => [c.id, c]));
        for (const t of on) {
          const c = trusted.get(t.id);
          if (ours(t.id) || (c?.choice === 'trusted' && c.subjects.includes(id))) continue;
          trusted.set(t.id, { id: t.id, choice: 'trusted', subjects: [...(c?.choice === 'trusted' ? c.subjects : []), id], lang: t.lang, at: now() });
        }
        for (const x of off) {
          const c = trusted.get(x);
          if (c?.choice !== 'trusted' || !c.subjects.includes(id)) continue;
          const left = c.subjects.filter((s) => s !== id);
          if (left.length) trusted.set(x, { ...c, subjects: left }); else trusted.delete(x);
        }
        for (const c of d().channels) if (!trusted.has(c.id)) void store.deleteChoice(c.id);
        for (const c of trusted.values()) if (!d().channels.includes(c)) void store.saveChoice(c);
        settle({ channels: [...trusted.values()].sort((a, b) => b.at - a.at), edits: saveEdit(without.length ? { ...rest, without } : rest) });
      },
      isNewIn,
      /** Videos that were searched for a step the person made. `calm`: they come at the end of the feed, which stays as it is. Returns how many. */
      addToStep(id: SubjectId, stepId: string, videos: Video[], calm = false): number {
        const step = subject(id).steps.find((x) => x.id === stepId), fresh = videos.filter((v) => isNewIn(id, stepId, v));
        if (!step || !fresh.length) return 0;
        keepVideos(fresh);
        const { shape } = changeSteps(shapeOf(id), { more: stepId, ids: [...step.more, ...fresh.map((v) => v.id)] }, '');
        settle(shape.own ? { mine: saveMine(shape.own) } : { edits: saveEdit(shape.edit!) }, undefined, !calm);
        return fresh.length;
      },
      /** Turned off: it leaves Home. Its changes and what was finished stay, so it can come back. */
      removeSubject(id: SubjectId) { before.current = null; const settings = follow(d().settings!, id, false); void store.saveSettings(settings); settle({ settings }); },
      /** Returns false when there are 5 already. */
      followSubject(id: SubjectId): boolean { before.current = null; const settings = follow(d().settings!, id, true); void store.saveSettings(settings); settle({ settings }); return settings.subjects.includes(id); },
      /** Deletes an own subject for good. What was finished and saved stays. */
      async deleteSubject(id: OwnId) {
        const settings = follow(d().settings!, id, false), home = settings.subjects[0] ?? 'ai';
        before.current = null;
        const { done } = savedPath(d(), id), to = savedPath(d(), home);
        void store.savePath({ ...to, done: [...new Set([...to.done, ...done])] });
        void store.deletePath(id);
        void store.deleteSubject(id);
        void store.saveSettings(settings);
        const without = (list: SubjectId[]) => list.filter((s) => s !== id);
        for (const c of d().channels) if (c.subjects.includes(id)) void (without(c.subjects).length ? store.saveChoice({ ...c, subjects: without(c.subjects) }) : store.deleteChoice(c.id));
        for (const t of d().topics) if (t.subjects.includes(id)) void (without(t.subjects).length ? store.saveTopic({ ...t, subjects: without(t.subjects) }) : store.deleteTopic(t.id));
        const mine = d().mine.filter((s) => s.id !== id);
        knowSubjects(mine, d().edits);
        settle({
          mine, settings, exploreVersion: d().exploreVersion + 1,
          paths: [...d().paths.filter((p) => p.subject !== id && p.subject !== home), { ...to, done: [...new Set([...to.done, ...done])] }],
          channels: d().channels.map((c) => ({ ...c, subjects: without(c.subjects) })).filter((c) => c.subjects.length),
          topics: d().topics.map((t) => ({ ...t, subjects: without(t.subjects) })).filter((t) => t.subjects.length),
        });
        for (const f of await store.found()) if (f.subject === id) await store.saveFound({ ...f, subject: home });
      },
      hideCourse(id: string) { keep({ hidden: id }); saveHidden([...new Set([...(d().settings!.hidden ?? []), id])]); },
      showHidden() { saveHidden([]); },
      /** Topics for a video that was saved before the app read them. */
      setChapters(id: string, chapters: Chapter[]) {
        const v = d().videos.get(id);
        if (!v) return;
        const next = { ...v, chapters };
        void store.putVideos([next]);
        change({ videos: new Map(d().videos).set(id, next) });
      },
      async saveSettings(settings: Settings) {
        // First on the screen, so that a second quick tap builds on the first one.
        if (settings.subjects.join() === d().settings?.subjects.join()) change({ settings }, true); else settle({ settings });
        await store.saveSettings(settings);
      },
      /** After restoring a backup: everything is read again. */
      readAgain,
      /** Chuno can be open twice, in a tab and as an app. What was done in the other window is read when this one is used again. */
      async refresh() { if (printOf(await loadOwn(store, places)) !== printOf(d())) await readAgain(); },
      /** After an update. The feed is only built again when that does not disturb reading. */
      async reload(mayRebuild: () => boolean) {
        const [videos, lost, playlists] = await Promise.all([store.videos(), store.gone(), store.playlists()]);
        const have = new Set(videos.map((v) => v.id));
        videos.push(...[...lately.values()].filter((v) => !have.has(v.id)));
        const first = d().videos.size === 0 && videos.length > 0;
        change({ videos: inSubjects(d(), videos), lost, playlists: new Map(playlists.map((p) => [p.id, p])) }, first || mayRebuild());
      },
    };
  }, [store, places, change, now]);

  return data && { data, ...actions };
}
