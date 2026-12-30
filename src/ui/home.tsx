import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { subject } from '../catalog/subjects';
import { coursesInOrder } from '../courses/build';
import { buildFeed } from '../feed/build';
import { currentStep, NEED, nextStep, remaining, stepIndex } from '../feed/path';
import { focusOf } from '../subjects/followed';
import type { FeedItem, SubjectId, Topic, Video } from '../types';
import type { Problem } from '../youtube/client';
import { isDone, othersDone, pathOf, planNow, planState, progress, reviseNow, unfinished, unit, type AppData, type Data } from './data';
import { listed, minutes } from './format';
import { courseForStep, Courses } from './courses';
import { Explore, type ExploreState } from './explore';
import { FeedList } from './feed-list';
import { StepLessons } from './lessons';
import { Message, PROBLEMS } from './message';
import { Bars, Icon, Row, Source } from './parts';
import { PracticeRow } from './practice';
import { Sideways } from './sideways';

export type Tab = 'all' | SubjectId;
export type FeedName = 'steps' | 'explore' | 'courses';

/** A small card for a subject in All. The cards share one row, so more subjects take no more height. */
function SubjectCard({ data, id, onOpen }: { data: Data; id: SubjectId; onOpen: () => void }) {
  const s = subject(id), path = pathOf(data, id), step = currentStep(path);
  const { done, all } = progress(data, id);
  const name = step?.name ?? 'All steps finished', at = `${stepIndex(path) + 1} of ${s.steps.length}`;
  return (
    <button class="step-card" aria-label={step ? `${s.name}, step ${at}: ${name}. ${done} of ${all} ${unit(data, id)} done` : `${s.name}: ${name}`} onClick={onOpen}>
      <span class="head"><span data-subject>{s.name}</span>{step && <span>{at}</span>}</span>
      <b>{name}</b>
      {step && <Bars done={done} all={all} />}
    </button>
  );
}

function StepPanel({ app, id, searching, onOpen, onDone, onNotDone, onPractice, onSteps, onCourse, onToast, findMore }: { app: AppData; id: SubjectId; searching: boolean; onOpen: (v: Video) => void; onDone: (v: Video) => void; onNotDone: (v: Video) => void; onPractice: () => void; onSteps: () => void; onCourse: (id: string) => void; onToast: (text: string) => void; findMore: FindMore }) {
  const s = subject(id), path = pathOf(app.data, id), k = stepIndex(path), step = s.steps[k];
  const [listed, setListed] = useState(false);
  const [asked, setBusy] = useState(false), busy = asked || searching;
  if (!step) {
    return (
      <section class="panel large">
        <h2>All steps finished</h2>
        <p class="quiet">You can go back to any step.</p>
        <div class="buttons"><button class="button" onClick={onSteps}>See all steps</button><button class="button" onClick={onPractice}>Practice tasks</button></div>
      </section>
    );
  }
  const { done, all } = progress(app.data, id), next = nextStep(path), byVideos = !step.main.length, stays = byVideos && !next; // a last step without main lessons stays open
  const finished = done >= all && !stays, others = byVideos ? 0 : othersDone(app.data, id);
  const course = courseForStep(app.data, id, step.id);
  const { data } = app, left = remaining(path, data.removed, data.settings!.langs, data.gone).reduce((sum, x) => sum + (data.videos.get(x)?.seconds ?? 0) - (data.places.get(x)?.at ?? 0), 0);
  const skip = () => { app.skip(id); onToast(`Moved on from ${step.name}.`); };
  return (
    <section class="panel large">
      <span class="quiet">Step {k + 1} of {s.steps.length}</span>
      <h2>{step.name}</h2>
      <p class="quiet">{`${stays ? 'This is the last step. It stays open, and new videos come here.' : `${done} of ${all} ${unit(app.data, id)} ${byVideos ? 'finished' : 'done'}${left > 0 ? `, ${minutes(left)} to go` : ''}.`}${next && !finished ? ` Finish them to open ${next.name}.` : ''}${step.note ? ` ${step.note}` : ''}${others ? ` You also finished ${others} other ${others === 1 ? 'video' : 'videos'}.` : ''}`}</p>
      {!stays && <Bars done={done} all={all} />}
      {!byVideos && <button class="show-lessons" aria-expanded={listed} onClick={() => setListed(!listed)}>{listed ? 'Hide the lessons' : 'Show the lessons'}<Icon name={listed ? 'up' : 'down'} /></button>}
      {!byVideos && listed && <StepLessons app={app} id={id} onOpen={onOpen} onDone={onDone} onNotDone={onNotDone} />}
      <PracticeRow app={app} id={id} step={step} onOpen={onPractice} />
      <div class="buttons">
        {finished && <button class="button main wide" onClick={skip}>{next ? `Open ${next.name}` : 'Finish this path'}</button>}
        {path.easy && <button class="button wide" onClick={() => { app.showAll(id); onToast('Showing all videos.'); }}>Easier videos are on. Show all videos</button>}
        <button class={finished || stays ? 'button wide' : 'button'} onClick={onSteps}>See all steps</button>
        {!finished && !stays && <button class="button" onClick={skip}>I know this step</button>}
        {course && <button class="button wide" onClick={() => onCourse(course.course.id)}>{`Follow a course: ${course.course.name}`}</button>}
        {step.own && <button class="button wide" disabled={busy} onClick={() => { setBusy(true); void findMore(id).finally(() => setBusy(false)); }}>{busy ? 'Searching' : 'Find more videos for this step'}</button>}
      </div>
    </section>
  );
}

