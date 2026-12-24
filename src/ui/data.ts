import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CHANNELS } from '../catalog/channels';
import { isReady, setOwnSubjects, SUBJECTS } from '../catalog/subjects';
import { moveTo } from '../courses/own';
import { offFeed, withChannels } from '../feed/channels';
import { currentStep, finish, goTo, mainsFor, NEED, newPath, nextStepId, stepIndex } from '../feed/path';
import { placeVideo } from '../feed/place';
import type { Places } from '../player/place';
import type { Playlist, Saved, Store, TopicVideos } from '../store/db';
import { follow } from '../subjects/followed';
import { movedStep, toSubject } from '../subjects/own';
import type { ChannelChoice, Chapter, OwnCourse, OwnId, OwnSubject, PathState, Place, Settings, SubjectId, Topic, Video } from '../types';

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
  saved: Saved[];
  /** Goes up when the feed must be built again. Otherwise the feed stays still while scrolling. */
  version: number;
  topics: Topic[];
  playlists: Map<string, Playlist>;
  /** Courses the person made, newest first. */
  courses: OwnCourse[];
  /** Subjects the person made, oldest first. */
  mine: OwnSubject[];
  topicVideos: Map<string, TopicVideos>;
  /** The same as `version`, for Explore. */
  exploreVersion: number;
}
const ours = new Set(CHANNELS.map((c) => c.id));
const isOurs = (id: string) => ours.has(id);
/** What Undo puts back. */
interface Before extends Pick<Data, 'paths' | 'refused' | 'topics'> { lesson?: { course: string; id: string; at: number }; hidden?: string; place?: Place }
export interface Opened { subject: SubjectId; from: string }
export type AppData = NonNullable<ReturnType<typeof useAppData>>;

/** The step of a subject as it is saved, with what was finished there. */
const savedPath = (d: Data, id: SubjectId): PathState => d.paths.find((p) => p.subject === id) ?? newPath(id);
const finished = new WeakMap<PathState[], string[]>();
/** The step of a subject. A video counts as finished in every subject, because teachers and lessons can belong to more than one. */
export function pathOf(d: Data, id: SubjectId): PathState {
  let done = finished.get(d.paths);
  if (!done) finished.set(d.paths, done = [...new Set(d.paths.flatMap((p) => p.done))]);
  return { ...savedPath(d, id), done };
}

/** For videos that are not on this device yet, such as answers of a search. */
export const isHidden = (d: Data, channel: string) => d.channels.some((c) => c.id === channel && c.choice === 'hidden');

/** Main lessons of the current step: how many are done, and how many there are. In an own subject, finished videos. */
export function progress(d: Data, id: SubjectId): { done: number; all: number } {
  const path = pathOf(d, id), step = currentStep(path);
  if (!step) return { done: 0, all: 0 };
  if (!isReady(id)) return { done: Math.min(path.count ?? 0, NEED), all: NEED };
  const mains = mainsFor(step, d.settings?.langs ?? [], d.gone).filter((x) => !d.removed.has(x));
  return { done: mains.filter((x) => path.done.includes(x)).length, all: mains.length };
}

/** What `progress` counts. */
export const unit = (id: SubjectId) => (isReady(id) ? 'main lessons' : 'videos');

function hideOff(d: Data): Data {
  const hidden = new Set(d.channels.filter((c) => c.choice === 'hidden').map((c) => c.id));
  const theirs = hidden.size ? [...d.videos.values()].filter((v) => v.picked && hidden.has(v.channelId)).map((v) => v.id) : [];
  return { ...d, gone: theirs.length ? new Set([...d.lost, ...theirs]) : d.lost, removed: offFeed(d.refused, d.channels, [d.videos.values(), ...[...d.topicVideos.values()].map((t) => t.videos)]) };
}

/** Every video in its subject. */
const inSubjects = (d: Pick<Data, 'channels' | 'settings' | 'mine'>, videos: Iterable<Video>): Map<string, Video> => new Map(withChannels([...videos], d.channels, d.settings?.subjects ?? ['ai'], d.mine).map((v) => [v.id, v]));

