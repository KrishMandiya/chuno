import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { readLink } from '../courses/link';
import { courseWords, fitsFirst, MAX_LESSONS, readPlaylist, readVideos, type Read } from '../courses/own';
import { searchOwn } from '../search/own';
import { searchWords } from '../search/youtube';
import type { Store, Usage } from '../store/db';
import type { SubjectId, Video } from '../types';
import { YouTubeError, type Client, type Problem } from '../youtube/client';
import { pacificDate } from '../youtube/usage';
import { isHidden, type AppData } from './data';
import { minutes } from './format';
import { PROBLEMS, siteAddress } from './message';
import { Detail, Icon, Picture, Source } from './parts';
import { searchesLeft } from './search';
import { lessonCount } from './to-course';

const PAGE = 5;
interface Pasted { video?: Read; list?: Read & { more: boolean } }

/** A video that a tap puts in the course, or takes out again. */
function Pick({ video, on, onToggle }: { video: Video; on: boolean; onToggle: () => void }) {
  return (
    <button class="row pick" aria-pressed={on} onClick={onToggle}>
      <Picture video={video} />
      <span>
        <span class="title">{video.title}</span>
        <Detail text={`${video.channelTitle}, ${minutes(video.seconds)}`} of={video} />
      </span>
      <span class="mark"><Icon name={on ? 'tick' : 'plus'} /></span>
    </button>
  );
}

/** What gets the lessons: an own course, or a step. */
export interface Target {
  name: string;
  ids: string[];
  /** Added to a search, so that "loops" in a course called Python means Python loops. */
  words: string;
  about: SubjectId;
  back: string;
  allIn: string;
  onAdd: (videos: Video[]) => void;
  onRemove: (id: string) => void;
}

