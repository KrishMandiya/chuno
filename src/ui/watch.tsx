import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { currentStep, remaining } from '../feed/path';
import { NOT_LOADED, type MountPlayer } from '../player/player';
import type { Video } from '../types';
import { pathOf, type AppData } from './data';
import { clock, minutes } from './format';
import { Icon, Row } from './parts';

const SAVE_EVERY = 5000;
/** Deleted, private, or not allowed outside YouTube. */
const CANNOT_PLAY = [100, 101, 150];

interface WatchProps {
  app: AppData;
  video: Video;
  mountPlayer: MountPlayer;
  onBack: () => void;
  onOpen: (id: string) => void;
  onDone: () => void;
  onTooHard: () => void;
  onNotUseful: () => void;
}

export function Watch({ app, video, mountPlayer, onBack, onOpen, onDone, onTooHard, onNotUseful }: WatchProps) {
  const { data } = app;
  const [start] = useState(() => data.places.get(video.id)?.at ?? 0);
  const [large, setLarge] = useState(false);
  const [trouble, setTrouble] = useState<string | null>(null);
  const holder = useRef<HTMLDivElement>(null);
  const leaving = useRef(false); // true when the video is finished or removed, so its place is not saved again
  const callbacks = useRef({ onDone, app });
  callbacks.current = { onDone, app };

  // A layout effect cleans up at once when the screen closes, so the place is saved before anything else happens.
  useLayoutEffect(() => {
    let started = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    const save = () => { if (started && !leaving.current) callbacks.current.app.remember(video.id, player.time()); };
    const player = mountPlayer(holder.current!, {
      id: video.id,
      start,
      onState(s) {
        clearInterval(timer);
        if (s === 'playing') { started = true; timer = setInterval(save, SAVE_EVERY); }
        if (s === 'paused') { started = true; save(); }
        if (s === 'ended') { leaving.current = true; callbacks.current.onDone(); }
      },
      onError(code) {
        if (CANNOT_PLAY.includes(code)) { leaving.current = true; callbacks.current.app.cannotPlay(video.id); setTrouble('This video cannot play here.'); }
        else setTrouble(code === NOT_LOADED ? 'The player could not load. Check your internet.' : 'The player had a problem. Go back and open the video again.');
      },
    });
    const onHide = () => { if (document.visibilityState === 'hidden') save(); };
    document.addEventListener('visibilitychange', onHide);
    addEventListener('pagehide', save);
    return () => {
      save();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onHide);
      removeEventListener('pagehide', save);
      player.destroy();
    };
  }, []);

  useEffect(() => {
    if (!large) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setLarge(false); };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [large]);

  const path = pathOf(data, video.subject), isSaved = data.saved.some((s) => s.id === video.id);
  const isMain = currentStep(path)?.main.includes(video.id);
  const next = remaining(path, data.removed, data.settings!.langs, data.gone).map((id) => data.videos.get(id)).find((v) => v && v.id !== video.id);
  const leave = (then: () => void) => () => { leaving.current = true; then(); };

  return (
    <section class={`screen watch${large ? ' max' : ''}`} aria-label="Watch">
      <div class="inner">
        <div class="bar">
          <button class="back" onClick={onBack}><Icon name="back" />Back to feed</button>
          <button class="back" aria-pressed={large} onClick={() => setLarge(!large)}>{large ? 'Normal view' : 'Large view'}</button>
        </div>
        <div class="player" ref={holder} />
        {!large && (
          <div class="body">
            {trouble && <p class="trouble" role="alert"><span>{trouble}</span> <a href={`https://www.youtube.com/watch?v=${video.id}`} target="_blank" rel="noopener">Open it on YouTube</a></p>}
            {isMain && <span class="tag">Main lesson</span>}
            <h1>{video.title}</h1>
            <p class="quiet">{`${video.channelTitle}, ${minutes(video.seconds)}${start ? `. Continues from ${clock(start)}` : ''}`}</p>
            <div class="buttons">
              <button class="button main" onClick={leave(onDone)}>Done</button>
              <button class="button" aria-pressed={isSaved} onClick={() => app.toggleSaved(video.id)}><Icon name="save" />{isSaved ? 'Saved' : 'Save'}</button>
              <button class="button" onClick={leave(onTooHard)}>Too hard</button>
              <button class="button" onClick={leave(onNotUseful)}>Not useful</button>
            </div>
            {next && (
              <>
                <h2>Next main lesson</h2>
                <Row video={next} place={data.places.get(next.id)} detail={`${next.channelTitle}, ${minutes(next.seconds)}`} onOpen={onOpen} />
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
