import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { remaining } from '../feed/path';
import { NOT_LOADED, type MountPlayer } from '../player/player';
import { buildShorts } from '../shorts/build';
import type { Video } from '../types';
import { pathOf, type AppData } from './data';
import { minutes } from './format';
import { CANNOT_PLAY } from './watch';
import { Detail, Icon, Row } from './parts';

const REST_AFTER = 10;

function ShortPlayer({ video, play, mountPlayer, onSeen, onCannotPlay }: { video: Video; play: boolean; mountPlayer: MountPlayer; onSeen: () => void; onCannotPlay: () => void }) {
  const holder = useRef<HTMLDivElement>(null);
  const [trouble, setTrouble] = useState(false);
  useLayoutEffect(() => {
    const player = mountPlayer(holder.current!, {
      id: video.id, start: 0, play, kids: video.kids,
      onState: (s) => { if (s === 'ended') onSeen(); }, // the next one waits for a tap
      onError: (code) => { if (CANNOT_PLAY.includes(code)) onCannotPlay(); else if (code === NOT_LOADED) setTrouble(true); },
    });
    return () => player.destroy();
  }, []);
  return (
    <>
      <div class="player short-player" ref={holder} />
      {trouble && <p class="trouble" role="alert">The player could not load. Check your internet.</p>}
    </>
  );
}

/** Shorts from our channels, one at a time. */
export function Shorts({ app, today, mountPlayer, onOpen }: { app: AppData; today: string; mountPlayer: MountPlayer; onOpen: (v: Video) => void }) {
  const { data } = app, { subjects, langs } = data.settings!;
  // Chosen when the page opens, so the list does not move while watching.
  const build = () => buildShorts({ videos: data.videos.values(), paths: subjects.map((id) => pathOf(data, id)), removed: data.removed, langs, today });
  const [queue, setQueue] = useState(build);
  useEffect(() => { if (!queue.length) setQueue(build()); }, [data.videos]); // the first videos can arrive while this page is open
  const [at, setAt] = useState(0);
  const [resting, setResting] = useState(false);
  const video = queue[at];

  const go = (count: boolean) => {
    setAt(at + 1);
    if (count && (at + 1) % REST_AFTER === 0) setResting(true);
  };
  const next = () => { app.seen(video!.id); go(true); };

  if (resting) {
    const last = queue[at - 1]!, path = pathOf(data, last.subject);
    const lesson = remaining(path, data.removed, langs, data.gone).map((id) => data.videos.get(id)).find((v) => v);
    return (
      <section class="page shorts" aria-label="Shorts">
        <h1>Shorts</h1>
        <div class="panel large ask">
          <h2>That was {REST_AFTER} Shorts</h2>
          <p class="quiet">{lesson ? 'A longer lesson on the same subject teaches you more:' : 'A good moment for a break.'}</p>
          {lesson && <Row dated video={lesson} place={data.places.get(lesson.id)} detail={`${lesson.channelTitle}, ${minutes(lesson.seconds)}`} onOpen={() => onOpen(lesson)} />}
          <button class="button wide" onClick={() => setResting(false)}>More Shorts</button>
        </div>
      </section>
    );
  }
  if (!video) {
    return (
      <section class="page shorts" aria-label="Shorts">
        <h1>Shorts</h1>
        <p class="quiet">No more Shorts for now. New ones come when your channels post them.</p>
      </section>
    );
  }
  const isSaved = data.saved.some((s) => s.id === video.id);
  return (
    <section class="page shorts" aria-label="Shorts">
      <div class="shorts-head"><h1>Shorts</h1><span class="quiet">{`${(at % REST_AFTER) + 1} of ${Math.min(REST_AFTER, queue.length - at + (at % REST_AFTER))}`}</span></div>
      <ShortPlayer key={video.id} video={video} play={at > 0} mountPlayer={mountPlayer} onSeen={() => app.seen(video.id)} onCannotPlay={() => { app.cannotPlay(video.id); go(false); }} />
      <div class="short-info">
        <b class="title">{video.title}</b>
        <Detail text={video.channelTitle} of={video} />
        <div class="short-buttons">
          <button class="button" aria-pressed={isSaved} onClick={() => app.toggleSaved(video.id)}><Icon name="save" />{isSaved ? 'Saved' : 'Save'}</button>
          <button class="button" onClick={() => { app.notUseful(video.id); go(true); }}>Not useful</button>
          <button class="button main" onClick={next}>Next</button>
        </div>
      </div>
    </section>
  );
}
