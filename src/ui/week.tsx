import { useState } from 'preact/hooks';
import { isKnown, subject } from '../catalog/subjects';
import { inWeek, isIn, weekAt } from '../history/week';
import type { SubjectId, Video } from '../types';
import type { AppData, Data } from './data';
import { minutes, videoCount } from './format';
import { Icon, Row, Source } from './parts';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const count = (n: number, one: string, end: string) => `${n} ${one}${n === 1 ? '' : 's'} ${end}`;
export const finishedNow = (d: Data, now: number): number => inWeek(d.history.values(), weekAt(now, 0)).length;

/** What was finished from Monday to Sunday. Only what was, without a goal. */
export function WeekScreen({ app, now, covered, onBack, onOpen }: { app: AppData; now: () => number; covered: boolean; onBack: () => void; onOpen: (id: string) => void }) {
  const { data } = app, [back, setBack] = useState(0), week = weekAt(now(), back);
  const seen = inWeek(data.history.values(), week), videos = seen.flatMap((w) => data.videos.get(w.id) ?? []);
  const perDay = DAYS.map((_, k) => seen.filter((w) => (new Date(w.doneAt!).getDay() + 6) % 7 === k).length), most = Math.max(1, ...perDay);
  const practised = [...data.practice.values()].filter((p) => isIn(p.doneAt, week) && isKnown(p.id.split('|')[0] as SubjectId)), notes = [...data.notes.values()].filter((n) => isIn(n.when, week)).length;
  const first = Math.min(...[...data.history.values(), ...data.practice.values()].flatMap((x) => x.doneAt ?? []));
  const bySubject = new Map<SubjectId, Video[]>();
  for (const id of data.settings!.subjects) if (videos.some((v) => v.subject === id)) bySubject.set(id, []); // in the person's order
  for (const v of videos) bySubject.set(v.subject, [...(bySubject.get(v.subject) ?? []), v]);
  const also = [...(practised.length ? [count(practised.length, 'practice task', 'done')] : []), ...(notes ? [count(notes, 'note', 'written')] : [])];
  return (
    <section class="screen" aria-label="Your week" aria-hidden={covered || undefined} inert={covered}>
      <div class="inner">
        <div class="bar">
          <button class="back" onClick={onBack}><Icon name="back" />Back to Saved</button>
          <span class="turn">
            <button class="round" aria-label="The week before" disabled={!(first < week.from)} onClick={() => setBack(back + 1)}><Icon name="back" /></button>
            <button class="round" aria-label="The week after" disabled={back === 0} onClick={() => setBack(back - 1)}><Icon name="on" /></button>
          </span>
        </div>
        <div class="page week">
          <h1>Your week</h1>
          <p class="quiet dates">{week.name}</p>
          <div class="panel large sum">
            {seen.length > 0 ? <b>{`${videoCount(seen.length)}, ${minutes(videos.reduce((s, v) => s + v.seconds, 0))}`}</b> : <b>Nothing finished in this week yet.</b>}
            {also.length > 0 && <span class="quiet">{also.join(', ')}</span>}
            <div class="days" role="img" aria-label={DAYS.flatMap((d, k) => (perDay[k] ? `${d} ${perDay[k]}` : [])).join(', ') || 'No day yet'}>
              {DAYS.map((d, k) => <span key={d}><i style={{ height: `${perDay[k] ? Math.max(14, (perDay[k]! / most) * 100) : 0}%` }} class={perDay[k] ? 'full' : ''} /><small>{d.slice(0, 2)}</small></span>)}
            </div>
          </div>
          {videos.length > 0 && <Source />}
          {[...bySubject].map(([id, list]) => (
            <div key={id}>
              <h2>{subject(id).name}</h2>
              <div class="feed">{list.map((v) => <Row key={v.id} video={v} detail={`${v.channelTitle}, ${minutes(v.seconds)}`} onOpen={onOpen} />)}</div>
            </div>
          ))}
          {practised.length > 0 && (
            <>
              <h2>Practised</h2>
              <ul class="practised">{practised.map((p) => { const [id, step] = p.id.split('|') as [SubjectId, string], s = subject(id); return <li key={p.id}><Icon name="tick" /><span><b>{s.steps.find((x) => x.id === step)?.name ?? s.name}</b><span class="quiet">{s.name}</span></span></li>; })}</ul>
            </>
          )}
          {videos.length < seen.length && <p class="quiet note">Some videos are not shown. They need internet, or YouTube no longer has them.</p>}
        </div>
      </div>
    </section>
  );
}
