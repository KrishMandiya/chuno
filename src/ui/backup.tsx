import { useEffect, useRef, useState } from 'preact/hooks';
import { downloadBackup } from '../backup/download';
import { readBackup, replacedBy, restoreBackup, type Backup } from '../backup/file';
import type { Store } from '../store/db';
import { dayOf, listed, videoCount } from './format';

const BIGGEST = 5_000_000; // a real one is far below 1 MB
const WRONG = { other: 'This is not a Chuno backup. Choose the file whose name starts with chuno-backup.', newer: 'This backup was made by a newer version of Chuno. Close the app, open it again, and try once more.' };

/** "2 courses, 14 finished videos and 1 saved video". Everything that will be written is named. */
function inside(b: Backup): string {
  const count = (n: number, one: string) => (n ? [`${n} ${one}${n === 1 ? '' : 's'}`] : []);
  const parts = [...count(b.mine.length, 'own subject'), ...count(b.courses.length, 'course'), ...count(new Set(b.paths.flatMap((p) => p.done)).size, 'finished video'), ...count(b.saved.length, 'saved video'), ...count(b.notes.length + b.revise.length, 'note'), ...count(b.practice.length, 'practice task'), ...(b.history.length ? [`${videoCount(b.history.length)} in History`] : []), ...count(b.topics.length, 'topic'),
    ...count(b.edits.length, 'changed subject'), ...count(b.channels.filter((c) => c.choice === 'trusted').length, 'trusted channel'), ...count(b.channels.filter((c) => c.choice === 'hidden').length, 'hidden channel'), ...count(b.removed.length, 'removed video'), ...count(b.places.length, 'started video')];
  if (Object.keys(b.settings).length) parts.push(parts.length ? 'settings' : 'only settings');
  return parts.length ? parts.join(', ').replace(/, ([^,]*)$/, ' and $1') : 'nothing that Chuno can use';
}

/** What the file takes the place of, said before anything happens. */
function effect({ subjects, settings }: Replaced): string {
  const what = [...(settings ? ['your settings'] : []), ...(subjects.length ? [`your changes to ${listed(subjects)}`] : [])];
  if (!what.length) return 'It is added to what is on this device. Nothing here is deleted.';
  const text = what.join(' and ');
  return `${text[0]!.toUpperCase()}${text.slice(1)} are replaced by those in the file. Everything else here stays.`;
}
type Replaced = Awaited<ReturnType<typeof replacedBy>>;

/** Saves everything a person made to a file, and brings it back. */
export function BackupPart({ store, now, onRestored }: { store: Store; now: () => number; onRestored: () => Promise<void> }) {
  const [last, setLast] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [chosen, setChosen] = useState<{ b: Backup; replaced: Replaced } | null>(null);
  const [trouble, setTrouble] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => { void store.backupAt().then((at) => { setLast(at); setLoaded(true); }); }, []);

  // What appears after a tap can be below the screen, so it is brought into view.
  const answer = useRef<HTMLDivElement>(null);
  useEffect(() => { if (chosen || trouble || said) answer.current!.scrollIntoView?.({ block: 'center' }); }, [chosen, trouble, said]);

  const fresh = () => { setTrouble(null); setSaid(null); setChosen(null); };
  async function save() {
    fresh();
    const at = now();
    try { await downloadBackup(store, at); } catch { setTrouble('The backup could not be made. Close the app, open it again, and try once more.'); return; }
    setLast(at);
    setSaid('The file goes to Downloads. Put a copy in Google Drive too, so you still have it if you lose this device.');
  }
  async function choose(file: File | undefined) {
    if (!file) return;
    fresh();
    const b = file.size > BIGGEST ? 'other' : await file.text().then((text) => readBackup(text, now()), () => 'other' as const);
    if (typeof b === 'string') setTrouble(WRONG[b]); else setChosen({ b, replaced: await replacedBy(store, b) });
    field.current!.value = ''; // the same file can be chosen again
  }
  async function restore(b: Backup) {
    setBusy(true);
    try {
      try { await restoreBackup(store, b); } catch { fresh(); setTrouble('The backup could not be saved here, so nothing was changed. Try again.'); return; }
      try { await onRestored(); } catch { fresh(); setTrouble('The backup is saved here. Close the app and open it again to see it.'); return; }
      fresh();
      setSaid('Restored. Videos that are not on this device yet are loading now.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div class="backup">
      <p class="quiet">Keeps your subjects, courses, progress, saved videos and choices in a file. Use it on a new phone, or if this browser is cleared. Your YouTube key is not in the file.</p>
      <button class={`button wide${chosen ? '' : ' main'}`} onClick={() => void save()}>Save a backup</button>
      <button class="button wide" onClick={() => field.current!.click()}>Restore a backup</button>
      <input ref={field} type="file" hidden aria-label="Choose a backup file" onChange={(e) => void choose(e.currentTarget.files?.[0])} />
      <div ref={answer}>
        {trouble && <p class="trouble" role="alert">{trouble}</p>}
        {chosen && (
          <div class="panel large ask" role="group" aria-label="Restore this backup">
            <h3>Restore this backup?</h3>
            <p>{`${chosen.b.madeAt ? `From ${dayOf(chosen.b.madeAt)}: ` : ''}${inside(chosen.b)}.`}</p>
            {chosen.b.cut && <p>This file holds more than Chuno can use, so a part of it is left out.</p>}
            <p>{effect(chosen.replaced)}</p>
            <p class="quiet">Only restore a file that you made yourself.</p>
            <div class="buttons">
              <button class="button" onClick={fresh}>Cancel</button>
              <button class="button main" disabled={busy} onClick={() => void restore(chosen.b)}>Restore</button>
            </div>
          </div>
        )}
        {said && <p role="status">{said}</p>}
      </div>
      {loaded && <p class="quiet">{last === null ? 'No backup made on this device yet.' : `Last backup: ${dayOf(last)}`}</p>}
    </div>
  );
}