type Own = Pick<Data, 'settings' | 'paths' | 'refused' | 'places' | 'saved' | 'topics' | 'courses' | 'channels' | 'mine'>;
/** Reads everything the person made or chose. */
async function loadOwn(store: Store, places: Places): Promise<Own> {
  const [saveds, paths, refused, placeMap, saved, topics, courses, channels, mine] = await Promise.all([store.settings(), store.paths(), store.removed(), places.load(), store.saved(), store.topics(), store.courses(), store.choices(), store.subjects()]);
  const subjects = saveds?.subjects.filter((id) => SUBJECTS.some((s) => s.id === id) || mine.some((s) => s.id === id)) ?? [];
  return { settings: saveds && { ...saveds, subjects: subjects.length ? subjects : ['ai'] }, paths, refused, places: placeMap, saved, topics, courses, channels, mine };
}
const inRow = <T,>(list: Iterable<T>, key: (x: T) => string): T[] => [...list].sort((a, b) => (key(a) < key(b) ? -1 : 1));
const idOf = (x: { id: string }) => x.id;
/** The same text for the same things, in whatever order they were read. */
const printOf = (o: Own): string => JSON.stringify([o.settings, inRow(o.paths, (p) => p.subject), [...o.refused].sort(), ...[o.places.values(), o.saved, o.topics, o.courses, o.channels, o.mine].map((list) => inRow<{ id: string }>(list, idOf))]);

/** Reads everything that is saved on this device. */
async function loadAll(store: Store, places: Places): Promise<Data> {
  const [own, videos, lost, topicVideos, playlists] = await Promise.all([loadOwn(store, places), store.videos(), store.gone(), store.topicVideos(), store.playlists()]);
  setOwnSubjects(own.mine.map(toSubject));
  return hideOff({ ...own, removed: own.refused, videos: inSubjects(own, videos), lost, gone: lost, version: 0, playlists: new Map(playlists.map((p) => [p.id, p])), topicVideos: new Map(topicVideos.map((t) => [t.id, t])), exploreVersion: 0 });
}

