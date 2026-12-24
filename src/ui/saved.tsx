import type { AppData } from './data';
import { minutes } from './format';
import { Row } from './parts';

/** Videos kept for later, newest first. */
export function SavedList({ app, onOpen }: { app: AppData; onOpen: (id: string) => void }) {
  const { saved, videos, places } = app.data;
  const known = saved.flatMap((s) => videos.get(s.id) ?? []);
  return (
    <section class="page" aria-label="Saved videos">
      <h1>Saved</h1>
      {saved.length === 0 && <p class="quiet">Nothing saved yet. Press Save on a video to keep it here.</p>}
      <div class="feed">
        {known.map((v) => <Row key={v.id} video={v} place={places.get(v.id)} detail={`${v.channelTitle}, ${minutes(v.seconds)}`} onOpen={onOpen} />)}
      </div>
      {known.length < saved.length && <p class="quiet">Some saved videos need internet before they can be shown.</p>}
      {saved.length > 0 && <p class="quiet note">Saved keeps the video here. It does not download it.</p>}
    </section>
  );
}
