import { useState } from 'preact/hooks';
import { MAX_NOTE } from '../backup/file';
import { isDue } from '../revise/plan';
import type { Video } from '../types';
import { reviseNow, type AppData } from './data';
import { dayOf } from './format';
import { Bars, Icon, Picture, Sheet, Source } from './parts';
import type { SubjectId } from '../types';

/** After a main lesson. One line, or nothing. */
export function LearnedSheet({ text, onSave, onSkip }: { text: string; onSave: (line: string) => void; onSkip: () => void }) {
  const [line, setLine] = useState('');
  return (
    <Sheet onClose={onSkip}>
      <h2 tabIndex={-1} autofocus>What did you learn?</h2>{/* otherwise the field gets the focus, and the keyboard opens by itself */}
      <p class="quiet">{`${text} The app asks you about this lesson again tomorrow.`}</p>
      <form class="learned" onSubmit={(e) => { e.preventDefault(); if (line.trim()) onSave(line.trim()); }}>
        <label class="field">In one line
          <textarea rows={2} maxLength={MAX_NOTE} enterkeyhint="done" placeholder="In your own words" value={line} onInput={(e) => setLine(e.currentTarget.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (line.trim()) onSave(line.trim()); } }} />
        </label>
        <div class="buttons">
          <button type="button" class="button" onClick={onSkip}>Skip</button>
          <button class="button main" disabled={!line.trim()}>Save</button>
        </div>
      </form>
    </Sheet>
  );
}

/** One lesson at a time: remember it, look at the own line, and say how it went. */
export function ReviseScreen({ app, shown, now, covered, backText, onBack, onWatch, onAnswer }: { app: AppData; shown: SubjectId[]; now: () => number; covered: boolean; backText: string; onBack: () => void; onWatch: (id: string) => void; onAnswer: (id: string, remembered: boolean) => void }) {
  const { data } = app;
  const [queue] = useState(() => reviseNow(data, shown, now()).map((r) => r.id)); // stays the same while answering
  const left = queue.filter((id) => isDue(data.revise.get(id), now()) && data.videos.has(id)), id = left[0], done = queue.length - left.length;
  const video = id ? data.videos.get(id) : undefined;
  return (
    <section class="screen" aria-label="Revise" aria-hidden={covered || undefined} inert={covered}>
      <div class="inner">
        <div class="bar">
          <button class="back" onClick={onBack}><Icon name="back" />{backText}</button>
          {video && <span class="count">{`${done + 1} of ${queue.length}`}</span>}
        </div>
        {video ? <Question key={video.id} app={app} video={video} done={done} all={queue.length} onWatch={() => onWatch(video.id)} onAnswer={(remembered) => onAnswer(video.id, remembered)} /> : (
          <div class="body revise end">
            <div class="state"><Icon name="tick" /><div><h2>{done ? 'Done for today' : 'Nothing to revise now'}</h2><p class="quiet">{done ? `You revised ${done} ${done === 1 ? 'lesson. It comes' : 'lessons. They come'} back when it is time.` : 'Lessons come here the day after you finish them.'}</p></div></div>
            <button class="button main wide" onClick={onBack}>{backText}</button>
          </div>
        )}
      </div>
    </section>
  );
}

function Question({ app, video, done, all, onWatch, onAnswer }: { app: AppData; video: Video; done: number; all: number; onWatch: () => void; onAnswer: (remembered: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const { line } = app.data.revise.get(video.id)!, at = app.data.history.get(video.id)?.doneAt;
  return (
    <div class="body revise">
      {all > 1 && <Bars done={done} all={all} />}
      <Picture large video={video} />
      <Source />
      <h1>{video.title}</h1>
      <p class="quiet">{`${video.channelTitle}${at ? `, finished ${dayOf(at)}` : ''}`}</p>
      {open ? (
        <>
          <div class="panel large"><span class="quiet">You wrote</span><p class="wrote">{line}</p></div>
          <div class="buttons">
            <button class="button" onClick={() => onAnswer(false)}>I forgot</button>
            <button class="button" onClick={() => onAnswer(true)}>I remember</button>
          </div>
        </>
      ) : (
        <>
          <p class="think">What did you learn here? Say it in your own words first.</p>
          <button class="button main wide" onClick={() => setOpen(true)}>Show what I wrote</button>
        </>
      )}
      <button class="link" onClick={onWatch}>Watch it again</button>
    </div>
  );
}
