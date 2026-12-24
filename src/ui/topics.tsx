import { useEffect, useState } from 'preact/hooks';
import type { Video } from '../types';
import { clock } from './format';

const FIRST = 6;

/** The topics in a video. Tapping one jumps to it. */
export function Topics({ video, at, load, onJump }: { video: Video; at: number; load: (id: string) => Promise<void>; onJump: (seconds: number) => void }) {
  const { chapters } = video;
  const [failed, setFailed] = useState(false);
  const [all, setAll] = useState(false);
  useEffect(() => { if (!chapters) load(video.id).catch(() => setFailed(true)); }, []);

  if (!chapters) return <p class="quiet topics-note">{failed ? 'The topics could not be loaded.' : 'Looking for topics'}</p>;
  if (!chapters.length) return <p class="quiet topics-note">The creator added no timestamps to this video.</p>;
  const now = chapters.findLastIndex((c) => c.at <= at);
  return (
    <>
      <h2 id="topics">Topics in this video</h2>
      <ul class="topics" aria-labelledby="topics">
        {chapters.slice(0, all ? undefined : FIRST).map((c, i) => (
          <li key={c.at}><button aria-current={i === now ? 'true' : undefined} onClick={() => onJump(c.at)}><span class="time">{clock(c.at)}</span><span>{c.name}</span></button></li>
        ))}
      </ul>
      {!all && chapters.length > FIRST && <button class="link" onClick={() => setAll(true)}>Show all {chapters.length} topics</button>}
    </>
  );
}
