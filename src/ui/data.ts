import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { moveTo } from '../courses/own';
import { offFeed, withChannels } from '../feed/channels';
import { currentStep, finish, goTo, mainsFor, newPath, nextStepId } from '../feed/path';
import type { Places } from '../player/place';
import type { Playlist, Saved, Store, TopicVideos } from '../store/db';
import type { ChannelChoice, Chapter, OwnCourse, PathState, Place, Settings, SubjectId, Topic, Video } from '../types';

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
  gone: Set<string>;
  places: Map<string, Place>;
  saved: Saved[];
  /** Goes up when the feed must be built again. Otherwise the feed stays still while scrolling. */
  version: number;
  topics: Topic[];
  playlists: Map<string, Playlist>;
  /** Courses the person made, newest first. */
  courses: OwnCourse[];
  topicVideos: Map<string, TopicVideos>;
  /** The same as `version`, for Explore. */
  exploreVersion: number;
}
/** What Undo puts back. */
interface Before extends Pick<Data, 'paths' | 'refused' | 'topics'> { lesson?: { course: string; id: string; at: number }; hidden?: string }
export interface Opened { subject: SubjectId; from: string }
export type AppData = NonNullable<ReturnType<typeof useAppData>>;

export const pathOf = (d: Data, id: SubjectId): PathState => d.paths.find((p) => p.subject === id) ?? newPath(id);

/** For videos that are not on this device yet, such as answers of a search. */
export const isHidden = (d: Data, channel: string) => d.channels.some((c) => c.id === channel && c.choice === 'hidden');

/** Main lessons of the current step: how many are done, and how many there are. */
export function progress(d: Data, id: SubjectId): { done: number; all: number } {
  const path = pathOf(d, id), step = currentStep(path);
  if (!step) return { done: 0, all: 0 };
  const mains = mainsFor(step, d.settings?.langs ?? [], d.gone).filter((x) => !d.removed.has(x));
  return { done: mains.filter((x) => path.done.includes(x)).length, all: mains.length };
}

const hideOff = (d: Data): Data => ({ ...d, removed: offFeed(d.refused, d.channels, [d.videos.values(), ...[...d.topicVideos.values()].map((t) => t.videos)]) });

/** Reads everything that is saved on this device. */
async function loadAll(store: Store, places: Places): Promise<Data> {
  const [settings, videos, paths, refused, gone, placeMap, saved, topics, topicVideos, playlists, courses, channels] = await Promise.all([store.settings(), store.videos(), store.paths(), store.removed(), store.gone(), places.load(), store.saved(), store.topics(), store.topicVideos(), store.playlists(), store.courses(), store.choices()]);
  return hideOff({ settings, channels, refused, removed: refused, videos: new Map(withChannels(videos, channels).map((v) => [v.id, v])), paths, gone, places: placeMap, saved, version: 0, courses, playlists: new Map(playlists.map((p) => [p.id, p])), topics, topicVideos: new Map(topicVideos.map((t) => [t.id, t])), exploreVersion: 0 });
}