/** One field for everything: words search, and a link shows its video or playlist. */
export function AddLessons({ app, target, online, now, store, makeClient, onBack }: { app: AppData; target: Target; online: boolean; now: () => number; store: Store; makeClient: () => Client; onBack: () => void }) {
  const { data } = app, { subjects, langs } = data.settings!, { about } = target;
  const [text, setText] = useState('');
  const [shown, setShown] = useState(PAGE);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [found, setFound] = useState<Video[] | null>(null);
  const [pasted, setPasted] = useState<Pasted | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [again, setAgain] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  const asked = useRef(0); // only the newest question may show its answer

  const typed = text.trim(), link = readLink(typed), words = courseWords(target.words, typed);
  const linkKey = link && link !== 'unknown' ? `${link.video ?? ''}|${link.list ?? ''}` : '';
  const own = useMemo(() => (typed && !link ? fitsFirst(searchOwn(data.videos.values(), typed, { subjects, langs }).filter((v) => !isHidden(data, v.channelId)), target.words) : []), [data.videos, typed, target.words, subjects, langs, data.channels]);
  const left = usage ? searchesLeft(usage) : null;
  const has = (v: Video) => target.ids.includes(v.id);

  const count = () => store.usage(pacificDate(now())).then(setUsage);
  useEffect(() => { void count(); }, []);
  const change = (next: string) => { asked.current++; setText(next); setShown(PAGE); setBusy(false); setProblem(null); setFound(null); setPasted(null); };

  /** Runs one question to YouTube. An answer that comes after the text changed is not shown. */
  async function ask<T>(question: () => Promise<T>, show: (answer: T) => void) {
    const mine = ++asked.current;
    setBusy(true);
    setProblem(null);
    try {
      const answer = await question();
      if (asked.current === mine) show(answer);
    } catch (e) {
      if (asked.current === mine) setProblem(e instanceof YouTubeError ? e.problem : 'other');
    } finally {
      if (asked.current === mine) setBusy(false);
      await count();
    }
  }
  // A link costs a few units and no search, so it is read at once.
  useEffect(() => {
    if (!linkKey || !online || !link || link === 'unknown') return;
    const o = { client: makeClient(), now };
    void ask(async (): Promise<Pasted> => ({
      ...(link.video ? { video: await readVideos(o, [link.video], about) } : {}),
      ...(link.list ? { list: await readPlaylist(o, link.list, about) } : {}),
    }), setPasted);
  }, [linkKey, online, again]);
  const searchAll = () => ask(() => searchWords({ store, client: makeClient(), now }, words, about, langs), setFound);

  const list = (videos: Video[]) => <div class="feed">{videos.map((v) => <Pick key={v.id} video={v} on={has(v)} onToggle={() => (has(v) ? target.onRemove(v.id) : target.onAdd([v]))} />)}</div>;
  const said = problem && (problem === 'other' && link ? { title: 'This link does not open', text: 'The playlist is private or was deleted.' } : PROBLEMS[problem]);
  const trouble = said && (
    <div class="trouble" role="alert">
      <b>{said.title}</b>
      <p>{said.text}</p>
      {problem === 'blocked-site' && <code>{siteAddress()}</code>}
      {link && problem !== 'other' && <button class="link" onClick={() => setAgain(again + 1)}>Try again</button>}
    </div>
  );
  const playlist = pasted?.list, toAdd = playlist?.videos.filter((v) => !has(v)) ?? [];
  const others = found?.filter((v) => !isHidden(data, v.channelId) && !own.some((o) => o.id === v.id));

  return (
    <section class="screen" aria-label="Add lessons">
      <div class="inner add-lessons">
        <div class="bar"><button class="back" onClick={onBack}><Icon name="back" />{target.back}</button></div>
        <h1>Add lessons</h1>
        <p class="quiet" role="status">{`${target.name}: ${lessonCount(target.ids.length)}`}</p>
        <form class="find" role="search" onSubmit={(e) => { e.preventDefault(); field.current?.blur(); }}>
          <input ref={field} type="search" aria-label="Search, or paste a YouTube link" placeholder="Search or paste a link" autocomplete="off" enterkeyhint="search" value={text} onInput={(e) => change(e.currentTarget.value)} />
          <button class="button" aria-label="Show results"><Icon name="search" /></button>
        </form>

        {!typed && <p class="quiet">Type a topic, or paste the link of a YouTube video or a whole playlist.</p>}

        {link === 'unknown' && <p class="quiet">This is not a link to a video or a playlist. In YouTube, open the video or playlist, press Share, then Copy link.</p>}
        {link && link !== 'unknown' && (
          <>
            {!online && !pasted && <p class="quiet">Connect to the internet to open this link.</p>}
            {busy && <p class="quiet" role="status">Reading the link</p>}
            {trouble}
            {pasted?.video && (pasted.video.videos.length ? <>{playlist && <h2>This video</h2>}{list(pasted.video.videos)}</> : <p class="quiet">This video is private, was deleted, or cannot play outside YouTube.</p>)}
            {playlist && (
              <>
                <h2>{pasted?.video ? 'The whole playlist' : 'Playlist'}</h2>
                <p class="quiet">{lessonCount(playlist.videos.length)}</p>
                {(playlist.skipped > 0 || playlist.more) && <p class="quiet">{`${playlist.skipped ? `${playlist.skipped} left out, because they are private or cannot play here. ` : ''}${playlist.more ? `Only the first ${MAX_LESSONS} are shown.` : ''}`}</p>}
                {playlist.videos.length > 0 && (toAdd.length
                  ? <button class="button main" onClick={() => target.onAdd(playlist.videos)}>{toAdd.length === playlist.videos.length ? `Add all ${toAdd.length} lessons` : `Add the other ${lessonCount(toAdd.length)}`}</button>
                  : <p class="all-in"><Icon name="tick" /><b>{target.allIn}</b></p>)}
                {list(playlist.videos)}
              </>
            )}
          </>
        )}

        {(pasted || (typed && !link && (own.length > 0 || others))) && <Source />}
        {typed && !link && (
          <>
            {own.length > 0 && <><h2>From your channels</h2>{list(own.slice(0, shown))}</>}
            {own.length > shown && <button class="link" onClick={() => setShown(shown + PAGE)}>Show more from your channels</button>}
            {others ? (
              <>
                <h2>From YouTube</h2>
                <p class="quiet">{`Searched for “${words}”.${left === null ? '' : ` ${left} ${left === 1 ? 'search' : 'searches'} left today.`} Chuno leaves out Shorts and videos only in Hindi. YouTube has them too.`}</p>
                {others.length ? list(others) : <p class="quiet">YouTube found nothing for this. Try other words.</p>}
              </>
            ) : (
              <div class="panel large ask">
                <h3>All of YouTube</h3>
                {!online ? <p class="quiet">Connect to the internet to search all of YouTube.</p>
                  : left === 0 ? <p class="quiet">Today's YouTube searches are used up. You can still paste links.</p>
                  : (
                    <>
                      <p class="quiet">{`We'll search for “${words}”.`}</p>
                      {trouble}
                      <button class="button main wide" disabled={busy} onClick={() => void searchAll()}>{busy ? 'Searching' : 'Search YouTube'}</button>
                      {left !== null && <p class="quiet">{`Uses 1 of your ${left} ${left === 1 ? 'search' : 'searches'} left today.`}</p>}
                    </>
                  )}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