/** Everything the screens show, and everything a person can do. Null while loading. */
export function useAppData(store: Store, places: Places, now: () => number) {
  const [data, setData] = useState<Data | null>(null);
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
    void loadAll(store, places).then((loaded) => { if (!stopped) { latest.current = loaded; setData(loaded); } });
    return () => { stopped = true; };
  }, [store, places]);

  const actions = useMemo(() => {
    const d = () => latest.current!;
    const keep = (more: Pick<Before, 'lesson' | 'hidden' | 'place'> = {}) => { before.current = { paths: d().paths, refused: d().refused, topics: d().topics, ...more }; };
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
    const refuse = (id: string) => { void store.remove(id); withoutPlace(id); change({ refused: new Set([...d().refused, id]) }); };
    /** Teachers that a person chose. Ours are always known. */
    const chosenTeachers = (x: Pick<Data, 'channels' | 'mine'>) => new Set([...x.channels.filter((c) => c.choice === 'trusted').map((c) => c.id), ...x.mine.flatMap((s) => s.teachers.map((t) => t.id))]);
    /**
     * After a change of subjects, teachers or channels: every video goes to its subject. The videos of a teacher who left
     * leave the phone; those the person chose stay, as found videos. `open` is the video on the screen, which must stay.
     */
    const settle = (patch: Partial<Data>, open?: string) => {
      const next = { ...d(), ...patch }, now = chosenTeachers(next), left = [...chosenTeachers(d())].filter((id) => !now.has(id) && !isOurs(id));
      const videos = new Map(next.videos);
      if (left.length) {
        const chosen = new Set([...d().saved.map((s) => s.id), ...d().places.keys(), ...d().courses.flatMap((c) => c.ids), ...(open ? [open] : [])]);
        const gone: string[] = [], stay: Video[] = [];
        for (const v of videos.values()) {
          if (!left.includes(v.channelId) || v.picked) continue;
          videos.delete(v.id);
          lately.delete(v.id);
          if (chosen.has(v.id)) stay.push({ ...v, found: true }); else gone.push(v.id);
        }
        const kept = [...inSubjects(next, stay).values()];
        for (const v of kept) { videos.set(v.id, v); lately.set(v.id, v); void store.saveFound({ id: v.id, subject: v.subject, lang: v.lang }); }
        void store.deleteVideos(gone);
        void store.putVideos(kept);
        for (const id of left) void store.deleteChannelState(id); // choosing it again reads everything again
      }
      change({ ...patch, videos: inSubjects(next, videos.values()) }, true);
    };
    const saveChoice = (c: ChannelChoice, open?: string) => {
      void store.saveChoice(c);
      settle({ channels: [c, ...d().channels.filter((x) => x.id !== c.id)] }, open);
    };
    const saveMine = (s: OwnSubject) => {
      void store.saveSubject(s);
      const mine = d().mine.some((x) => x.id === s.id) ? d().mine.map((x) => (x.id === s.id ? s : x)) : [...d().mine, s];
      setOwnSubjects(mine.map(toSubject));
      return mine;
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
        keep({ place: d().places.get(id) });
        const path = pathOf(d(), v.subject), own = savedPath(d(), v.subject).done;
        const r = finish(path, id, d().removed, d().settings!.langs, d().gone, placeVideo(v) === stepIndex(path));
        withoutPlace(id);
        savePath({ ...r.path, done: own.includes(id) ? own : [...own, id] }, r.opened);
        return r.opened && d().settings!.subjects.includes(v.subject) ? { subject: v.subject, from: currentStep(path)!.name } : null;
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
      jump(id: SubjectId, stepId: string) { keep(); savePath(goTo(savedPath(d(), id), stepId), true); },
      undo() {
        const old = before.current;
        if (!old) return;
        before.current = null;
        for (const id of d().refused) if (!old.refused.has(id)) void store.restore(id);
        const paths = d().paths.map((p) => old.paths.find((x) => x.subject === p.subject) ?? newPath(p.subject));
        paths.forEach((p) => void store.savePath(p));
        const moved = paths.some((p, i) => p.stepId !== d().paths[i]!.stepId || p.easy !== d().paths[i]!.easy);
        const c = old.lesson && courseOf(old.lesson.course);
        if (c && !c.ids.includes(old.lesson!.id)) saveCourse({ ...c, ids: c.ids.toSpliced(old.lesson!.at, 0, old.lesson!.id) });
        if (old.hidden) saveHidden((d().settings!.hidden ?? []).filter((x) => x !== old.hidden));
        for (const t of old.topics) if (!d().topics.includes(t)) void store.saveTopic(t);
        const { place } = old;
        if (place) places.restore(place);
        change({ ...(place ? { places: new Map(d().places).set(place.id, place) } : {}), paths, refused: old.refused, topics: old.topics, exploreVersion: d().exploreVersion + (old.topics === d().topics ? 0 : 1) }, moved);
      },
      remember(id: string, at: number) {
        const v = d().videos.get(id);
        if (!v) return;
        const place = places.remember(id, at, v.seconds);
        const next = new Map(d().places);
        if (place) next.set(id, place); else next.delete(id);
        change({ places: next });
      },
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
        const madeAt = Math.max(now(), ...d().courses.map((c) => c.madeAt + 1)); // two courses never share an ID
        const c: OwnCourse = { id: `own-${madeAt}`, name: name.trim(), ids: videos.map((v) => v.id), madeAt };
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
        const madeAt = Math.max(now(), ...d().mine.map((s) => s.madeAt + 1)), id: OwnId = `my-${madeAt}`;
        const mine = saveMine({ ...o, id, madeAt }), settings = follow(d().settings!, id, true);
        void store.saveSettings(settings);
        settle({ mine, settings });
        return { id, followed: settings.subjects.includes(id) };
      },
      changeSubject(next: OwnSubject) {
        const old = d().mine.find((s) => s.id === next.id);
        if (!old) return;
        before.current = null;
        const path = savedPath(d(), next.id), moved = movedStep(path, old, next), mine = saveMine(next);
        if (moved !== path) savePath(moved, false);
        settle({ mine });
      },
      /** Videos that were searched for one step of an own subject. Returns how many are new. */
      addToStep(id: OwnId, stepId: string, videos: Video[]): number {
        const s = d().mine.find((x) => x.id === id), had = s?.more?.[stepId] ?? [];
        if (!s) return 0;
        const done = pathOf(d(), id).done, isHere = (v: Video) => d().videos.get(v.id)?.found === undefined && d().videos.has(v.id);
        const isNew = videos.filter((v) => !had.includes(v.id) && !isHere(v) && !done.includes(v.id) && !d().removed.has(v.id));
        if (!isNew.length) return 0;
        keepVideos(isNew);
        change({ mine: saveMine({ ...s, more: { ...s.more, [stepId]: [...had, ...isNew.map((v) => v.id)] } }) }, true);
        return isNew.length;
      },
      /** What was finished and saved stays. The last followed subject cannot go. */
      async deleteSubject(id: OwnId) {
        const settings = follow(d().settings!, id, false), home = settings.subjects[0]!;
        if (home === id) return;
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
        setOwnSubjects(mine.map(toSubject));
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
