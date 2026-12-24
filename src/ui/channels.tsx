import { Fragment } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { CHANNELS } from '../catalog/channels';
import { isKnown, subject } from '../catalog/subjects';
import { MAX_TRUSTED, teachersOf } from '../feed/channels';
import type { SubjectId, Video } from '../types';
import type { AppData, Data } from './data';
import { listed } from './format';
import { Icon } from './parts';

const trustedOf = (data: Data) => data.channels.filter((c) => c.choice === 'trusted');
const hiddenOf = (data: Data) => data.channels.filter((c) => c.choice === 'hidden');
/** Everybody whose videos come into the feeds now. */
const teachersNow = (data: Data) => teachersOf(data.settings!.subjects, data.channels, data.mine);

/** YouTube's names are not kept with a teacher, so they come from the videos on this device. */
export function useChannelNames({ videos, topicVideos }: Data): (id: string) => string {
  const names = useMemo(() => {
    const all = new Map<string, string>();
    for (const list of [videos.values(), ...[...topicVideos.values()].map((t) => t.videos)]) for (const v of list) if (!all.has(v.channelId)) all.set(v.channelId, v.channelTitle);
    for (const c of CHANNELS) all.set(c.id, c.name);
    return all;
  }, [videos, topicVideos]);
  return (id) => names.get(id) ?? 'Name not loaded yet';
}

/**
 * The line under a title: who made the video, and one small button that shows what this channel is to you.
 * It opens in place, never over the player.
 */
export function ChannelRow({ app, video, detail, onTrusted }: { app: AppData; video: Video; detail: string; onTrusted: () => void }) {
  const { data } = app, id = video.channelId;
  const [open, setOpen] = useState(false);
  const choice = data.channels.find((c) => c.id === id)?.choice, ours = !choice && teachersNow(data).has(id);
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
  const chosen = trusted ? choice.subjects : [];
  const choose = (s: SubjectId) => {
    const next = subjects.filter((x) => (x === s ? !chosen.includes(x) : chosen.includes(x)));
    if (!next.length) return; // Stop trusting is a button of its own
    app.trustChannel(video, [...next, ...chosen.filter((x) => !subjects.includes(x))]);
    onTrusted();
  };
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
            {subjects.map((s) => { const on = chosen.includes(s); return <button key={s} class="chip" aria-pressed={on} disabled={full} onClick={() => choose(s)}>{on && <Icon name="tick" />}{subject(s).name}</button>; })}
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
      <p class="quiet">{`${teachersNow(app.data).size} channels bring videos into your feeds.`}</p>
      <button class="button wide" onClick={onOpen}>See all channels</button>
    </>
  );
}

/** Every channel of the followed subjects, with one quiet action each. */
export function ChannelsScreen({ app, onBack }: { app: AppData; onBack: () => void }) {
  const { data } = app, { subjects } = data.settings!;
  const trusted = trustedOf(data), hidden = hiddenOf(data), others = [...teachersNow(data).values()].filter((t) => !trusted.some((c) => c.id === t.id));
  const nameOf = useChannelNames(data);
  const about = (list: SubjectId[]) => listed(list.filter(isKnown).map((s) => subject(s).name));
  const row = (id: string, action: string, onClick: () => void, text?: string) => (
    <li key={id}><span><b>{nameOf(id)}</b>{text && <span class="quiet">{text}</span>}</span><button aria-label={`${action}: ${nameOf(id)}`} onClick={onClick}>{action}</button></li>
  );
  return (
    <section class="screen" aria-label="Your channels">
      <div class="inner">
        <div class="bar"><button class="back" onClick={onBack}><Icon name="back" />Back to Settings</button></div>
        <div class="body">
          <h1>Your channels</h1>
          <h2>Added by you</h2>
          {trusted.length > 0 ? <ul class="channel-list">{trusted.map((c) => row(c.id, 'Remove', () => app.forgetChannel(c.id), about(c.subjects)))}</ul>
            : <p class="quiet">None yet. When you like a teacher, open one of their videos and press Trust.</p>}
          {hidden.length > 0 && <><h2>Hidden</h2><ul class="channel-list">{hidden.map((c) => row(c.id, 'Show again', () => app.forgetChannel(c.id)))}</ul></>}
          {subjects.map((s) => {
            // A teacher of more subjects is listed once, under the first one.
            const mine = others.map((t) => ({ ...t, subjects: t.subjects.filter((x) => subjects.includes(x)) })).filter((t) => t.subjects[0] === s);
            return mine.length > 0 && (
              <Fragment key={s}>
                <h2>{subject(s).name}</h2>
                <ul class="channel-list">{mine.map((t) => row(t.id, 'Hide', () => app.hideChannel({ channelId: t.id, subject: s, lang: t.lang }), t.subjects.length > 1 ? `Also ${about(t.subjects.slice(1))}` : undefined))}</ul>
              </Fragment>
            );
          })}
        </div>
      </div>
    </section>
  );
}
