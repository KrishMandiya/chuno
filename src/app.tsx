import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { COURSES } from './catalog/playlists';
import { isKnown, isReady, subject } from './catalog/subjects';
import { teachersOf } from './feed/channels';
import { isDue, updateTopics } from './explore/topics';
import { currentStep, stepIndex } from './feed/path';
import { placeVideo } from './feed/place';
import { createReminder } from './feed/remind';
import { createPlaces } from './player/place';
import type { MountPlayer } from './player/player';
import { nextTime } from './revise/plan';
import type { Store } from './store/db';
import type { System } from './system';
import { searchYouTube } from './search/youtube';
import { runUpdate } from './sync/update';
import { readMore } from './subjects/own';
import type { OwnId, SubjectId, Topic, Video } from './types';
import { AddLessons, type Target } from './ui/add-lessons';
import { AddTopic, type Offer } from './ui/add-topic';
import { canCover, isDone, lessonsShown, planNow, planState, useAppData, pathOf, progress, unit, type Opened } from './ui/data';
import { EditStep, EditSubject } from './ui/edit-subject';
import { ChannelsScreen } from './ui/channels';
import { CourseScreen, courseState, OwnCourseScreen, ownState } from './ui/courses';
import type { ExploreState } from './ui/explore';
import { HistoryScreen } from './ui/history';
import { CoverSheet, GoBackSheet, stepNow } from './ui/lessons';
import { NotesScreen } from './ui/notes';
import { PlanScreen } from './ui/plan';
import { PracticeScreen } from './ui/practice';
import { WeekScreen } from './ui/week';
import { LearnedSheet, ReviseScreen } from './ui/revise';
import { Home, type FeedName, type Tab } from './ui/home';
import { Line, Message, PROBLEMS, siteAddress } from './ui/message';
import { isPart, SettingsPart, type Part } from './ui/parts-of-settings';
import { Icon } from './ui/parts';
import { SavedList } from './ui/saved';
import { SearchPage } from './ui/search';
import { Shorts } from './ui/shorts';
import { SettingsScreen } from './ui/settings';
import { Setup } from './ui/setup';
import { OpenedSheet, pickOne, RemindSheet, StepsSheet } from './ui/sheets';
import { watchMouse } from './ui/sideways';
import { EditTeachers, NewSubject } from './ui/subject-form';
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
  system: System;
}
/** Lists with a screen of their own. A video opens on top of them. */
type List = 'history' | 'notes' | 'revise' | 'plan' | 'week' | 'practice';
const LISTS: Record<List, string> = { history: 'Back to History', notes: 'Back to Notes', revise: 'Back to Revise', plan: "Back to today's plan", week: 'Back to your week', practice: 'Back to Practice' };
/** What is open on top of Home. Kept in the browser history, so the phone's Back works. */
type Over = { watch: string; course?: string; list?: List; at?: number; planned?: true } | { list: List; of?: SubjectId; planned?: true } | { course: string; add?: true } | { settings: true; channels?: true; part?: Part } | OverSubjects | null;
/**
 * The list of subjects, opened from Home or from Settings. A new subject is made in 3 parts. When one is edited, `inside` is
 * open on top: one of its steps, the lessons to add to that step, or its teachers. `direct`: there is no list below.
 */
interface OverSubjects { subjects: true; settings?: true; direct?: true; form?: 'new' | SubjectId; part?: 2 | 3; step?: string; inside?: 'lessons' | 'teachers' }
/** How many screens lie on top of the list. */
const depthOf = (o: OverSubjects) => (!o.form ? 0 : o.form === 'new' ? (o.part ?? 1) : 1 + (o.step ? 1 : 0) + (o.inside ? 1 : 0));
type Page = 'home' | 'shorts' | 'search' | 'saved';
const BACK: Record<Page, string> = { home: 'Back to feed', shorts: 'Back to Shorts', search: 'Back to search', saved: 'Back to Saved' };
/** The subject or the step was removed. */
const isGone = (o: OverSubjects) => o.form !== undefined && o.form !== 'new' && (!isKnown(o.form) || (o.step !== undefined && !subject(o.form).steps.some((x) => x.id === o.step)));
type Dialog = { steps: SubjectId } | { opened: Opened } | { goBack: { subject: SubjectId; stepId: string; name: string } } | { cover: string } | { learned: string; text: string; opened: Opened | null } | { remind: ReturnType<typeof pickOne> } | null;

