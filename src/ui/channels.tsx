import { Fragment } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { CHANNELS } from '../catalog/channels';
import { SUBJECTS, subject } from '../catalog/subjects';
import { isBuiltIn, MAX_TRUSTED } from '../feed/channels';
import type { SubjectId, Video } from '../types';
import type { AppData, Data } from './data';
import { Icon } from './parts';

const trustedOf = (data: Data) => data.channels.filter((c) => c.choice === 'trusted');
const hiddenOf = (data: Data) => data.channels.filter((c) => c.choice === 'hidden');
const shownOf = (data: Data) => { const off = new Set(hiddenOf(data).map((c) => c.id)); return CHANNELS.filter((c) => !off.has(c.id)); };

/**
 * The line under a title: who made the video, and one small button that shows what this channel is to you.
 * It opens in place, never over the player.
 */
export function ChannelRow({ app, video, detail, onTrusted }: { app: AppData; video: Video; detail: string; onTrusted: () => void }) {
  const { data } = app, id = video.channelId;
  const [open, setOpen] = useState(false);
  const choice = data.channels.find((c) => c.id === id)?.choice, ours = !choice && isBuiltIn(id);
  return (
    <>
      <div class="by">
        <span class="who"><b>{video.channelTitle}</b><span class="quiet">{detail}</span></span>
        <button class={choice === 'trusted' ? 'on' : ''} aria-expanded={open} aria-label={ours ? 'Channel options' : undefined} onClick={() => setOpen(!open)}>
          {ours ? <Icon name="dots" /> : choice === 'trusted' ? <><Icon name="tick" />Trusted</> : choice === 'hidden' ? <><Icon name="no" />Hidden</> : <><Icon name="plus" />Trust</>}
        </button>
      </div>
      {open && <Panel app={app} video={video} ours={ours} onTrusted={onTrusted} />}
    </>
  );
}

function Panel({ app, video, ours, onTrusted }: { app: AppData; video: Video; ours: boolean; onTrusted: () => void }) {
  const { data } = app, { subjects } = data.settings!, id = video.channelId;
  const choice = data.channels.find((c) => c.id === id), trusted = choice?.choice === 'trusted';
  const full = !trusted && trustedOf(data).length >= MAX_TRUSTED;
  const choose = (s: SubjectId) => { if (trusted && choice.subject === s) return; app.trustChannel(video, s); onTrusted(); };
  const hide = <button onClick={() => app.hideChannel(video)}><Icon name="no" />Hide channel</button>;
  return (
    <div class="panel large channel" role="group" aria-label="This channel">
      {choice?.choice === 'hidden' ? (
        <>
          <p>Its videos stay out of your feeds and Search.</p>
          <div class="quiet-actions"><button onClick={() => app.forgetChannel(id, video.id)}><Icon name="undo" />Show again</button></div>
        </>
      ) : ours ? (
        <>
          <p>One of your channels. Its videos come into your feeds.</p>
          <div class="quiet-actions">{hide}</div>
        </>
      ) : (
        <>
          <h3>Bring its videos into your feeds for</h3>
          <div class="ideas">
            {subjects.map((s) => { const on = trusted && choice.subject === s; return <button key={s} class="chip" aria-pressed={on} disabled={full} onClick={() => choose(s)}>{on && <Icon name="tick" />}{subject(s).name}</button>; })}
          </div>
          {full && <p class="quiet">{`You trust ${MAX_TRUSTED} channels, which is the most. Remove one in Settings to add another.`}</p>}
          <div class="quiet-actions">
            {trusted && <button onClick={() => app.forgetChannel(id, video.id)}><Icon name="cross" />Stop trusting</button>}
            {hide}
          </div>
        </>
      )}
    </div>
  );
}

/** One line in Settings. The list has a screen of its own, so Settings stays short. */
export function ChannelSummary({ app, onOpen }: { app: AppData; onOpen: () => void }) {
  return (
    <>
      <p class="quiet">{`${shownOf(app.data).length + trustedOf(app.data).length} channels bring videos into your feeds.`}</p>
      <button class="button wide" onClick={onOpen}>See all channels</button>
    </>
  );
}

/** Every channel, with one quiet action each. */
export function ChannelsScreen({ app, onBack }: { app: AppData; onBack: () => void }) {
  const { data } = app, { channels, videos, topicVideos } = data;
  const trusted = trustedOf(data), hidden = hiddenOf(data), shown = shownOf(data);
  // YouTube's names are not kept with the choice, so they come from the videos on this device.
  const names = useMemo(() => {
    const all = new Map(CHANNELS.map((c) => [c.id, c.name]));
    const wanted = new Set(channels.map((c) => c.id).filter((id) => !all.has(id)));
    if (wanted.size) for (const list of [videos.values(), ...[...topicVideos.values()].map((t) => t.videos)]) for (const v of list) if (wanted.has(v.channelId)) all.set(v.channelId, v.channelTitle);
    return all;
  }, [channels, videos, topicVideos]);
  const nameOf = (id: string) => names.get(id) ?? 'Name not loaded yet';
  const row = (id: string, action: string, onClick: () => void, about?: SubjectId) => (
    <li key={id}><span><b>{nameOf(id)}</b>{about && <span class="quiet">{subject(about).name}</span>}</span><button aria-label={`${action}: ${nameOf(id)}`} onClick={onClick}>{action}</button></li>
  );
  return (
    <section class="screen" aria-label="Your channels">
      <div class="inner">
        <div class="bar"><button class="back" onClick={onBack}><Icon name="back" />Back to Settings</button></div>
        <div class="body">
          <h1>Your channels</h1>
          <h2>Added by you</h2>
          {trusted.length > 0 ? <ul class="channel-list">{trusted.map((c) => row(c.id, 'Remove', () => app.forgetChannel(c.id), c.subject))}</ul>
            : <p class="quiet">None yet. When you like a teacher, open one of their videos and press Trust.</p>}
          {hidden.length > 0 && <><h2>Hidden</h2><ul class="channel-list">{hidden.map((c) => row(c.id, 'Show again', () => app.forgetChannel(c.id)))}</ul></>}
          {SUBJECTS.map((s) => {
            const list = shown.filter((c) => c.subject === s.id);
            return list.length > 0 && <Fragment key={s.id}><h2>{s.name}</h2><ul class="channel-list">{list.map((c) => row(c.id, 'Hide', () => app.hideChannel({ channelId: c.id, subject: c.subject, lang: c.lang })))}</ul></Fragment>;
          })}
        </div>
      </div>
    </section>
  );
}
