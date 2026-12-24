import { useEffect, useRef, useState } from 'preact/hooks';
import { subject } from '../catalog/subjects';
import type { FeedItem, Video } from '../types';
import { pathOf, type Data } from './data';
import { Icon, Picture, Row } from './parts';

const PAGE = 12;

const tagOf = (i: FeedItem) => (i.why === 'main' ? 'Main lesson' : i.why === 'next' ? `From the next step: ${i.stepName}` : i.why === 'topic' ? i.stepName : undefined);

/** The scrolling list of videos, shared by My steps and Explore. */
export function FeedList({ data, items, showSubject, onOpen, onDone }: { data: Data; items: FeedItem[]; showSubject: boolean; onOpen: (v: Video) => void; onDone: (v: Video) => void }) {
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
          if (item.why !== 'main' && i % 3 !== 0) return <Row key={video.id} card video={video} place={place} tag={tag} detail={from} onOpen={() => onOpen(video)} />;
          return (
            <article key={video.id} class="big" data-card={video.id}>
              <button data-open={video.id} aria-label={`Watch ${video.title}`} onClick={() => onOpen(video)}><Picture large video={video} place={place} /></button>
              <div class="about">
                <button tabIndex={-1} onClick={() => onOpen(video)}>
                  {tag && <span class="tag">{tag}</span>}
                  <span class="title">{video.title}</span>
                  <span class="quiet">{from}</span>
                </button>
                <button class="tick" onClick={() => onDone(video)}><Icon name="tick" />Done</button>
              </div>
            </article>
          );
        })}
      </div>
      <div ref={end} />
    </>
  );
}