const readOver = (state: unknown): Over => {
  const s = state as { watch?: unknown; course?: unknown; add?: unknown; list?: unknown; at?: unknown; of?: unknown; planned?: unknown; settings?: unknown; channels?: unknown; subjects?: unknown; direct?: unknown; form?: unknown; part?: unknown; step?: unknown; inside?: unknown } | null;
  if (s?.subjects === true) return { subjects: true, ...(s.settings === true ? { settings: true } : {}), ...(typeof s.form === 'string' ? { form: s.form as 'new' | SubjectId } : {}), ...(s.part === 2 || s.part === 3 ? { part: s.part } : {}), ...(s.direct === true ? { direct: true } : {}), ...(typeof s.step === 'string' ? { step: s.step } : {}), ...(s.inside === 'lessons' || s.inside === 'teachers' ? { inside: s.inside } : {}) };
  const list = typeof s?.list === 'string' && s.list in LISTS ? { list: s.list as List, ...(typeof s.of === 'string' ? { of: s.of as SubjectId } : {}), ...(s.planned === true ? { planned: true as const } : {}) } : {};
  const course = typeof s?.course === 'string' ? { course: s.course } : {};
  if (typeof s?.watch === 'string') return { watch: s.watch, ...course, ...list, ...(typeof s.at === 'number' ? { at: s.at } : {}) };
  if ('list' in list) return list as { list: List };
  return 'course' in course ? { course: course.course!, ...(s?.add === true ? { add: true as const } : {}) } : s?.settings === true ? { settings: true, ...(s.channels === true ? { channels: true as const } : {}), ...(isPart(s.part) ? { part: s.part } : {}) } : null;
};

