import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { currentStep, finish, goTo, mainsFor, newPath, nextStepId } from '../feed/path';
import type { Places } from '../player/place';
import type { Playlist, Saved, Store, TopicVideos } from '../store/db';
import type { Chapter, PathState, Place, Settings, SubjectId, Topic, Video } from '../types';

export interface Data {
  settings: Settings | null;
  videos: Map<string, Video>;
  paths: PathState[];
  removed: Set<string>;
  gone: Set<string>;
  places: Map<string, Place>;
  saved: Saved[];
  /** Goes up when the feed must be built again. Otherwise the feed stays still while scrolling. */
  version: number;
  topics: Topic[];
  playlists: Map<string, Playlist>;
  topicVideos: Map<string, TopicVideos>;
  /** The same as `version`, for Explore. */
  exploreVersion: number;
}
export interface Opened { subject: SubjectId; from: string }
export type AppData = NonNullable<ReturnType<typeof useAppData>>;

export const pathOf = (d: Data, id: SubjectId): PathState => d.paths.find((p) => p.subject === id) ?? newPath(id);

/** Main lessons of the current step: how many are done, and how many there are. */
export function progress(d: Data, id: SubjectId): { done: number; all: number } {
  const path = pathOf(d, id), step = currentStep(path);
  if (!step) return { done: 0, all: 0 };
  const mains = mainsFor(step, d.settings?.langs ?? [], d.gone).filter((x) => !d.removed.has(x));
  return { done: mains.filter((x) => path.done.includes(x)).length, all: mains.length };
}

/** Everything the screens show, and everything a person can do. Null while loading. */
export function useAppData(store: Store, places: Places, now: () => number) {
  const [data, setData] = useState<Data | null>(null);
  const latest = useRef<Data | null>(null);
  const before = useRef<Pick<Data, 'paths' | 'removed' | 'topics'> | null>(null);

  const change = useCallback((patch: Partial<Data>, rebuild = false) => {
    const d = latest.current!;
    latest.current = { ...d, ...patch, version: d.version + (rebuild ? 1 : 0) };
    setData(latest.current);
  }, []);

  useEffect(() => {
    let stopped = false;
    void (async () => {
      const [settings, videos, paths, removed, gone, placeMap, saved, topics, topicVideos, playlists] = await Promise.all([store.settings(), store.videos(), store.paths(), store.removed(), store.gone(), places.load(), store.saved(), store.topics(), store.topicVideos(), store.playlists()]);
      if (stopped) return;
      latest.current = { settings, videos: new Map(videos.map((v) => [v.id, v])), paths, removed, gone, places: placeMap, saved, version: 0, playlists: new Map(playlists.map((p) => [p.id, p])), topics, topicVideos: new Map(topicVideos.map((t) => [t.id, t])), exploreVersion: 0 };
      setData(latest.current);
    })();
    return () => { stopped = true; };
  }, [store, places]);

  const actions = useMemo(() => {
    const d = () => latest.current!;
    const keep = () => { before.current = { paths: d().paths, removed: d().removed, topics: d().topics }; };
    const savePath = (p: PathState, rebuild: boolean) => {
      void store.savePath(p);
      change({ paths: [...d().paths.filter((x) => x.subject !== p.subject), p] }, rebuild);
    };
    const withoutPlace = (id: string) => { places.forget(id); const next = new Map(d().places); next.delete(id); change({ places: next }); };
    const refuse = (id: string) => { void store.remove(id); withoutPlace(id); change({ removed: new Set([...d().removed, id]) }); };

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
      notUseful(id: string) { keep(); refuse(id); },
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
        for (const id of d().removed) if (!old.removed.has(id)) void store.restore(id);
        const paths = d().paths.map((p) => old.paths.find((x) => x.subject === p.subject) ?? newPath(p.subject));
        paths.forEach((p) => void store.savePath(p));
        const moved = paths.some((p, i) => p.stepId !== d().paths[i]!.stepId || p.easy !== d().paths[i]!.easy);
        for (const t of old.topics) if (!d().topics.includes(t)) void store.saveTopic(t);
        change({ paths, removed: old.removed, topics: old.topics, exploreVersion: d().exploreVersion + (old.topics === d().topics ? 0 : 1) }, moved);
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
        if (d().videos.has(v.id)) return;
        void store.putVideos([v]);
        if (v.found) void store.saveFound({ id: v.id, subject: v.subject, lang: v.lang });
        change({ videos: new Map(d().videos).set(v.id, v) });
      },
      /** Topics for a video that was saved before the app read them. */
      setChapters(id: string, chapters: Chapter[]) {
        const v = d().videos.get(id);
        if (!v) return;
        const next = { ...v, chapters };
        void store.putVideos([next]);
        change({ videos: new Map(d().videos).set(id, next) });
      },
      async saveSettings(settings: Settings) { await store.saveSettings(settings); change({ settings }, true); },
      /** After an update. The feed is only built again when that does not disturb reading. */
      async reload(mayRebuild: () => boolean) {
        const [videos, gone, playlists] = await Promise.all([store.videos(), store.gone(), store.playlists()]);
        const first = d().videos.size === 0 && videos.length > 0;
        change({ videos: new Map(videos.map((v) => [v.id, v])), gone, playlists: new Map(playlists.map((p) => [p.id, p])) }, first || mayRebuild());
      },
    };
  }, [store, places, change, now]);

  return data && { data, ...actions };
}