/** Everything the screens show, and everything a person can do. Null while loading. */
export function useAppData(store: Store, places: Places, now: () => number) {
  const [data, setData] = useState<Data | null>(null);
  const latest = useRef<Data | null>(null);
  const before = useRef<Before | null>(null);

  const change = useCallback((patch: Partial<Data>, rebuild = false) => {
    const d = latest.current!;
    const next = { ...d, ...patch, version: d.version + (rebuild ? 1 : 0) };
    latest.current = patch.refused || patch.channels || patch.videos || patch.topicVideos ? hideOff(next) : next;
    setData(latest.current);
  }, []);

  useEffect(() => {
    let stopped = false;
    void loadAll(store, places).then((loaded) => { if (!stopped) { latest.current = loaded; setData(loaded); } });
    return () => { stopped = true; };
  }, [store, places]);

  const actions = useMemo(() => {
    const d = () => latest.current!;
    const keep = (more: Pick<Before, 'lesson' | 'hidden'> = {}) => { before.current = { paths: d().paths, refused: d().refused, topics: d().topics, ...more }; };
    const saveCourse = (c: OwnCourse) => {
      void store.saveCourse(c);
      change({ courses: d().courses.some((x) => x.id === c.id) ? d().courses.map((x) => (x.id === c.id ? c : x)) : [c, ...d().courses] });
    };
    const courseOf = (id: string) => d().courses.find((c) => c.id === id);
    /** Chosen since the app was opened. An update can read the saved list just before they were in it. */
    const lately = new Map<string, Video>();
    /** Keeps the details of videos that were chosen, so their place, Save and refreshing work. */
    const keepVideos = (list: Video[]) => {
      const fresh = withChannels(list.filter((v) => !d().videos.has(v.id)), d().channels);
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
    const saveChoice = (c: ChannelChoice) => {
      void store.saveChoice(c);
      const channels = [c, ...d().channels.filter((x) => x.id !== c.id)];
      change({ channels, videos: new Map(withChannels([...d().videos.values()], channels).map((v) => [v.id, v])) }, true);
    };
    /** The videos of a channel that is no longer trusted. Those the person chose stay, as found videos. */
    const leaveChannel = (id: string, open?: string) => {
      if (d().channels.find((c) => c.id === id)?.choice !== 'trusted') return;
      const chosen = new Set([...d().saved.map((s) => s.id), ...d().places.keys(), ...d().courses.flatMap((c) => c.ids), ...(open ? [open] : [])]);
      const its = [...d().videos.values()].filter((v) => v.channelId === id && !v.picked);
      const stay = its.filter((v) => chosen.has(v.id)).map((v): Video => ({ ...v, found: true }));
      const videos = new Map(d().videos);
      for (const v of its) { videos.delete(v.id); lately.delete(v.id); }
      for (const v of stay) { videos.set(v.id, v); lately.set(v.id, v); void store.saveFound({ id: v.id, subject: v.subject, lang: v.lang }); }
      void store.deleteVideos(its.filter((v) => !chosen.has(v.id)).map((v) => v.id));
      void store.putVideos(stay);
      void store.deleteChannelState(id); // trusting it again reads everything again
      change({ videos });
    };

    return {
      /** The newest data, also inside a function that was made earlier. */
      current: d,
      /** Returns the finished step when a new one opened. */
      done(id: string): Opened | null {
        const v = d().videos.get(id);
        if (!v) return null;
        keep();
        const path = pathOf(d(), v.subject);
        const r = finish(path, id, d().removed, d().settings!.langs, d().gone);
        withoutPlace(id);
        savePath(r.path, r.opened);
        return r.opened ? { subject: v.subject, from: currentStep(path)!.name } : null;
      },
      /** A Short that was watched or passed. It does not come back, and there is nothing to undo. */
      seen(id: string) {
        const v = d().videos.get(id);
        if (!v) return;
        const p = pathOf(d(), v.subject);
        if (!p.done.includes(id)) savePath({ ...p, done: [...p.done, id] }, false);
      },
      /** Inside an own course the video also leaves that course. */
      notUseful(id: string, course?: string) { keep(); const lesson = course && takeOut(course, id); if (lesson) before.current!.lesson = lesson; refuse(id); },
      cannotPlay(id: string) { before.current = null; refuse(id); },
      tooHard(id: string) {
        const v = d().videos.get(id);
        if (!v) return;
        keep();
        refuse(id);
        savePath({ ...pathOf(d(), v.subject), easy: true }, true);
      },
      showAll(id: SubjectId) { keep(); savePath({ ...pathOf(d(), id), easy: false }, true); },
      skip(id: SubjectId) { keep(); const p = pathOf(d(), id); savePath(goTo(p, nextStepId(p)), true); },
      jump(id: SubjectId, stepId: string) { keep(); savePath(goTo(pathOf(d(), id), stepId), true); },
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
        change({ paths, refused: old.refused, topics: old.topics, exploreVersion: d().exploreVersion + (old.topics === d().topics ? 0 : 1) }, moved);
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
      trustChannel(v: Pick<Video, 'channelId' | 'lang'>, subject: SubjectId) { saveChoice({ id: v.channelId, choice: 'trusted', subject, lang: v.lang, at: now() }); },
      hideChannel(v: Pick<Video, 'channelId' | 'subject' | 'lang'> & { id?: string }) { leaveChannel(v.channelId, v.id); saveChoice({ id: v.channelId, choice: 'hidden', subject: v.subject, lang: v.lang, at: now() }); },
      /** Stop trusting, or Show again. `open` is the video on the screen, which must stay. */
      forgetChannel(id: string, open?: string) {
        leaveChannel(id, open);
        void store.deleteChoice(id);
        change({ channels: d().channels.filter((c) => c.id !== id) }, true);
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
      async saveSettings(settings: Settings) { await store.saveSettings(settings); change({ settings }, true); },
      /** After restoring a backup: everything is read again. */
      async readAgain() {
        before.current = null;
        const { version, exploreVersion } = d();
        latest.current = { ...(await loadAll(store, places)), version: version + 1, exploreVersion: exploreVersion + 1 };
        setData(latest.current);
      },
      /** After an update. The feed is only built again when that does not disturb reading. */
      async reload(mayRebuild: () => boolean) {
        const [videos, gone, playlists] = await Promise.all([store.videos(), store.gone(), store.playlists()]);
        const have = new Set(videos.map((v) => v.id));
        videos.push(...[...lately.values()].filter((v) => !have.has(v.id)));
        const first = d().videos.size === 0 && videos.length > 0;
        change({ videos: new Map(withChannels(videos, d().channels).map((v) => [v.id, v])), gone, playlists: new Map(playlists.map((p) => [p.id, p])) }, first || mayRebuild());
      },
    };
  }, [store, places, change, now]);

  return data && { data, ...actions };
}
