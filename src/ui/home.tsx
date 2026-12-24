import type { ComponentChildren } from 'preact';
import { useMemo, useRef } from 'preact/hooks';
import { subject } from '../catalog/subjects';
import { buildFeed } from '../feed/build';
import { currentStep, stepIndex } from '../feed/path';
import type { FeedItem, SubjectId, Topic, Video } from '../types';
import { pathOf, progress, type AppData, type Data } from './data';
import { minutes } from './format';
import { courseForStep, Courses } from './courses';
import { Explore, type ExploreState } from './explore';
import { FeedList } from './feed-list';
import { Icon, Row } from './parts';

export type Tab = 'all' | SubjectId;
export type FeedName = 'steps' | 'explore' | 'courses';

function Bars({ done, all }: { done: number; all: number }) {
  return <span class="bars">{Array.from({ length: all }, (_, i) => <i key={i} class={i < done ? 'full' : ''} />)}</span>;
}

/** A small card for a subject in All. The cards share one row, so more subjects take no more height. */
function SubjectCard({ data, id, onOpen }: { data: Data; id: SubjectId; onOpen: () => void }) {
  const s = subject(id), path = pathOf(data, id), step = currentStep(path);
  const { done, all } = progress(data, id);
  const name = step?.name ?? 'All steps finished', at = `${stepIndex(path) + 1} of ${s.steps.length}`;
  return (
    <button class="step-card" aria-label={step ? `${s.name}, step ${at}: ${name}. ${done} of ${all} main lessons done` : `${s.name}: ${name}`} onClick={onOpen}>
      <span class="head"><span data-subject>{s.name}</span>{step && <span>{at}</span>}</span>
      <b>{name}</b>
      {step && <Bars done={done} all={all} />}
    </button>
  );
}

function StepPanel({ app, id, onSteps, onCourse, onToast }: { app: AppData; id: SubjectId; onSteps: () => void; onCourse: (id: string) => void; onToast: (text: string) => void }) {
  const s = subject(id), path = pathOf(app.data, id), k = stepIndex(path), step = s.steps[k];
  if (!step) {
    return (
      <section class="panel large">
        <h2>All steps finished</h2>
        <p class="quiet">You can go back to any step.</p>
        <div class="buttons"><button class="button wide" onClick={onSteps}>See all steps</button></div>
      </section>
    );
  }
  const { done, all } = progress(app.data, id), next = s.steps[k + 1], finished = done >= all;
  const course = courseForStep(app.data, id, step.id);
  const skip = () => { app.skip(id); onToast(`Moved on from ${step.name}.`); };
  return (
    <section class="panel large">
      <span class="quiet">Step {k + 1} of {s.steps.length}</span>
      <h2>{step.name}</h2>
      <p class="quiet">{`${done} of ${all} main lessons done.${next && !finished ? ` Finish them to open ${next.name}.` : ''}${step.note ? ` ${step.note}` : ''}`}</p>
      <Bars done={done} all={all} />
      <div class="buttons">
        {finished && <button class="button main wide" onClick={skip}>{next ? `Open ${next.name}` : 'Finish this path'}</button>}
        {path.easy && <button class="button wide" onClick={() => { app.showAll(id); onToast('Showing all videos.'); }}>Easier videos are on. Show all videos</button>}
        <button class={finished ? 'button wide' : 'button'} onClick={onSteps}>See all steps</button>
        {!finished && <button class="button" onClick={skip}>I know this step</button>}
        {course && <button class="button wide" onClick={() => onCourse(course.course.id)}>{`Follow a course: ${course.course.name}`}</button>}
      </div>
    </section>
  );
}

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
  onSteps: (id: SubjectId) => void;
  onSettings: () => void;
  onToast: (text: string) => void;
}

export function Home({ app, tab, onTab, feed, onFeed, day, today, explore, onRemoveTopic, onSearch, onCourse, line, message, onOpen, onDone, onSteps, onSettings, onToast }: HomeProps) {
  const { data } = app, followed = data.settings!.subjects;
  const shown: SubjectId[] = tab === 'all' ? followed : [tab];
  // The feed stays still while a person scrolls. Videos that arrive later are added at the end,
  // and the order only starts fresh with a new version, subject or day.
  const kept = useRef<{ key: string; items: FeedItem[] }>({ key: '', items: [] });
  const key = [data.version, shown.join(), day].join('|');
  const items = useMemo(() => {
    const fresh = buildFeed({ videos: [...data.videos.values()], paths: shown.map((id) => pathOf(data, id)), removed: data.removed, langs: data.settings!.langs, gone: data.gone, day });
    const old = kept.current.key === key ? kept.current.items : [];
    const has = new Set(old.map((i) => i.video.id));
    kept.current = { key, items: [...old, ...fresh.filter((i) => !has.has(i.video.id))] };
    return kept.current.items;
  }, [key, data.videos]);
  const resume = [...data.places.values()].sort((a, b) => b.when - a.when).map((p) => ({ p, v: data.videos.get(p.id) }))
    .find(({ v }) => v && shown.includes(v.subject) && !data.removed.has(v.id) && !pathOf(data, v.subject).done.includes(v.id));
  const nextNames = shown.flatMap((id) => subject(id).steps[stepIndex(pathOf(data, id)) + 1]?.name ?? []);

  return (
    <main>
      <header class="top">
        <nav aria-label="Subjects">
          {followed.length > 1 && <button aria-pressed={tab === 'all'} onClick={() => onTab('all')}>All</button>}
          {followed.map((id) => <button key={id} aria-pressed={tab === id} onClick={() => onTab(id)}>{subject(id).name}</button>)}
        </nav>
        <button class="round" aria-label="Settings" onClick={onSettings}><Icon name="settings" /></button>
      </header>
      {line}
      <div class="feeds" role="group" aria-label="Feed">
        <button aria-pressed={feed === 'steps'} onClick={() => onFeed('steps')}>My steps</button>
        <button aria-pressed={feed === 'explore'} onClick={() => onFeed('explore')}>Explore</button>
        <button aria-pressed={feed === 'courses'} onClick={() => onFeed('courses')}>Courses</button>
      </div>
      <div class="where">
        {feed !== 'steps' ? null : tab === 'all'
          ? <div class="steps-row" data-steps>{followed.map((id) => <SubjectCard key={id} data={data} id={id} onOpen={() => onTab(id)} />)}</div>
          : <StepPanel app={app} id={tab} onSteps={() => onSteps(tab)} onCourse={onCourse} onToast={onToast} />}
        {resume?.v && <Row video={resume.v} place={resume.p} tag="Continue watching" detail={`${minutes(resume.v.seconds - resume.p.at)} left`} onOpen={() => onOpen(resume.v!)} />}
      </div>
      {message ?? (feed === 'courses' ? <Courses app={app} shown={shown} onCourse={onCourse} onOpen={onOpen} /> : feed === 'explore' ? (
        <Explore app={app} shown={shown} today={today} state={explore} onOpen={onOpen} onDone={onDone} onRemove={onRemoveTopic} onSearch={onSearch} />
      ) : (
        <>
          <FeedList key={`${tab}-${data.version}`} data={data} items={items} showSubject={shown.length > 1} onOpen={onOpen} onDone={onDone} />
          <footer>
            <p class="quiet">
              {`That is everything for ${shown.length > 1 ? 'these steps' : 'this step'}.${nextNames.length ? ` Finish the main lessons to open ${nextNames.join(' and ')}.` : ''}`}
            </p>
            <p class="quiet">Videos and pictures from YouTube</p>
          </footer>
        </>
      ))}
    </main>
  );
}
