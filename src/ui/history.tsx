import { useState } from 'preact/hooks';
import { allDone } from '../feed/path';
import { byDay } from '../history/build';
import { isDone, type AppData } from './data';
import { clock } from './format';
import { Icon, Row, Sheet, Source } from './parts';

const PAGE = 40;

/** Everything that was watched, by day. It never changes what the feeds show. */
export function HistoryScreen({ app, now, covered, onBack, onOpen, onRemoved, onCleared }: { app: AppData; now: () => number; covered: boolean; onBack: () => void; onOpen: (id: string) => void; onRemoved: () => void; onCleared: () => void }) {
  const { data } = app, { history, videos, places } = data;
  const [text, setText] = useState('');
  const [shown, setShown] = useState(PAGE);
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(false);

  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const known = [...history.values()].filter((w) => videos.has(w.id));
  const found = known.filter((w) => { const v = videos.get(w.id)!, all = `${v.title} ${v.channelTitle}`.toLowerCase(); return words.every((x) => all.includes(x)); });
  let left = shown;
  const days = byDay(found, [...allDone(data.paths)], now()).flatMap((d) => { const list = d.list.slice(0, left); left -= list.length; return list.length ? [{ ...d, list }] : []; });
  const how = (id: string) => { const p = places.get(id); return isDone(data, id) ? 'finished' : p ? `stopped at ${clock(p.at)}` : 'watched'; };

  return (
    <section class="screen" aria-label="History" aria-hidden={covered || undefined} inert={covered}>
      <div class="inner">
        <div class="bar">
          <button class="back" onClick={onBack}><Icon name="back" />Back to Saved</button>
          {history.size > 0 && <button class="back" onClick={() => setEditing(!editing)}>{editing ? 'Finish editing' : 'Edit'}</button>}
        </div>
        <div class="page history">
          <h1>History</h1>
          {history.size === 0 && <p class="quiet">Nothing here yet. Videos you watch are kept here with their day. Shorts are not.</p>}
          {known.length > 0 && <Source />}
          {known.length > 0 && <div class="find"><input type="search" aria-label="Search in History" placeholder="Search in History" autocomplete="off" value={text} onInput={(e) => { setText(e.currentTarget.value); setShown(PAGE); }} /></div>}
          {known.length > 0 && !found.length && <p class="quiet">No video in your History has these words.</p>}
          {days.map((d) => (
            <div key={d.name} class="day">
              <h2>{d.name}</h2>
              <div class="feed">
                {d.list.map(({ id }) => {
                  const v = videos.get(id)!, row = <Row key={id} video={v} place={places.get(id)} detail={`${v.channelTitle}, ${how(id)}`} onOpen={onOpen} />;
                  return editing ? <div key={id} class="removable">{row}<button class="round" aria-label={`Remove ${v.title} from History`} onClick={() => { app.forgetWatched(id); onRemoved(); }}><Icon name="cross" /></button></div> : row;
                })}
              </div>
            </div>
          ))}
          {found.length > shown && <button class="link" onClick={() => setShown(shown + PAGE)}>Show older videos</button>}
          {known.length < history.size && <p class="quiet note">Some videos are not shown. They need internet, or YouTube no longer has them.</p>}
          {editing && history.size > 0 && <button class="button wide delete-text clear" onClick={() => setAsking(true)}>Clear History</button>}
        </div>
      </div>
      {asking && (
        <Sheet onClose={() => setAsking(false)}>
          <h2>Clear History?</h2>
          <p class="quiet">The list of what you watched will be gone. Your steps, saved videos, and where you stopped stay as they are.</p>
          <div class="buttons">
            <button class="button" onClick={() => setAsking(false)}>Keep it</button>
            <button class="button delete" onClick={() => { setAsking(false); setEditing(false); setText(''); app.clearHistory(); onCleared(); }}>Clear</button>
          </div>
        </Sheet>
      )}
    </section>
  );
}
