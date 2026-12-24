import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { subject } from '../catalog/subjects';
import { buildFeed } from '../feed/build';
import { currentStep, stepIndex } from '../feed/path';
import type { FeedItem, SubjectId } from '../types';
import { pathOf, progress, type AppData, type Data } from './data';
import { minutes } from './format';
import { Icon, Picture, Row } from './parts';

export type Tab = 'all' | SubjectId;
const PAGE = 12;

function Bars({ done, all }: { done: number; all: number }) {
  return <span class="bars">{Array.from({ length: all }, (_, i) => <i key={i} class={i < done ? 'full' : ''} />)}</span>;
}

/** One line for a subject in All. */
function SubjectRow({ data, id, onOpen }: { data: Data; id: SubjectId; onOpen: () => void }) {
  const s = subject(id), path = pathOf(data, id), step = currentStep(path);
  return (
    <button class="panel" onClick={onOpen}>
      <span class="quiet">{step ? `${s.name}, step ${stepIndex(path) + 1} of ${s.steps.length}` : s.name}</span>
      <b>{step?.name ?? 'All steps finished'}</b>
      {step && <Bars {...progress(data, id)} />}
    </button>
  );
}

function StepPanel({ app, id, onSteps, onToast }: { app: AppData; id: SubjectId; onSteps: () => void; onToast: (text: string) => void }) {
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
      </div>
    </section>
  );
}

const tagOf = (i: FeedItem) => (i.why === 'main' ? 'Main lesson' : i.why === 'next' ? `From the next step: ${i.stepName}` : undefined);

function FeedList({ data, items, showSubject, onOpen, onDone }: { data: Data; items: FeedItem[]; showSubject: boolean; onOpen: (id: string) => void; onDone: (id: string) => void }) {
  const canWatchScroll = typeof IntersectionObserver !== 'undefined';
  const [shown, setShown] = useState(canWatchScroll ? PAGE : Infinity);
  const end = useRef<HTMLDivElement>(null);
  const more = shown < items.length;
  useEffect(() => {
    if (!more || !canWatchScroll) return;
    const o = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) setShown((n) => n + PAGE); }, { rootMargin: '900px' });
    o.observe(end.current!);
    return () => o.disconnect();
  }, [more, shown]);

  const isLeft = ({ video }: FeedItem) => !data.removed.has(video.id) && !pathOf(data, video.subject).done.includes(video.id);
  return (
    <>
      <div class="feed">
        {items.slice(0, shown).map((item, i) => {
          if (!isLeft(item)) return null;
          const { video } = item, place = data.places.get(video.id), tag = tagOf(item);
          const from = `${showSubject ? `${subject(video.subject).name}, ` : ''}${video.channelTitle}`;
          if (item.why !== 'main' && i % 3 !== 0) return <Row key={video.id} card video={video} place={place} tag={tag} detail={from} onOpen={onOpen} />;
          return (
            <article key={video.id} class="big" data-card={video.id}>
              <button data-open={video.id} aria-label={`Watch ${video.title}`} onClick={() => onOpen(video.id)}><Picture large video={video} place={place} /></button>
              <div class="about">
                <button tabIndex={-1} onClick={() => onOpen(video.id)}>
                  {tag && <span class="tag">{tag}</span>}
                  <span class="title">{video.title}</span>
                  <span class="quiet">{from}</span>
                </button>
                <button class="tick" onClick={() => onDone(video.id)}><Icon name="tick" />Done</button>
              </div>
            </article>
          );
        })}
      </div>
      <div ref={end} />
    </>
  );
}

interface HomeProps {
  app: AppData;
  tab: Tab;
  onTab: (t: Tab) => void;
  day: string;
  /** Shown above the feed, for example "You are offline". */
  line?: ComponentChildren;
  /** Shown in place of the feed when nothing is saved on the phone. */
  message?: ComponentChildren;
  onOpen: (id: string) => void;
  onDone: (id: string) => void;
  onSteps: (id: SubjectId) => void;
  onSettings: () => void;
  onToast: (text: string) => void;
}

export function Home({ app, tab, onTab, day, line, message, onOpen, onDone, onSteps, onSettings, onToast }: HomeProps) {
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
      <div class="where">
        {tab === 'all'
          ? followed.map((id) => <SubjectRow key={id} data={data} id={id} onOpen={() => onTab(id)} />)
          : <StepPanel app={app} id={tab} onSteps={() => onSteps(tab)} onToast={onToast} />}
        {resume?.v && <Row video={resume.v} place={resume.p} tag="Continue watching" detail={`${minutes(resume.v.seconds - resume.p.at)} left`} onOpen={onOpen} />}
      </div>
      {message ?? (
        <>
          <FeedList key={`${tab}-${data.version}`} data={data} items={items} showSubject={shown.length > 1} onOpen={onOpen} onDone={onDone} />
          <footer>
            <p class="quiet">
              {`That is everything for ${shown.length > 1 ? 'these steps' : 'this step'}.${nextNames.length ? ` Finish the main lessons to open ${nextNames.join(' and ')}.` : ''}`}
            </p>
            <p class="quiet">Videos and pictures from YouTube</p>
          </footer>
        </>
      )}
    </main>
  );
}