/** Searches YouTube for the current step, when the person made it. With `missing` the app does it on its own. Returns how many videos came, or what went wrong. */
type FindMore = (id: SubjectId, missing?: number) => Promise<number | Problem>;

interface HomeProps {
  app: AppData;
  tab: Tab;
  onTab: (t: Tab) => void;
  feed: FeedName;
  onFeed: (f: FeedName) => void;
  day: string;
  today: string;
  explore: ExploreState;
  onRemoveTopic: (t: Topic) => void;
  onSearch: () => void;
  onCourse: (id: string) => void;
  /** Shown above the feed, for example "You are offline". */
  line?: ComponentChildren;
  /** Shown in place of the feed when nothing is saved on the phone. */
  message?: ComponentChildren;
  onOpen: (v: Video) => void;
  onDone: (v: Video) => void;
  onNotDone: (v: Video) => void;
  onSteps: (id: SubjectId) => void;
  onSettings: () => void;
  onRevise: () => void;
  onPlan: () => void;
  onPractice: (id: SubjectId) => void;
  now: () => number;
  onSubjects: () => void;
  onToast: (text: string) => void;
  findMore: FindMore;
  /** The app may search on its own: it is online, nothing else is loading, and the feed is on the screen. */
  canSearch: boolean;
  online: boolean;
  onEditSteps: (id: SubjectId) => void;
  /** New videos are on their way. */
  updating: boolean;
}

