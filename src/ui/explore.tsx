import { useMemo } from 'preact/hooks';
import { coursesInOrder } from '../courses/build';
import { buildExplore } from '../explore/build';
import type { SubjectId, Topic, Video } from '../types';
import type { Problem } from '../youtube/client';
import { pathOf, type AppData } from './data';
import { FeedList } from './feed-list';
import { PROBLEMS } from './message';

export interface ExploreState { loading: boolean; problem: Problem | null }

interface ExploreProps {
  app: AppData;
  shown: SubjectId[];
  today: string;
  state: ExploreState;
  onOpen: (v: Video) => void;
  onDone: (v: Video) => void;
  onRemove: (t: Topic) => void;
  onSearch: () => void;
}

/** A mixed feed from the person's topics and our channels. It ends after 30 videos a day. */
export function Explore({ app, shown, today, state, onOpen, onDone, onRemove, onSearch }: ExploreProps) {
  const { data } = app;
  const topics = data.topics.filter((t) => t.subjects.some((s) => shown.includes(s)));
  // Finished and removed videos are taken out by the list, so the rest does not move.
  const items = useMemo(() => buildExplore({
    videos: data.videos.values(), paths: shown.map((id) => ({ ...pathOf(data, id), done: [] })), removed: new Set(), langs: data.settings!.langs, today, inCourse: new Set(coursesInOrder(data.playlists, data.videos).flat()),
    topics: topics.map((topic) => ({ topic, videos: data.topicVideos.get(topic.id)?.videos ?? [] })),
  }), [data.exploreVersion, data.version, shown.join(), today]);
  const { problem } = state;
  const empty = topics.filter((t) => data.topicVideos.get(t.id)?.videos.length === 0).map((t) => t.text);

  return (
    <>
      <section class="topics-bar" aria-label="Your topics">
        {topics.length > 0 && (
          <div class="ideas">
            {topics.map((t) => <span key={t.id} class="chip topic">{t.text}<button aria-label={`Remove ${t.text}`} onClick={() => onRemove(t)}>×</button></span>)}
          </div>
        )}
        {topics.length === 0 && <p class="quiet">Explore mixes videos from your channels. To see your own topics here too: Search for something you like, then tap Add to Explore.</p>}
        <button class="link" onClick={onSearch}>Find a topic</button>
        {!state.loading && empty.length > 0 && <p class="quiet">{`No good videos for ${empty.join(' and ')} today. Try other words if this happens often.`}</p>}
        {problem && problem !== 'offline' && <p class="quiet">{problem === 'limit' ? "Today's searches are used up, so there are no new videos for your topics yet." : `${PROBLEMS[problem].title}, so there are no new videos for your topics yet.`}</p>}
      </section>
      {state.loading
        ? <p class="message quiet" role="status">Looking for new videos for your topics</p>
        : (
          <>
            <FeedList key={`${shown.join()}-${data.exploreVersion}-${data.version}`} data={data} items={items} showSubject={false} onOpen={onOpen} onDone={onDone} />
            <footer>
              <p class="quiet">That is the end for today. Explore changes every day.</p>
              <p class="quiet">Videos and pictures from YouTube</p>
            </footer>
          </>
        )}
    </>
  );
}
