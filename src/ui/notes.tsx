import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { MAX_NOTE } from '../backup/file';
import type { Note, Video } from '../types';
import type { AppData, Data } from './data';
import { clock } from './format';
import { Icon, Row, Source } from './parts';

/** A note, or without `at` the line about what was learned. */
export interface Written { key: string; at?: number; text: string; when: number }
export const LINE = 'line';
export const noteCount = (d: Data): number => d.notes.size + d.revise.size;
/** What the person wrote about a video: first what was learned, then the notes in the order of the video. */
export function writtenFor(d: Data, video: string): Written[] {
  const line = d.revise.get(video);
  return [...(line ? [{ key: LINE, text: line.line, when: line.when }] : []), ...[...d.notes.values()].filter((n) => n.video === video).sort((a, b) => a.at - b.at || a.when - b.when).map((n) => ({ key: n.id, at: n.at, text: n.text, when: n.when }))];
}
const deleteWritten = (app: AppData, video: string, key: string) => (key === LINE ? app.deleteLine(video) : app.deleteNote(key as Note['id']));

/** Looks like the topics of a video: a time and words. */
function List({ items, onOpen, end }: { items: Written[]; onOpen?: (at: number | undefined) => void; end?: (w: Written) => preact.JSX.Element }) {
  return (
    <ul class="topics notes">
      {items.map((w) => {
        const words = w.at === undefined ? <span class="words"><span class="quiet">What you learned</span>{w.text}</span> : <><span class="time">{clock(w.at)}</span><span class="words">{w.text}</span></>;
        return <li key={w.key}>{onOpen && w.at !== undefined ? <button class="open" onClick={() => onOpen(w.at)}>{words}</button> : <div class="open">{words}</div>}{end?.(w)}</li>;
      })}
    </ul>
  );
}

/** On the screen of a video. */
export function VideoNotes({ app, video, onJump, onEdit }: { app: AppData; video: Video; onJump: (seconds: number) => void; onEdit: (w: Written) => void }) {
  const items = writtenFor(app.data, video.id);
  if (!items.length) return null;
  return (
    <>
      <h2>Your notes</h2>
      <List items={items} onOpen={(at) => onJump(at!)} end={(w) => <button class="round" aria-label={w.at === undefined ? 'Edit what you learned' : `Edit the note at ${clock(w.at)}`} onClick={() => onEdit(w)}><Icon name="note" /></button>} />
    </>
  );
}

/** Takes the place of the text under the player. Words that were typed are kept when the screen closes; only Cancel throws them away. */
export function NoteForm({ label, text, save = 'Save note', remove = 'Delete', onSave, onDelete, onClose }: { label: string; text: string; save?: string; remove?: string; onSave: (text: string) => void; onDelete?: () => void; onClose: () => void }) {
  const [value, setValue] = useState(text), typed = useRef(text), closed = useRef(false), field = useRef<HTMLTextAreaElement>(null);
  const isNew = (x: string) => x.trim() !== '' && x.trim() !== text;
  useLayoutEffect(() => {
    field.current!.focus();
    field.current!.setSelectionRange(text.length, text.length);
    return () => { if (!closed.current && isNew(typed.current)) onSave(typed.current.trim()); };
  }, []);
  const close = (then?: () => void) => { closed.current = true; then?.(); onClose(); };
  return (
    <form class="body note-form" onSubmit={(e) => { e.preventDefault(); if (value.trim()) close(() => { if (isNew(value)) onSave(value.trim()); }); }}>
      <label class="field">{label}
        <textarea ref={field} rows={3} maxLength={MAX_NOTE} value={value} onInput={(e) => { typed.current = e.currentTarget.value; setValue(e.currentTarget.value); }} />
      </label>
      <div class="buttons">
        <button type="button" class="button" onClick={() => close()}>Cancel</button>
        <button class="button main" disabled={!value.trim()}>{save}</button>
        {onDelete && <button type="button" class={`link${remove === 'Delete' ? ' delete-text' : ''}`} onClick={() => close(onDelete)}>{remove}</button>}
      </div>
    </form>
  );
}

/** Every note under its video, the one written last on top. */
export function NotesScreen({ app, covered, onBack, onOpen, onDeleted }: { app: AppData; covered: boolean; onBack: () => void; onOpen: (id: string, at?: number) => void; onDeleted: () => void }) {
  const { data } = app;
  const [text, setText] = useState('');
  const [editing, setEditing] = useState(false);
  const words = text.toLowerCase().split(/\s+/).filter(Boolean), all = noteCount(data);
  const groups = [...new Set([...data.revise.keys(), ...[...data.notes.values()].map((n) => n.video)])].map((id) => {
    const video = data.videos.get(id), items = writtenFor(data, id);
    const fits = (w: Written) => { const here = `${video ? `${video.title} ${video.channelTitle}` : ''} ${w.text}`.toLowerCase(); return words.every((x) => here.includes(x)); };
    return { id, video, items: items.filter(fits), last: Math.max(...items.map((w) => w.when)) };
  }).filter((g) => g.items.length).sort((a, b) => b.last - a.last);
  return (
    <section class="screen" aria-label="Notes" aria-hidden={covered || undefined} inert={covered}>
      <div class="inner">
        <div class="bar">
          <button class="back" onClick={onBack}><Icon name="back" />Back to Saved</button>
          {all > 0 && <button class="back" onClick={() => setEditing(!editing)}>{editing ? 'Finish editing' : 'Edit'}</button>}
        </div>
        <div class="page history">
          <h1>Notes</h1>
          {!all && <p class="quiet">No notes yet. Tap Note under a video to write down what matters, with its time.</p>}
          {all > 0 && <Source />}
          {all > 0 && <div class="find"><input type="search" aria-label="Search in Notes" placeholder="Search in Notes" autocomplete="off" value={text} onInput={(e) => setText(e.currentTarget.value)} /></div>}
          {all > 0 && !groups.length && <p class="quiet">No note has these words.</p>}
          {groups.map(({ id, video, items }) => (
            <div key={id} class="noted">
              {video ? <Row video={video} place={data.places.get(id)} detail={video.channelTitle} onOpen={() => onOpen(id)} /> : <b class="quiet">Video not available</b>}
              <List items={items} onOpen={video && !editing ? (at) => onOpen(id, at) : undefined} end={editing ? (w) => <button class="round" aria-label={`Delete “${w.text}”`} onClick={() => { deleteWritten(app, id, w.key); onDeleted(); }}><Icon name="cross" /></button> : undefined} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