export function Home({ app, tab, onTab, feed, onFeed, day, today, explore, onRemoveTopic, onSearch, onCourse, line, message, onOpen, onDone, onNotDone, onSteps, onSettings, onRevise, onPlan, onPractice, now, onSubjects, onToast, findMore, canSearch, online, onEditSteps, updating }: HomeProps) {
  const { data } = app, followed = data.settings!.subjects;
  const shown: SubjectId[] = tab === 'all' ? followed : [tab];
  // The feed stays still while a person scrolls. Videos that arrive later are added at the end,
  // and the order only starts fresh with a new version, subject or day.
  const kept = useRef<{ key: string; items: FeedItem[] }>({ key: '', items: [] });
  const key = [data.version, shown.join(), day].join('|');
  const items = useMemo(() => {
    const fresh = buildFeed({ videos: [...data.videos.values()], paths: shown.map((id) => pathOf(data, id)), removed: data.removed, langs: data.settings!.langs, gone: data.gone, day, focus: focusOf(data.settings!), courses: coursesInOrder(data.playlists, data.videos) });
    const old = kept.current.key === key ? kept.current.items : [];
    const has = new Set(old.map((i) => i.video.id));
    kept.current = { key, items: [...old, ...fresh.filter((i) => !has.has(i.video.id))] };
    return kept.current.items;
  }, [key, data.videos]);
  const resume = unfinished(data, shown), due = feed === 'steps' ? reviseNow(data, shown, now()).length : 0;
  // The plan is for all subjects, so it is not in the feed of one.
  const mayPlan = feed === 'steps' && (tab === 'all' || followed.length === 1) && data.videos.size > 0, plan = planNow(data, now()), planned = plan && planState(data, plan, now());
  const nextNames = shown.flatMap((id) => nextStep(pathOf(data, id))?.name ?? []);

  // A step the person made needs videos to open the next one. When there are too few, the app looks for them, once a day.
  const [looked, setLooked] = useState<Record<string, 'busy' | 'done' | Problem>>({});
  const ownStep = (id: SubjectId) => { const step = currentStep(pathOf(data, id)); return step?.own && !step.main.length ? step : undefined; };
  const lookOf = (id: SubjectId) => { const step = ownStep(id)!; return [id, step.id, step.name, today].join('|'); };
  const left = (id: SubjectId) => items.filter((i) => i.video.subject === id && i.why !== 'next' && !data.removed.has(i.video.id) && !isDone(data, i.video.id)).length;
  const missing = (id: SubjectId) => { const path = pathOf(data, id); return (nextStep(path) ? NEED - (path.count ?? 0) : NEED) - left(id); };
  const hungry = canSearch && feed === 'steps' ? shown.find((id) => ownStep(id) && !looked[lookOf(id)] && missing(id) > 0) : undefined;
  const look = hungry && lookOf(hungry);
  useEffect(() => {
    if (!hungry || !look) return;
    const now = (state: 'busy' | 'done' | Problem) => setLooked((all) => ({ ...all, [look]: state }));
    now('busy');
    void findMore(hungry, missing(hungry)).then((r) => now(typeof r === 'number' ? 'done' : r));
  }, [look]);
  const searching = tab !== 'all' && ownStep(tab) !== undefined && (hungry === tab || looked[lookOf(tab)] === 'busy');

  /** In place of the feed, when a step the person made has no videos. */
  const nothing = (id: SubjectId) => {
    const step = ownStep(id)!, state = looked[lookOf(id)];
    if (searching) return <Message title="Looking for videos" text={`The app is searching YouTube for ${step.name}.`} />;
    if (!online || state === 'offline') return <Message title="No videos yet" text="Connect to the internet, and the app looks for videos." />;
    if (state === 'limit') return <Message title="No videos yet" text="Today's searches are used up. The app looks again tomorrow." />;
    if (state && state !== 'done' && state !== 'busy') return <Message title="No videos yet" text={`${PROBLEMS[state].title}. Tap “Find more videos for this step” to try again.`} />;
    return <Message title="No videos found" text={`YouTube has nothing that fits “${step.name}”. Use other words in its name, or choose lessons yourself.`}><button class="button" onClick={() => onEditSteps(id)}>Edit steps</button></Message>;
  };
  // Not when they were all finished.
  const isBare = tab !== 'all' && ownStep(tab) !== undefined && !left(tab) && !pathOf(data, tab).count && !items.some((i) => i.why === 'next');

  // The names can be wider than the screen. The chosen one is always shown whole.
  const names = useRef<HTMLElement>(null), cards = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const row = names.current!, on = row.querySelector<HTMLElement>('[aria-pressed=true]');
    if (on) row.scrollLeft = on.offsetLeft - row.offsetLeft - (row.clientWidth - on.offsetWidth) / 2;
  }, [tab, followed.join()]);

  return (
    <main>
      <header class="top">
        <Sideways label="Subjects" row={names}>
          {followed.length > 1 && <button aria-pressed={tab === 'all'} onClick={() => onTab('all')}>All</button>}
          {followed.map((id) => <button key={id} aria-pressed={tab === id} onClick={() => onTab(id)}>{subject(id).name}</button>)}
        </Sideways>
        <button class="add" aria-label="Your subjects" onClick={onSubjects}><Icon name="plus" /></button>
        <button class="round" aria-label="Settings" onClick={onSettings}><Icon name="settings" /></button>
      </header>
      {line}
      {!followed.length ? <Message title="Choose what to learn" text="Pick a ready-made subject, or make your own."><button class="button main" onClick={onSubjects}>Choose subjects</button></Message> : <>
      <div class="feeds" role="group" aria-label="Feed">
        <button aria-pressed={feed === 'steps'} onClick={() => onFeed('steps')}>My steps</button>
        <button aria-pressed={feed === 'explore'} onClick={() => onFeed('explore')}>Explore</button>
        <button aria-pressed={feed === 'courses'} onClick={() => onFeed('courses')}>Courses</button>
      </div>
      <div class="where">
        {feed !== 'steps' ? null : tab === 'all'
          ? <Sideways class="steps-row" steps row={cards}>{followed.map((id) => <SubjectCard key={id} data={data} id={id} onOpen={() => onTab(id)} />)}</Sideways>
          : <StepPanel key={tab} app={app} id={tab} searching={searching} onOpen={onOpen} onDone={onDone} onNotDone={onNotDone} onPractice={() => onPractice(tab)} onSteps={() => onSteps(tab)} onCourse={onCourse} onToast={onToast} findMore={findMore} />}
        {due > 0 && <button class="to-revise" onClick={onRevise}><Icon name="bulb" /><b>{`${due} ${due === 1 ? 'lesson' : 'lessons'} to revise`}</b><Icon name="on" /></button>}
        {resume && <Row video={resume.v} place={resume.p} tag="Continue watching" detail={`${minutes(resume.v.seconds - resume.p.at)} left`} onOpen={() => onOpen(resume.v)} />}
      </div>
      {message ?? (feed === 'courses' ? <Courses app={app} shown={shown} onCourse={onCourse} onOpen={onOpen} /> : feed === 'explore' ? (
        <Explore app={app} shown={shown} today={today} state={explore} onOpen={onOpen} onDone={onDone} onRemove={onRemoveTopic} onSearch={onSearch} />
      ) : (updating || (online && !canSearch && isBare && !looked[lookOf(tab as SubjectId)])) && !items.length ? <Message title="Getting your lessons" text="This takes a few seconds the first time." />
        : isBare ? nothing(tab as SubjectId)
        : !items.length && ![...data.videos.values()].some((v) => shown.includes(v.subject)) ? <Message title="No lessons here yet" text="Connect to the internet, and the app gets them for you." /> : (
        <>
          <div class="above-feed">
            <Source />
            {mayPlan && (
              <button aria-label={planned?.next ? `Today's plan, ${planned.done} of ${planned.all} done` : undefined} onClick={onPlan}>
                <Icon name={planned && !planned.next ? 'tick' : 'clock'} />{!planned ? 'Plan today' : planned.next ? `Today: ${planned.done} of ${planned.all}` : 'Plan done'}
              </button>
            )}
          </div>
          <FeedList key={`${tab}-${data.version}`} data={data} items={items} showSubject={shown.length > 1} onOpen={onOpen} onDone={onDone} />
          <footer>
            <p class="quiet">
              {`That is everything for ${shown.length > 1 ? 'these steps' : 'this step'}.${nextNames.length ? ` Finish ${shown.length === 1 && currentStep(pathOf(data, shown[0]!))?.main.length === 0 ? 'five videos' : 'the main lessons'} to open ${listed(nextNames)}.` : ''}`}
            </p>
          </footer>
        </>
      ))}
      </>}
    </main>
  );
}
