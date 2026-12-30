import { isDone, type AppData } from './data';
import { minutes, videoCount } from './format';
import { noteCount } from './notes';
import { Icon, Row, Source } from './parts';

/** Videos kept for later, newest first. */
export function SavedList({ app, onOpen, onHistory, onNotes }: { app: AppData; onOpen: (id: string) => void; onHistory: () => void; onNotes: () => void }) {
  const { saved, videos, places } = app.data;
  const notes = noteCount(app.data), watched = app.data.history.size;
  const known = saved.flatMap((s) => videos.get(s.id) ?? []);
  const unfinished = [...places.values()].sort((a, b) => b.when - a.when).flatMap((p) => videos.get(p.id) ?? [])
    .filter((v) => !app.data.removed.has(v.id) && !isDone(app.data, v.id));
  return (
    <>
    <section class="page" aria-label="Saved videos">
      <h1>Saved</h1>
      <ul class="lists">
        <li><button onClick={onHistory}><Icon name="history" /><b>History</b><span class="quiet">{watched ? videoCount(watched) : 'None yet'}</span><Icon name="on" /></button></li>
        <li><button onClick={onNotes}><Icon name="note" /><b>Notes</b><span class="quiet">{notes ? `${notes} ${notes === 1 ? 'note' : 'notes'}` : 'None yet'}</span><Icon name="on" /></button></li>
      </ul>
      {saved.length === 0 && <p class="quiet">Nothing saved yet. Press Save on a video to keep it here.</p>}
      {known.length > 0 && <Source />}
      <div class="feed">
        {known.map((v) => <Row key={v.id} dated video={v} place={places.get(v.id)} detail={`${v.channelTitle}, ${minutes(v.seconds)}`} onOpen={onOpen} />)}
      </div>
      {known.length < saved.length && <p class="quiet">Some saved videos need internet before they can be shown.</p>}
      {saved.length > 0 && <p class="quiet note">Saved keeps the video here. It does not download it.</p>}
    </section>
    {unfinished.length > 0 && (
      <section class="page unfinished" aria-label="Not finished yet">
        <h2>Not finished yet</h2>
        {known.length === 0 && <Source />}
        <div class="feed">
          {unfinished.map((v) => <Row key={v.id} video={v} place={places.get(v.id)} detail={`${minutes(v.seconds - places.get(v.id)!.at)} left`} onOpen={onOpen} />)}
        </div>
      </section>
    )}
    </>
  );
}
