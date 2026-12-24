import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { COURSES } from './catalog/playlists';
import { isDue, updateTopics } from './explore/topics';
import { currentStep } from './feed/path';
import { createPlaces } from './player/place';
import type { MountPlayer } from './player/player';
import type { Store } from './store/db';
import { searchYouTube } from './search/youtube';
import { runUpdate } from './sync/update';
import { readMore } from './subjects/own';
import type { OwnId, SubjectId, Topic, Video } from './types';
import { AddLessons } from './ui/add-lessons';
import { AddTopic, type Offer } from './ui/add-topic';
import { useAppData, pathOf, progress, unit, type Opened } from './ui/data';
import { ChannelsScreen } from './ui/channels';
import { CourseScreen, courseState, OwnCourseScreen, ownState } from './ui/courses';
import type { ExploreState } from './ui/explore';
import { Home, type FeedName, type Tab } from './ui/home';
import { Line, Message, PROBLEMS, siteAddress } from './ui/message';
import { Icon } from './ui/parts';
import { SavedList } from './ui/saved';
import { SearchPage } from './ui/search';
import { Shorts } from './ui/shorts';
import { SettingsScreen } from './ui/settings';
import { Setup } from './ui/setup';
import { OpenedSheet, StepsSheet } from './ui/sheets';
import { EditSubject, NewSubject } from './ui/subject-form';
import { SubjectsScreen } from './ui/subjects';
import { Watch } from './ui/watch';
import { readChapters } from './youtube/chapters';
import { YouTubeError, type Client, type Problem } from './youtube/client';
import { pacificDate } from './youtube/usage';

export interface AppProps {
  store: Store;
  makeClient: (key: string) => Client;
  mountPlayer: MountPlayer;
  quick: Storage;
  now: () => number;
}
/** What is open on top of Home. Kept in the browser history, so the phone's Back works. */
type Over = { watch: string; course?: string } | { course: string; add?: true } | { settings: true; channels?: true } | OverSubjects | null;
/** The list of subjects, opened from Home or from Settings. A new subject is made in 3 parts. */
interface OverSubjects { subjects: true; settings?: true; form?: 'new' | OwnId; part?: 2 | 3 }
/** How deep in the subjects: the list, the form, its second and its third part. */
const depthOf = (o: OverSubjects) => (o.form ? (o.part ?? 1) : 0);
type Page = 'home' | 'shorts' | 'search' | 'saved';
const BACK: Record<Page, string> = { home: 'Back to feed', shorts: 'Back to Shorts', search: 'Back to search', saved: 'Back to Saved' };
type Dialog = { steps: SubjectId } | { opened: Opened } | null;

const readOver = (state: unknown): Over => {
  const s = state as { watch?: unknown; course?: unknown; add?: unknown; settings?: unknown; channels?: unknown; subjects?: unknown; form?: unknown; part?: unknown } | null;
  if (s?.subjects === true) return { subjects: true, ...(s.settings === true ? { settings: true } : {}), ...(typeof s.form === 'string' ? { form: s.form as 'new' | OwnId } : {}), ...(s.part === 2 || s.part === 3 ? { part: s.part } : {}) };
  const course = typeof s?.course === 'string' ? { course: s.course } : {};
  if (typeof s?.watch === 'string') return { watch: s.watch, ...course };
  return 'course' in course ? { course: course.course!, ...(s?.add === true ? { add: true as const } : {}) } : s?.settings === true ? { settings: true, ...(s.channels === true ? { channels: true as const } : {}) } : null;
};

