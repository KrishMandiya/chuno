import { useMemo, useState } from 'preact/hooks';
import { CHANNELS } from '../catalog/channels';
import { SUBJECTS, subject } from '../catalog/subjects';
import { isBuiltIn, MAX_TRUSTED } from '../feed/channels';
import type { SubjectId, Video } from '../types';
import type { AppData } from './data';

/** Trust or Hide for the channel of a video. Opens under the title, never over the player. */
export function ChannelPanel({ app, video, onTrusted }: { app: AppData; video: Video; onTrusted: () => void }) {
  const { channels, settings } = app.data, { subjects } = settings!;
  const [into, setInto] = useState<SubjectId>(subjects.includes(video.subject) ? video.subject : subjects[0]!);
  const id = video.channelId, choice = channels.find((c) => c.id === id);
  const full = channels.filter((c) => c.choice === 'trusted').length >= MAX_TRUSTED;
  const hide = <button class="button" onClick={() => app.hideChannel(video)}>Hide channel</button>;
  return (
    <div class="panel large ask channel" role="group" aria-label="This channel">
      {choice?.choice === 'hidden' ? (
        <>
          <p>This channel is hidden. Its videos do not come into your feeds or Search. Saved videos and your own courses keep them.</p>
          <button class="button" onClick={() => app.forgetChannel(id, video.id)}>Show again</button>
        </>
      ) : choice ? (
        <>
          <p>{`You trust this channel for ${subject(choice.subject).name}. Its videos about ${subject(choice.subject).name} come into your feeds.`}</p>
          <div class="buttons"><button class="button" onClick={() => app.forgetChannel(id, video.id)}>Stop trusting</button>{hide}</div>
        </>
      ) : isBuiltIn(id) ? (
        <>
          <p>This is one of your channels. Its videos come into your feeds.</p>
          {hide}
        </>
      ) : (
        <>
          <p>This is not one of your channels. Trust it, and its videos about your subject come into your feeds.</p>
          {subjects.length > 1 && !full && (
            <div class="ideas">
              <span>Subject</span>
              {subjects.map((s) => <button key={s} class="chip" aria-pressed={s === into} onClick={() => setInto(s)}>{subject(s).name}</button>)}
            </div>
          )}
          {full && <p class="quiet">{`You trust ${MAX_TRUSTED} channels, which is the most. Remove one in Settings to add another.`}</p>}
          <div class="buttons">
            <button class="button main" disabled={full} onClick={() => { app.trustChannel(video, into); onTrusted(); }}>Trust channel</button>
            {hide}
          </div>
        </>
      )}
    </div>
  );
}

/** All channels in Settings. */
export function ChannelList({ app }: { app: AppData }) {
  const { channels, videos, topicVideos } = app.data;
  const [open, setOpen] = useState(false);
  const trusted = channels.filter((c) => c.choice === 'trusted'), hidden = channels.filter((c) => c.choice === 'hidden');
  // YouTube's names are not kept with the choice, so they come from the videos on this device.
  const names = useMemo(() => {
    const all = new Map(CHANNELS.map((c) => [c.id, c.name]));
    const wanted = new Set(channels.map((c) => c.id).filter((id) => !all.has(id)));
    if (wanted.size) for (const list of [videos.values(), ...[...topicVideos.values()].map((t) => t.videos)]) for (const v of list) if (wanted.has(v.channelId)) all.set(v.channelId, v.channelTitle);
    return all;
  }, [channels, videos, topicVideos]);
  const nameOf = (id: string) => names.get(id) ?? 'Name not loaded yet';
  const row = (id: string, action: string, onClick: () => void) => <li key={id}><span>{nameOf(id)}</span><button class="tick" aria-label={`${action}: ${nameOf(id)}`} onClick={onClick}>{action}</button></li>;
  const shown = CHANNELS.filter((c) => !hidden.some((h) => h.id === c.id));
  return (
    <div class="channels">
      <p class="quiet">These channels bring videos into your feeds. To add one, open any of its videos and tap the name of the channel.</p>
      <button class="button wide" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Close the list' : `See all channels (${shown.length + trusted.length})`}</button>
      {open && (
        <>
          {trusted.length > 0 && <><h3>Added by you</h3><ul>{trusted.map((c) => row(c.id, 'Remove', () => app.forgetChannel(c.id)))}</ul></>}
          {SUBJECTS.map((s) => {
            const list = shown.filter((c) => c.subject === s.id);
            return list.length > 0 && <div key={s.id}><h3>{s.name}</h3><ul>{list.map((c) => row(c.id, 'Hide', () => app.hideChannel({ channelId: c.id, subject: c.subject, lang: c.lang })))}</ul></div>;
          })}
          {hidden.length > 0 && <><h3>Hidden</h3><ul>{hidden.map((c) => row(c.id, 'Show again', () => app.forgetChannel(c.id)))}</ul></>}
        </>
      )}
    </div>
  );
}