export function App({ store, makeClient, mountPlayer, quick, now, system }: AppProps) {
  const places = useMemo(() => createPlaces({ store, quick, now }), [store, quick, now]);
  const app = useAppData(store, places, now);
  const [page, setPage] = useState<Page>('home');
  const [tab, setTab] = useState<Tab>('all');
  const [feed, setFeed] = useState<FeedName>('steps');
  const [explore, setExplore] = useState<ExploreState>({ loading: false, problem: null });
  const [offer, setOffer] = useState<Offer & { id: string } | null>(null);
  const [over, setOver] = useState<Over>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [toast, setToast] = useState<{ text: string; undo: boolean; cover?: string } | null>(null);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [updating, setUpdating] = useState(false);
  const [checked, setChecked] = useState(false); // the first look for new videos is over
  const [problem, setProblem] = useState<Problem | null>(null);
  const [showAddress, setShowAddress] = useState(false);
  const afterBack = useRef<(() => void) | null>(null);
  const goingBack = useRef(false);
  const overNow = useRef<Over>(null);
  overNow.current = over;
  const appNow = useRef(app);
  appNow.current = app;

  useEffect(watchMouse, []);
  useEffect(() => store.onDeleted(system.restart), [store, system]); // everything was deleted in another window
  const about = useRef(new Map<string, Promise<string>>()); // descriptions, kept until the app is closed
  const finding = useRef(new Map<string, Promise<number | Problem>>()); // searches for steps that are running

  /* Moving between screens */
  useEffect(() => {
    if (history.state) history.replaceState(null, ''); // after a reload, start at the feed
    const onPop = (e: PopStateEvent) => {
      goingBack.current = false;
      const next = readOver(e.state);
      // Forward could lead to a course that was deleted.
      const lost = next && 'course' in next && ![...COURSES, ...(appNow.current?.data.courses ?? [])].some((c) => c.id === next.course);
      const noSubject = next && 'subjects' in next && isGone(next);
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
    const onList = now && 'list' in now && !('watch' in now) && ('watch' in next || (now.list === 'plan' && 'list' in next));
    const inSubjects = now && 'subjects' in now && 'subjects' in next && depthOf(next) > depthOf(now);
    const onSettings = now && 'settings' in now && !('subjects' in now) && !now.channels && !now.part && ('channels' in next || 'part' in next || 'subjects' in next); // the same for these lists
    if (overNow.current && !onCourse && !onList && !onSettings && !inSubjects) history.replaceState(next, ''); else history.pushState(next, '');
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
  const channelChoices = app?.data.channels, s = app?.data.settings, mine = app?.data.mine, edits = app?.data.edits;
  // Videos that were found for a step only come at its end, so they do not move anything.
  const made = JSON.stringify([mine, edits], (name, x: unknown) => (name === 'more' ? undefined : x));
  useLayoutEffect(() => { window.scrollTo(0, 0); }, [channelChoices, made, JSON.stringify([s?.subjects, s?.langs, s?.focus])]);

  /* Toast */
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);
  const say = (text: string, undo = true) => setToast({ text, undo });

  // What is open can disappear: YouTube deleted the video, or it was deleted in another window.
  const { videos: known, courses: ownCourses } = app?.data ?? {};
  const isLost = known !== undefined && over !== null && ('watch' in over ? !known.has(over.watch) : 'course' in over ? ![...COURSES, ...ownCourses!].some((c) => c.id === over.course)
    : 'subjects' in over && isGone(over));
  useEffect(() => { if (isLost) back(() => say(over && 'watch' in over ? 'This video is no longer available.' : 'This was deleted.', false)); }, [isLost]);

  /* Getting new videos */
  const running = useRef(false);
  const again = useRef(false);
  const updateNow = useRef(async () => {});
  const missing = useRef(false); // true after restoring a backup, until its videos are here
  const newSubjects = useRef(false); // subjects were changed: what is new is read together, when they are closed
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
      setChecked(true);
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

  /* Scrolling for a long time without opening a video */
  const reminder = useMemo(() => createReminder(now), [now]);
  const isOpen = over !== null && 'watch' in over, mayRemind = isSetUp && app?.data.settings?.remind !== false && !over && !dialog && page !== 'shorts';
  useEffect(() => { if (isOpen) reminder.reset(); }, [isOpen, reminder]);
  useEffect(() => {
    if (!mayRemind) return;
    const onScroll = () => { if (reminder.scrolled()) { setToast(null); setDialog({ remind: pickOne(appNow.current!.data, new Date(now()).toDateString()) }); } };
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, [mayRemind, reminder]);

  /* A newer version of the app is looked for when Settings is opened */
  const [newVersion, setNewVersion] = useState(false);
  const inSettings = over !== null && 'settings' in over;
  useEffect(() => { if (inSettings) void system.newVersion().then(setNewVersion); }, [inSettings, system]);
  const deleteAll = async () => { await store.deleteAll(); places.clear(); system.restart(); };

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

  // The planned part of a long lesson is over. The video is not stopped, because the person decides.
  const playing = over && 'watch' in over ? over.watch : undefined, plan = app && planNow(app.data, now()), part = plan && playing ? planState(app.data, plan, now()).items.find((i) => i.item.id === playing && !i.whole) : undefined, partDone = part?.done === true;
  const wasDone = useRef<{ id?: string; done: boolean }>({ done: false });
  useEffect(() => {
    if (partDone && wasDone.current.id === playing && !wasDone.current.done) setToast({ text: 'That was your part for today.', undo: false });
    wasDone.current = { id: playing, done: partDone };
  }, [playing, partDone]);

  if (!app) return null;
  const { data } = app;
  const testKey = (k: string) => makeClient(k).test();
  if (!data.settings) {
    return <Setup testKey={testKey} now={now} onFinish={(s, makeOwn) => { void app.saveSettings(s); if (makeOwn) open({ subjects: true, direct: true, form: 'new' }); }} />;
  }

  const { subjects } = data.settings;
  const shownTab: Tab = subjects.length === 1 ? subjects[0]! : tab !== 'all' && !subjects.includes(tab) ? 'all' : tab;
  const goTab = (t: Tab) => { setTab(t); window.scrollTo(0, 0); };

  const doneWith = (v: Video) => { app.keep(v); done(v.id); };
  /** `ask`: it was watched here, so the app may ask what was learned. */
  const done = (id: string, ask = false) => {
    const d = app.current(), v = d.videos.get(id);
    if (!v) return;
    const step = currentStep(pathOf(d, v.subject)), isLesson = ask && d.settings!.revise !== false && subjects.includes(v.subject) && step !== undefined && lessonsShown(d, step).includes(id) && !isDone(d, id);
    const before = progress(app.current(), v.subject);
    const opened = app.done(id);
    if (isLesson) {
      setToast(null);
      const { done: n, all } = progress(app.current(), v.subject);
      setDialog({ learned: id, opened, text: opened ? `That was the last main lesson of ${opened.from}.` : `Done. ${n} of ${all} main lessons.` });
      return;
    }
    if (opened) {
      setToast(null);
      setDialog({ opened });
      window.scrollTo(0, 0);
      return;
    }
    const after = progress(app.current(), v.subject);
    // Another video on the topic of this step: it can take the place of a main lesson.
    if (placeVideo(v) === stepIndex(pathOf(app.current(), v.subject)) && canCover(app.current(), v).length) return setToast({ text: 'Done.', undo: true, cover: id });
    say(subjects.includes(v.subject) && after.done > before.done ? `Done. ${after.done} of ${after.all} ${unit(app.current(), v.subject)}.` : 'Done.');
  };

  const notDone = (id: string) => {
    const over = app.notDone(id);
    if (!over) return say('Not done any more.');
    setToast(null);
    const ask = () => setDialog({ goBack: over });
    if (isOpen) back(ask); else ask(); // nothing may cover the player
  };
  const askCover = (id: string) => { setToast(null); const ask = () => setDialog({ cover: id }); if (isOpen) back(ask); else ask(); };
  const cover = (id: string, lesson: string) => {
    const opened = app.cover(id, lesson);
    setDialog(opened && { opened });
    if (!opened) say(`It counts as “${app.current().videos.get(lesson)!.title}”.`);
  };
  /** Shows a subject on Home, whatever is open. */
  const showHome = (id: SubjectId) => { const show = () => { setTab(id); setPage('home'); setFeed('steps'); setDialog(null); window.scrollTo(0, 0); }; if (over) back(show, over && 'planned' in over && !('watch' in over) ? 2 : 1); else show(); };
  /** Searches YouTube for the current step. With `missing` the app does this on its own: only until there are enough, and without a message. */
  const findMore = (id: SubjectId, missing?: number): Promise<number | Problem> => {
    const key = `${id}|${pathOf(app.current(), id).stepId}`, running = finding.current.get(key); // a tap and the app itself share one search
    if (running) return running;
    const search = searchStep(id, missing).finally(() => finding.current.delete(key));
    finding.current.set(key, search);
    return search;
  };
  const searchStep = async (id: SubjectId, missing?: number): Promise<number | Problem> => {
    const step = currentStep(pathOf(app.current(), id)), calm = missing !== undefined;
    if (!step) return 0;
    try {
      const found = await readMore({ store, client: makeClient(data.settings!.key), now }, id, step, data.settings!.langs, { isNew: (v) => app.isNewIn(id, step.id, v), ...(calm ? { enough: missing, most: 2 } : {}) });
      const n = app.addToStep(id, step.id, found, calm);
      if (!calm) say(n ? `${n} ${n === 1 ? 'video is' : 'videos are'} added to ${step.name}.` : `YouTube has no other videos for ${step.name} today.`, false);
      return n;
    } catch (e) {
      const p = navigator.onLine ? (e instanceof YouTubeError ? e.problem : 'other') : 'offline';
      if (!calm) say(p === 'limit' ? "Today's searches are used up. Try again tomorrow." : `${PROBLEMS[p].title}.`, false);
      return p;
    }
  };

  /** What the creator wrote under a video. The topics in it are kept, when they were not read before. */
  const loadAbout = (id: string): Promise<string> => {
    const known = about.current.get(id);
    if (known) return known;
    const asked = askAbout(id);
    about.current.set(id, asked);
    asked.catch(() => about.current.delete(id));
    return asked;
  };
  const askAbout = async (id: string) => {
    const answer: { items?: { snippet?: { description?: string } }[] } = await makeClient(data.settings!.key).get('videos', { part: 'snippet', id });
    const text = answer.items?.[0]?.snippet?.description ?? '', v = app.current().videos.get(id);
    if (v && !v.chapters) app.setChapters(id, readChapters(text, v.seconds));
    return text;
  };
  const loadChapters = async (id: string) => { await loadAbout(id); };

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
  const inList = over && 'list' in over ? over.list : undefined, planned = over !== null && 'planned' in over; // `planned`: Revise was opened from the plan
  const openLesson = (id: string) => open({ watch: id, ...(over && 'course' in over ? { course: over.course } : {}), ...(inList ? { list: inList, ...(planned ? { planned: true } : {}) } : {}) });
  const reviseIn = shownTab === 'all' ? subjects : [shownTab];
  const shortsOn = data.settings.shorts !== false;
  const covered = over !== null;
  const listOver = over && 'subjects' in over ? over : null;
  const editing = listOver?.form && listOver.form !== 'new' && !isGone(listOver) ? listOver.form : null;
  const step = editing && listOver!.step ? subject(editing).steps.find((x) => x.id === listOver!.step) : undefined;
  const changing = () => { newSubjects.current = true; };
  const editSteps = (id: SubjectId) => { changing(); open({ subjects: true, direct: true, form: id }); };
  const formTools = { app, store, now, online, makeClient: () => makeClient(data.settings!.key) };
  /** A new subject is shown on Home. With 5 subjects already, the list opens to turn one off. */
  const added = ({ id, followed }: { id: OwnId; followed: boolean }, name: string) => {
    if (!listOver) return;
    if (followed) back(() => { setPage('home'); setFeed('steps'); setTab(id); void update(); }, depthOf(listOver) + (listOver.direct ? 0 : 1) + (listOver.settings ? 1 : 0));
    else back(() => say(`${name} is saved. Remove another subject, then add it.`, false), depthOf(listOver));
  };
  /** The lessons of a course or of a step. */
  const target = (): Target | null => {
    if (ownCourse && adding) return { name: ownCourse.name, ids: ownCourse.ids, words: ownCourse.name, about: subjects[0] ?? 'ai', back: 'Back to the course', allIn: 'All of them are in your course.', onAdd: (v) => app.addLessons(ownCourse.id, v), onRemove: (id) => app.removeLesson(ownCourse.id, id) };
    if (!editing || !step || listOver!.inside !== 'lessons') return null;
    const ids = lessonsShown(data, step);
    return {
      name: step.name, ids, words: isReady(editing) ? '' : subject(editing).name, about: editing, back: 'Back to the step', allIn: 'All of them are in this step.',
      onAdd: (v) => { changing(); app.setLessons(editing, step.id, [...new Set([...ids, ...v.map((x) => x.id)])], v); }, onRemove: (id) => app.setLessons(editing, step.id, ids.filter((x) => x !== id)),
    };
  };
  const adds = target();

  return (
    <>
      <div class="base" aria-hidden={covered || undefined} inert={covered}>
        <div hidden={page !== 'home'}>
          <Home
            app={app} tab={shownTab} onTab={goTab} feed={feed} onFeed={(f) => { setFeed(f); window.scrollTo(0, 0); }} today={today} explore={explore}
            onRemoveTopic={(t) => { app.removeTopic(t.id); say(`${t.text} is removed.`); }} onSearch={() => goPage('search')} onCourse={(id) => open({ course: id })} day={new Date(now()).toDateString()} line={line} message={message}
            onOpen={(v) => openFound(v)} onDone={doneWith} onNotDone={(v) => notDone(v.id)} onSteps={(steps) => setDialog({ steps })} onSettings={() => open({ settings: true })} onRevise={() => open({ list: 'revise' })} onPlan={() => open({ list: 'plan' })} onPractice={(of) => open({ list: 'practice', of })} now={now} onSubjects={() => open({ subjects: true })} findMore={findMore} updating={updating} online={online} canSearch={checked && !updating && online && !covered && !dialog && page === 'home'}
            onEditSteps={editSteps}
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
        {page === 'saved' && <SavedList app={app} onOpen={openVideo} onHistory={() => open({ list: 'history' })} now={now} onNotes={() => open({ list: 'notes' })} onWeek={() => open({ list: 'week' })} />}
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
      {inList === 'notes' && <NotesScreen app={app} covered={watching !== undefined} onBack={() => back()} onOpen={(id, at) => open({ watch: id, list: 'notes', ...(at === undefined ? {} : { at }) })} onDeleted={() => say('Note deleted.')} />}
      {inList === 'revise' && <ReviseScreen app={app} shown={planned ? subjects : reviseIn} backText={planned ? LISTS.plan : 'Back to feed'} now={now} covered={watching !== undefined} onBack={() => back()} onWatch={openLesson} onAnswer={(id, remembered) => { const next = app.answerLine(id, remembered); if (next) say(nextTime(next, now())); }} />}
      {(inList === 'plan' || (inList === 'revise' && planned)) && <PlanScreen app={app} now={now} covered={watching !== undefined || inList === 'revise'} onBack={() => back()} onOpen={openLesson} onRevise={() => open({ list: 'revise', planned: true })} onMake={(m) => { if (!app.makePlan(m)) say('There are no lessons to plan now.', false); }} />}
      {inList === 'week' && <WeekScreen app={app} now={now} covered={watching !== undefined} onBack={() => back()} onOpen={openLesson} />}
      {inList === 'practice' && over && 'of' in over && isKnown(over.of!) && <PracticeScreen app={app} id={over.of!} covered={watching !== undefined} onBack={() => back()} />}
      {inList === 'history' && <HistoryScreen app={app} now={now} covered={watching !== undefined} onBack={() => back()} onOpen={openLesson} onRemoved={() => say('Removed from History.')} onCleared={() => say('History is cleared.', false)} />}
      {watching && (
        <Watch
          key={watching.id} app={app} video={watching} mountPlayer={mountPlayer} loadChapters={loadChapters} loadAbout={loadAbout} backText={from ? 'Back to the course' : inList ? LISTS[inList] : BACK[page]} course={from} offer={offer?.id === watching.id && <AddTopic app={app} offer={offer} now={now} onAdd={addTopic} />} onBack={() => back()} onOpen={openLesson}
          from={over && 'at' in over ? over.at : undefined} onNoteDeleted={() => say('Note deleted.')} onDone={() => back(() => done(watching.id, true))} onNotDone={() => notDone(watching.id)} onCover={() => askCover(watching.id)} onTrusted={() => void update()}
          onTooHard={() => back(() => { app.tooHard(watching.id); say('Removed. Showing easier videos.'); window.scrollTo(0, 0); })}
          onNotUseful={() => back(() => { app.notUseful(watching.id, ownCourse?.id); say(ownCourse ? 'Removed from this course and your feed.' : 'Removed from your feed.'); })}
        />
      )}
      {over && 'settings' in over && <SettingsScreen app={app} store={store} covered={'channels' in over || 'part' in over || 'subjects' in over} problem={current} newVersion={newVersion} onPart={(part) => open({ settings: true, part })} onSubjects={() => open({ settings: true, subjects: true })} onChannels={() => open({ settings: true, channels: true })} onBack={() => back()} />}
      {over && 'settings' in over && !('subjects' in over) && over.part && (
        <SettingsPart
          part={over.part} app={app} store={store} system={system} now={now} testKey={testKey} problem={current} updating={updating} newVersion={newVersion} onUpdate={update} onDelete={deleteAll} onBack={() => back()}
          onRestored={async () => { await app.readAgain(); missing.current = true; void update(); }}
        />
      )}
      {over && 'channels' in over && <ChannelsScreen app={app} onBack={() => back()} />}
      {listOver && !listOver.direct && <SubjectsScreen app={app} covered={listOver.form !== undefined} fromSettings={listOver.settings === true} onBack={() => back()} onNew={() => open({ ...listOver, form: 'new' })} onEdit={(form) => { changing(); open({ ...listOver, form }); }} />}
      {listOver?.form === 'new' && <NewSubject {...formTools} part={listOver.part ?? 1} onPart={(part) => open({ ...listOver, part })} onBack={() => back()} onAdded={added} onFollow={(id, name) => { changing(); app.followSubject(id); back(() => say(`${name} is added.`, false)); }} />}
      {editing && (
        <EditSubject
          key={editing} app={app} id={editing} covered={step !== undefined || listOver!.inside !== undefined} back={listOver!.direct ? 'Back to feed' : 'Back to subjects'} onBack={() => back()} say={say}
          teachers={teachersOf([editing], data.channels, data.mine, data.edits).size} onStep={(x) => open({ ...listOver!, step: x })} onTeachers={() => open({ ...listOver!, inside: 'teachers' })}
          onRemoved={(forGood) => { const { name } = subject(editing); back(() => { if (forGood) void app.deleteSubject(editing as OwnId); else app.removeSubject(editing); say(forGood ? `${name} is deleted.` : `${name} is removed. You can add it again.`, false); }); }}
        />
      )}
      {editing && listOver!.inside === 'teachers' && <EditTeachers key={editing} {...formTools} id={editing} onBack={() => back()} onSaved={() => back(() => say('Your teachers are saved.', false))} />}
      {editing && step && (
        <EditStep
          key={editing} app={app} id={editing} step={step} covered={listOver!.inside !== undefined} onBack={() => back()} onAdd={() => open({ ...listOver!, inside: 'lessons' })} onRenamed={(to) => open({ ...listOver!, step: to })}
          onRemoved={() => back(() => { app.changeSteps(editing, { remove: step.id }); say(`${step.name} is removed.`); })}
        />
      )}
      {/* Opens on top of a course or of a step, so it comes after both. */}
      {adds && <AddLessons app={app} target={adds} online={online} now={now} store={store} makeClient={() => makeClient(data.settings!.key)} onBack={() => back()} />}

      {dialog && 'steps' in dialog && <StepsSheet app={app} id={dialog.steps} onClose={() => setDialog(null)} onEdit={() => { setDialog(null); editSteps(dialog.steps); }} onToast={(text) => { say(text); window.scrollTo(0, 0); }} />}
      {dialog && 'remind' in dialog && <RemindSheet pick={dialog.remind} onClose={() => setDialog(null)} onOpen={(v) => { setDialog(null); openFound(v); }} />}
      {dialog && 'cover' in dialog && data.videos.has(dialog.cover) && <CoverSheet data={data} video={data.videos.get(dialog.cover)!} lessons={canCover(data, data.videos.get(dialog.cover)!)} onCover={(lesson) => cover(dialog.cover, lesson)} onClose={() => setDialog(null)} />}
      {dialog && 'goBack' in dialog && (
        <GoBackSheet
          to={dialog.goBack.name} now={stepNow(data, dialog.goBack)} onStay={() => { setDialog(null); say('Not done any more.'); }}
          onGo={() => { app.jump(dialog.goBack.subject, dialog.goBack.stepId); showHome(dialog.goBack.subject); say(`You are now on ${dialog.goBack.name}.`, false); }}
        />
      )}
      {dialog && 'learned' in dialog && (
        <LearnedSheet
          text={dialog.text} onSkip={() => { setDialog(dialog.opened && { opened: dialog.opened }); if (!dialog.opened) say(dialog.text); }}
          onSave={(line) => { app.learned(dialog.learned, line); setDialog(dialog.opened && { opened: dialog.opened }); if (!dialog.opened) say('Saved. The app asks you again tomorrow.', false); }}
        />
      )}
      {dialog && !('learned' in dialog) && 'opened' in dialog && (
        <OpenedSheet
          app={app} opened={dialog.opened} onClose={() => setDialog(null)}
          onShow={() => showHome(dialog.opened.subject)} onPractise={() => { const { subject: of } = dialog.opened; setDialog(null); open({ list: 'practice', of }); }}
          onUndo={() => { app.undo(); setDialog(null); }}
        />
      )}
      {toast && (
        <div class="toast" role="status">
          <span>{toast.text}</span>
          {toast.cover && <button onClick={() => askCover(toast.cover!)}>Use as lesson</button>}
          {toast.undo && <button onClick={() => { app.undo(); setToast(null); }}>Undo</button>}
        </div>
      )}
    </>
  );
}