export function App({ store, makeClient, mountPlayer, quick, now }: AppProps) {
  const places = useMemo(() => createPlaces({ store, quick, now }), [store, quick, now]);
  const app = useAppData(store, places, now);
  const [page, setPage] = useState<Page>('home');
  const [tab, setTab] = useState<Tab>('all');
  const [feed, setFeed] = useState<FeedName>('steps');
  const [explore, setExplore] = useState<ExploreState>({ loading: false, problem: null });
  const [offer, setOffer] = useState<Offer & { id: string } | null>(null);
  const [over, setOver] = useState<Over>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [toast, setToast] = useState<{ text: string; undo: boolean } | null>(null);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [updating, setUpdating] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [showAddress, setShowAddress] = useState(false);
  const afterBack = useRef<(() => void) | null>(null);
  const goingBack = useRef(false);
  const overNow = useRef<Over>(null);
  overNow.current = over;
  const appNow = useRef(app);
  appNow.current = app;

  /* Moving between screens */
  useEffect(() => {
    if (history.state) history.replaceState(null, ''); // after a reload, start at the feed
    const onPop = (e: PopStateEvent) => {
      goingBack.current = false;
      const next = readOver(e.state);
      // Forward could lead to a course that was deleted.
      const lost = next && 'course' in next && ![...COURSES, ...(appNow.current?.data.courses ?? [])].some((c) => c.id === next.course);
      const noSubject = next && 'subjects' in next && next.form && next.form !== 'new' && !appNow.current?.data.mine.some((x) => x.id === next.form);
      setOver(lost || noSubject ? null : next);
      const then = afterBack.current;
      afterBack.current = null;
      then?.();
    };
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, []);
  const open = (next: NonNullable<Over>) => {
    // A lesson and Add lessons open on top of their course, so Back returns to the course.
    const now = overNow.current;
    const onCourse = now && !('watch' in now) && 'course' in now && !now.add && ('watch' in next || 'add' in next);
    const inSubjects = now && 'subjects' in now && 'subjects' in next && depthOf(next) > depthOf(now);
    const onSettings = now && 'settings' in now && !('subjects' in now) && !now.channels && ('channels' in next || 'subjects' in next); // the same for these lists
    if (overNow.current && !onCourse && !onSettings && !inSubjects) history.replaceState(next, ''); else history.pushState(next, '');
    setToast(null);
    setOver(next);
  };
  const back = (then?: () => void, steps = 1) => {
    if (goingBack.current) return; // a second tap would leave the app
    goingBack.current = true;
    afterBack.current = then ?? null;
    history.go(-steps);
  };
  useEffect(() => {
    document.documentElement.classList.toggle('covered', over !== null);
  }, [over]);

  // Other channels, subjects or languages make the feed again. It then starts at its top, also behind an open video.
  const channelChoices = app?.data.channels, s = app?.data.settings, mine = app?.data.mine;
  useLayoutEffect(() => { window.scrollTo(0, 0); }, [channelChoices, mine, JSON.stringify([s?.subjects, s?.langs, s?.focus])]);

  /* Toast */
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);
  const say = (text: string, undo = true) => setToast({ text, undo });

  // What is open can disappear: YouTube deleted the video, or it was deleted in another window.
  const { videos: known, courses: ownCourses, mine: ownOnes } = app?.data ?? {};
  const isLost = known !== undefined && over !== null && ('watch' in over ? !known.has(over.watch) : 'course' in over ? ![...COURSES, ...ownCourses!].some((c) => c.id === over.course)
    : 'subjects' in over && over.form !== undefined && over.form !== 'new' && !ownOnes!.some((x) => x.id === over.form));
  useEffect(() => { if (isLost) back(() => say(over && 'watch' in over ? 'This video is no longer available.' : 'This was deleted.', false)); }, [isLost]);

  /* Getting new videos */
  const running = useRef(false);
  const again = useRef(false);
  const updateNow = useRef(async () => {});
  const missing = useRef(false); // true after restoring a backup, until its videos are here
  const newSubjects = useRef(false); // read together, when the list of subjects is closed
  const key = app?.data.settings?.key;
  const update = useCallback(async () => {
    if (!key) return;
    if (running.current) { again.current = true; return; }
    running.current = true;
    again.current = false;
    setUpdating(true);
    const all = missing.current;
    missing.current = false;
    const calm = () => overNow.current === null && window.scrollY < 200;
    let first = true;
    try {
      const result = await runUpdate({
        store, client: makeClient(key), now, online: () => navigator.onLine, missing: all,
        // Show the chosen lessons at once, and the rest after every round through the channels.
        onProgress: ({ done, total }) => { if (first || done === total) void appNow.current?.reload(() => false); first = false; },
      });
      if (all && result !== 'fresh' && result !== 'updated') missing.current = true; // try again with the next update
      setProblem(result === 'fresh' || result === 'updated' ? null : result);
      if (result !== 'fresh') await appNow.current?.reload(() => result === 'updated' && calm());
    } catch {
      setProblem('other');
    } finally {
      running.current = false;
      setUpdating(false);
      if (again.current) void updateNow.current();
    }
  }, [store, makeClient, now, key]);
  updateNow.current = update;
  useEffect(() => { void update(); }, [update]);
  useEffect(() => { if (!over && newSubjects.current) { newSubjects.current = false; void update(); } }, [over, update]);
  useEffect(() => {
    const onOnline = () => { setOnline(true); void update(); };
    const onOffline = () => setOnline(false);
    const onShow = () => { if (document.visibilityState === 'visible') void appNow.current?.refresh().then(update); };
    const onFocus = () => void appNow.current?.refresh(); // two windows side by side
    addEventListener('online', onOnline);
    addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onShow);
    addEventListener('focus', onFocus);
    return () => { removeEventListener('focus', onFocus); removeEventListener('online', onOnline); removeEventListener('offline', onOffline); document.removeEventListener('visibilitychange', onShow); };
  }, [update]);

  /* Keeping what a person did */
  const [notSaved, setNotSaved] = useState(false);
  useEffect(() => {
    const onProblem = (e: PromiseRejectionEvent) => { if (e.reason instanceof DOMException) setNotSaved(true); }; // the database could not write
    addEventListener('unhandledrejection', onProblem);
    return () => removeEventListener('unhandledrejection', onProblem);
  }, []);
  const isSetUp = Boolean(app?.data.settings);
  useEffect(() => { // so the browser does not clear the data when the phone gets full
    if (isSetUp) void navigator.storage?.persisted?.().then((safe) => { if (!safe) void navigator.storage.persist?.(); });
  }, [isSetUp]);

  /* New videos for topics: once a day, and only when Explore is open */
  const topicsRunning = useRef(false);
  const today = pacificDate(now());
  const due = app ? isDue(app.data.topics, [...app.data.topicVideos.values()], today).length : 0;
  useEffect(() => {
    if (feed !== 'explore' || !key || !due || !online || topicsRunning.current) return;
    topicsRunning.current = true;
    setExplore({ loading: true, problem: null });
    void updateTopics({ store, client: makeClient(key), now }, appNow.current!.data.settings!.langs).catch((): Problem => 'other').then(async (found) => {
      topicsRunning.current = false;
      await appNow.current!.reloadTopicVideos();
      setExplore({ loading: false, problem: found });
    });
  }, [feed, key, due, online, today]);

  if (!app) return null;
  const { data } = app;
  const testKey = (k: string) => makeClient(k).test();
  if (!data.settings) {
    return <Setup testKey={testKey} now={now} onFinish={(s) => void app.saveSettings(s)} />;
  }

  const { subjects } = data.settings;
  const shownTab: Tab = subjects.length === 1 ? subjects[0]! : tab !== 'all' && !subjects.includes(tab) ? 'all' : tab;
  const goTab = (t: Tab) => { setTab(t); window.scrollTo(0, 0); };

  const doneWith = (v: Video) => { app.keep(v); done(v.id); };
  const done = (id: string) => {
    const v = app.current().videos.get(id);
    if (!v) return;
    const before = progress(app.current(), v.subject);
    const opened = app.done(id);
    if (opened) {
      setToast(null);
      setDialog({ opened });
      window.scrollTo(0, 0);
      return;
    }
    const after = progress(app.current(), v.subject);
    say(subjects.includes(v.subject) && after.done > before.done ? `Done. ${after.done} of ${after.all} ${unit(v.subject)}.` : 'Done.');
  };

  const findMore = async (id: OwnId) => {
    const step = currentStep(pathOf(app.current(), id));
    if (!step) return;
    try {
      const n = app.addToStep(id, step.id, await readMore({ store, client: makeClient(data.settings!.key), now }, id, step, data.settings!.langs));
      say(n ? `${n} ${n === 1 ? 'video is' : 'videos are'} added to ${step.name}.` : `YouTube has no new videos for ${step.name}.`, false);
    } catch (e) {
      const p = online ? (e instanceof YouTubeError ? e.problem : 'other') : 'offline';
      say(p === 'limit' ? "Today's searches are used up. Try again tomorrow." : `${PROBLEMS[p].title}.`, false);
    }
  };

  const loadChapters = async (id: string) => {
    const answer: { items?: { snippet?: { description?: string } }[] } = await makeClient(data.settings!.key).get('videos', { part: 'snippet', id });
    app.setChapters(id, readChapters(answer.items?.[0]?.snippet?.description, app.current().videos.get(id)?.seconds ?? 0));
  };

  /* Messages */
  const current: Problem | null = online ? problem : 'offline';
  const said = current ? PROBLEMS[current] : null;
  const fix = said && (
    <>
      {said.fix === 'settings' && <button class="link" onClick={() => open({ settings: true })}>Open settings</button>}
      {said.fix === 'address' && (showAddress ? <code>{siteAddress()}</code> : <button class="link" onClick={() => setShowAddress(true)}>Show the address</button>)}
      {(said.fix === 'again' || said.fix === 'address') && !updating && <button class="link" onClick={() => void update()}>Try again</button>}
    </>
  );
  const works = current === 'limit' || current === 'server' || current === 'other' ? ' Your feed still works.' : '';
  const empty = data.videos.size === 0;
  const message = !empty ? undefined
    : current === 'offline' ? <Message title="Connect to the internet" text="Your lessons need to be loaded again. Your progress is safe."><button class="button" onClick={() => { setOnline(navigator.onLine); void update(); }}>Try again</button></Message>
    : said ? <Message title={said.title} text={said.text}>{fix}</Message>
    : <Message title="Getting your lessons" text="This takes a few seconds the first time." />;
  const line = notSaved ? <Line title="Your last change was not saved" text="This device may be full. Free some space, then close the app and open it again." />
    : !empty && said ? <Line title={said.title} text={said.text + works}>{fix}</Line> : undefined;

  const watching = over && 'watch' in over ? data.videos.get(over.watch) : undefined;
  const openVideo = (id: string) => open({ watch: id });
  const openFound = (v: Video, searched?: Offer) => { setOffer(searched ? { ...searched, id: v.id } : null); app.keep(v); openVideo(v.id); };
  const addTopic = (t: Topic) => { app.addTopic(t); if (shownTab !== 'all' && !t.subjects.includes(shownTab)) setTab('all'); say(`${t.text} is added.`, false); };
  const goPage = (p: Page) => { setPage(p); window.scrollTo(0, 0); };
  const course = over && 'course' in over ? COURSES.find((c) => c.id === over.course) : undefined;
  const ownCourse = over && 'course' in over ? data.courses.find((c) => c.id === over.course) : undefined;
  const adding = over !== null && 'add' in over;
  const from = course ? { name: course.name, lessons: courseState(data, course).lessons } : ownCourse && { name: ownCourse.name, lessons: ownState(data, ownCourse).lessons };
  const openLesson = (id: string) => open({ watch: id, ...(over && 'course' in over ? { course: over.course } : {}) });
  const shortsOn = data.settings.shorts !== false;
  const covered = over !== null;
  const listOver = over && 'subjects' in over ? over : null;
  const editing = listOver && data.mine.find((s) => s.id === listOver.form);
  const formTools = { app, store, now, online, makeClient: () => makeClient(data.settings!.key) };
  /** A new subject is shown on Home. With 5 subjects already, the list opens to turn one off. */
  const added = ({ id, followed }: { id: OwnId; followed: boolean }, name: string) => {
    if (!listOver) return;
    if (followed) back(() => { setPage('home'); setFeed('steps'); setTab(id); void update(); }, depthOf(listOver) + 1 + (listOver.settings ? 1 : 0));
    else back(() => say(`${name} is saved. Turn off another subject to follow it.`, false), depthOf(listOver));
  };

  return (
    <>
      <div class="base" aria-hidden={covered || undefined} inert={covered}>
        <div hidden={page !== 'home'}>
          <Home
            app={app} tab={shownTab} onTab={goTab} feed={feed} onFeed={(f) => { setFeed(f); window.scrollTo(0, 0); }} today={today} explore={explore}
            onRemoveTopic={(t) => { app.removeTopic(t.id); say(`${t.text} is removed.`); }} onSearch={() => goPage('search')} onCourse={(id) => open({ course: id })} day={new Date(now()).toDateString()} line={line} message={message}
            onOpen={(v) => openFound(v)} onDone={doneWith} onSteps={(steps) => setDialog({ steps })} onSettings={() => open({ settings: true })} onSubjects={() => open({ subjects: true })} findMore={findMore} updating={updating}
            onToast={(text) => { say(text); window.scrollTo(0, 0); }}
          />
        </div>
        <div hidden={page !== 'search'}>
          <SearchPage
            app={app} online={online} now={now} getUsage={() => store.usage(pacificDate(now()))}
            searchAll={(text, id) => searchYouTube({ store, client: makeClient(data.settings!.key), now }, text, id, data.settings!.langs)} onOpen={openFound} onAddTopic={addTopic}
          />
        </div>
        {page === 'shorts' && shortsOn && !watching && <Shorts app={app} today={today} mountPlayer={mountPlayer} onOpen={(v) => openFound(v)} />}
        {page === 'saved' && <SavedList app={app} onOpen={openVideo} />}
        <nav class="dock" aria-label="Menu">
          <button aria-current={page === 'home' ? 'page' : undefined} onClick={() => goPage('home')}><Icon name="home" />Home</button>
          {shortsOn && <button aria-current={page === 'shorts' ? 'page' : undefined} onClick={() => goPage('shorts')}><Icon name="shorts" />Shorts</button>}
          <button aria-current={page === 'search' ? 'page' : undefined} onClick={() => goPage('search')}><Icon name="search" />Search</button>
          <button aria-current={page === 'saved' ? 'page' : undefined} onClick={() => goPage('saved')}><Icon name="save" />Saved</button>
        </nav>
      </div>

      {course && <CourseScreen app={app} course={course} covered={watching !== undefined} onBack={() => back()} onOpen={(v) => openLesson(v.id)} onHide={() => back(() => { app.hideCourse(course.id); say(`${course.name} is hidden.`); })} />}
      {ownCourse && (
        <OwnCourseScreen
          key={ownCourse.id} app={app} course={ownCourse} covered={watching !== undefined || adding} onBack={() => back()} onOpen={(v) => openLesson(v.id)} onAdd={() => open({ course: ownCourse.id, add: true })}
          onRemove={(id) => { app.removeLesson(ownCourse.id, id); say('Removed from this course.'); }} onDelete={() => back(() => { app.deleteCourse(ownCourse.id); say(`${ownCourse.name} is deleted.`, false); })}
        />
      )}
      {ownCourse && adding && <AddLessons app={app} course={ownCourse} online={online} now={now} store={store} makeClient={() => makeClient(data.settings!.key)} onBack={() => back()} />}
      {watching && (
        <Watch
          key={watching.id} app={app} video={watching} mountPlayer={mountPlayer} loadChapters={loadChapters} backText={from ? 'Back to the course' : BACK[page]} course={from} offer={offer?.id === watching.id && <AddTopic app={app} offer={offer} now={now} onAdd={addTopic} />} onBack={() => back()} onOpen={openLesson}
          onDone={() => back(() => done(watching.id))} onTrusted={() => void update()}
          onTooHard={() => back(() => { app.tooHard(watching.id); say('Removed. Showing easier videos.'); window.scrollTo(0, 0); })}
          onNotUseful={() => back(() => { app.notUseful(watching.id, ownCourse?.id); say(ownCourse ? 'Removed from this course and your feed.' : 'Removed from your feed.'); })}
        />
      )}
      {over && 'settings' in over && <SettingsScreen covered={'channels' in over || 'subjects' in over} onSubjects={() => open({ settings: true, subjects: true })} onChannels={() => open({ settings: true, channels: true })} app={app} store={store} testKey={testKey} now={now} onBack={() => back()} onRestored={async () => { await app.readAgain(); missing.current = true; void update(); }} />}
      {over && 'channels' in over && <ChannelsScreen app={app} onBack={() => back()} />}
      {listOver && <SubjectsScreen app={app} covered={listOver.form !== undefined} fromSettings={listOver.settings === true} onBack={() => back()} onNew={() => open({ ...listOver, form: 'new' })} onEdit={(form) => open({ ...listOver, form })} onFollowed={() => { newSubjects.current = true; }} />}
      {listOver?.form === 'new' && <NewSubject {...formTools} part={listOver.part ?? 1} onPart={(part) => open({ ...listOver, part })} onBack={() => back()} onAdded={added} />}
      {editing && (
        <EditSubject
          key={editing.id} {...formTools} own={editing} onBack={() => back()} onSaved={() => back(() => { say('Your changes are saved.', false); void update(); })}
          onDelete={() => back(() => { void app.deleteSubject(editing.id); say(`${editing.name} is deleted.`, false); })}
        />
      )}

      {dialog && 'steps' in dialog && <StepsSheet app={app} id={dialog.steps} onClose={() => setDialog(null)} onToast={(text) => { say(text); window.scrollTo(0, 0); }} />}
      {dialog && 'opened' in dialog && (
        <OpenedSheet
          app={app} opened={dialog.opened} onClose={() => setDialog(null)}
          onShow={() => { setTab(dialog.opened.subject); setPage('home'); setDialog(null); window.scrollTo(0, 0); }}
          onUndo={() => { app.undo(); setDialog(null); }}
        />
      )}
      {toast && (
        <div class="toast" role="status">
          <span>{toast.text}</span>
          {toast.undo && <button onClick={() => { app.undo(); setToast(null); }}>Undo</button>}
        </div>
      )}
    </>
  );
}
