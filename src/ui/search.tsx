import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { isReady, subject } from '../catalog/subjects';
import { searchOwn } from '../search/own';
import { isTopic } from '../search/words';
import { wordsFor } from '../search/youtube';
import type { Usage } from '../store/db';
import type { ReadyId, SubjectId, Topic, Video } from '../types';
import { YouTubeError, type Problem } from '../youtube/client';
import { DAILY_SEARCHES, nextReset } from '../youtube/usage';
import { AddTopic, type Offer } from './add-topic';
import { isHidden, pathOf, type AppData } from './data';
import { minutes } from './format';
import { PROBLEMS, siteAddress } from './message';
import { Icon, Row, Source } from './parts';

const IDEAS: Record<ReadyId, string[]> = { ai: ['agents', 'prompts'], content: ['editing', 'hooks', 'scripts'], programming: ['loops', 'functions'], aiml: ['regression', 'statistics'], business: ['pricing', 'sales'], communication: ['conversation', 'confidence'] };
/** Words to try, from the subjects a person follows. An own subject gives the names of its steps. */
const ideasFor = (followed: SubjectId[]) => followed.flatMap((id) => (isReady(id) ? IDEAS[id] : subject(id).steps.slice(0, 2).map((s) => s.name)));
const PAGE = 20;

export const searchesLeft = (u: Usage) => (u.searchesBlocked ? 0 : Math.max(0, DAILY_SEARCHES - u.searches));

interface SearchProps {
  app: AppData;
  online: boolean;
  now: () => number;
  getUsage: () => Promise<Usage>;
  searchAll: (text: string, id: SubjectId) => Promise<Video[]>;
  onOpen: (v: Video, offer: Offer) => void;
  onAddTopic: (t: Topic) => void;
}

export function SearchPage({ app, online, now, getUsage, searchAll, onOpen, onAddTopic }: SearchProps) {
  const { data } = app, { subjects, langs } = data.settings!;
  const [text, setText] = useState('');
  const [shown, setShown] = useState(PAGE);
  const [chosen, setChosen] = useState<SubjectId | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [result, setResult] = useState<{ words: string; videos: Video[] } | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const asked = useRef(''); // an answer that arrives after the text changed is not shown

  const typed = text.trim();
  const own = useMemo(() => searchOwn(data.videos.values(), typed, { subjects, langs }), [data.videos, typed, subjects, langs]).filter((v) => !data.removed.has(v.id));
  // The subject the words belong to, until a person chooses one: known words first, then what our channels have.
  const into = chosen && subjects.includes(chosen) ? chosen : subjects.find((id) => isTopic(id, typed)) ?? own[0]?.subject ?? subjects[0] ?? 'ai';
  const words = wordsFor(typed, into);
  const offer: Offer = { text: typed.replace(/\s+/g, ' '), words, into };
  const fromYouTube = result && result.videos.filter((v) => !data.removed.has(v.id) && !isHidden(data, v.channelId) && !own.some((o) => o.id === v.id));
  const left = usage ? searchesLeft(usage) : null;

  const count = () => getUsage().then(setUsage);
  useEffect(() => { void count(); }, []);
  const change = (next: string) => { setText(next); setShown(PAGE); setResult(null); setProblem(null); asked.current = ''; };
  const choose = (id: SubjectId) => { setChosen(id); setResult(null); setProblem(null); asked.current = ''; };

  async function searchYouTube() {
    const mine = `${into}|${words}`;
    asked.current = mine;
    setBusy(true);
    setProblem(null);
    try {
      const videos = await searchAll(typed, into);
      if (asked.current === mine) setResult({ words, videos });
    } catch (e) {
      if (asked.current === mine) setProblem(e instanceof YouTubeError ? e.problem : 'other');
    } finally {
      setBusy(false);
      await count();
    }
  }

  const row = (v: Video) => {
    const done = pathOf(data, v.subject).done.includes(v.id);
    return <Row key={v.id} video={v} place={data.places.get(v.id)} tag={done ? 'Done' : undefined} detail={`${v.channelTitle}, ${minutes(v.seconds)}`} onOpen={() => onOpen(v, offer)} />;
  };
  const time = new Date(nextReset(now())).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  const leftText = left === null ? '' : `${left} ${left === 1 ? 'search' : 'searches'} left today`;
  const said = problem && problem !== 'offline' && !(problem === 'limit' && left === 0) ? PROBLEMS[problem] : null;

  return (
    <section class="page search" aria-label="Search">
      <h1>Search</h1>
      <form role="search" onSubmit={(e) => { e.preventDefault(); field.current?.blur(); }}>
        <input ref={field} type="search" aria-label="Search videos" placeholder={!subjects.length ? 'Search' : `Try ${subjects.slice(0, 3).map((id) => ideasFor([id])[0]).join(', ')}`} autocomplete="off" enterkeyhint="search" value={text} onInput={(e) => change(e.currentTarget.value)} />
        <button class="button main" aria-label="Show results"><Icon name="search" /></button>
      </form>

      {!typed && (
        <>
          <p class="quiet">Search your channels as often as you like. Searching all of YouTube uses your daily limit.</p>
          <h2>Try one of these</h2>
          <div class="ideas">{ideasFor(subjects).map((i) => <button key={i} class="chip" onClick={() => change(i)}>{i}</button>)}</div>
        </>
      )}

      {typed && (
        <>
          {(own.length > 0 || fromYouTube) && <Source />}
          {own.length > 0 && <h2>From your channels</h2>}
          {own.length > 0 && <div class="feed">{own.slice(0, shown).map(row)}</div>}
          {own.length > shown && <button class="link" onClick={() => setShown(shown + PAGE)}>Show more from your channels</button>}
          {own.length === 0 && <p class="quiet">{`Nothing in your channels for “${typed}”.`}</p>}

          {fromYouTube ? (
            <>
              <h2>From YouTube</h2>
              <p class="quiet">{`Searched for “${result.words}”. ${leftText}. Chuno leaves out Shorts and videos only in Hindi. YouTube has them too.`}</p>
              {result.videos.length > 0 && <AddTopic key={words} app={app} offer={offer} now={now} onAdd={onAddTopic} />}
              {fromYouTube.length ? <div class="feed">{fromYouTube.map(row)}</div> : <p class="quiet">YouTube found nothing for this. Try other words.</p>}
            </>
          ) : (
            <div class="panel large ask">
              <h3>Didn't find it?</h3>
              {!online ? <p class="quiet">Connect to the internet to search all of YouTube.</p>
                : left === 0 ? <p class="quiet">{`Today's YouTube searches are used up. New searches start at ${time}. You can still search your channels.`}</p>
                : (
                  <>
                    {subjects.length > 1 && (
                      <div class="ideas" role="group" aria-labelledby="search-in">
                        <span id="search-in">Search in</span>
                        {subjects.map((id) => <button key={id} class="chip" aria-pressed={id === into} onClick={() => choose(id)}>{subject(id).name}</button>)}
                      </div>
                    )}
                    <p class="quiet">{`We'll search YouTube for “${words}”.`}</p>
                    {said && (
                      <div class="trouble" role="alert">
                        <b>{said.title}</b>
                        <p>{said.text}</p>
                        {problem === 'blocked-site' && <code>{siteAddress()}</code>}
                      </div>
                    )}
                    <button class="button main wide" disabled={busy} onClick={() => void searchYouTube()}>{busy ? 'Searching' : 'Search all of YouTube'}</button>
                    {left !== null && <p class="quiet">{`Uses 1 of your ${leftText}.`}</p>}
                  </>
                )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
