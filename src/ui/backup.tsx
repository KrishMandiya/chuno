import { useEffect, useRef, useState } from 'preact/hooks';
import { makeBackup, readBackup, restoreBackup, type Backup } from '../backup/file';
import type { Store } from '../store/db';

const day = (at: number) => new Date(at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const WRONG = { other: 'This is not a Chuno backup. Choose the file whose name starts with chuno-backup.', newer: 'This backup was made by a newer version of Chuno. Close the app, open it again, and try once more.' };

/** "2 courses, 14 finished videos and 1 saved video" */
function inside(b: Backup): string {
  const count = (n: number, one: string) => (n ? [`${n} ${one}${n === 1 ? '' : 's'}`] : []);
  const parts = [...count(b.courses.length, 'course'), ...count(new Set(b.paths.flatMap((p) => p.done)).size, 'finished video'), ...count(b.saved.length, 'saved video'), ...count(b.topics.length, 'topic')];
  return parts.length ? parts.join(', ').replace(/, ([^,]*)$/, ' and $1') : 'only your settings';
}

/** Saves everything a person made to a file, and brings it back. */
export function BackupPart({ store, now, onRestored }: { store: Store; now: () => number; onRestored: () => Promise<void> }) {
  const [last, setLast] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [chosen, setChosen] = useState<Backup | null>(null);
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
    const url = URL.createObjectURL(new Blob([JSON.stringify(await makeBackup(store, at))], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `chuno-backup-${new Date(at).toLocaleDateString('en-CA')}.json`; // 2026-12-25
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    await store.saveBackupAt(at);
    setLast(at);
    setSaid('The file goes to Downloads. Put a copy in Google Drive too, so you still have it if you lose this device.');
  }
  async function choose(file: File | undefined) {
    if (!file) return;
    fresh();
    const b = await file.text().then(readBackup, () => 'other' as const);
    if (typeof b === 'string') setTrouble(WRONG[b]); else setChosen(b);
    field.current!.value = ''; // the same file can be chosen again
  }
  async function restore(b: Backup) {
    setBusy(true);
    try {
      await restoreBackup(store, b);
      await onRestored();
      fresh();
      setSaid('Restored. Videos that are not on this device yet are loading now.');
    } catch {
      fresh();
      setTrouble('The backup could not be saved here, so nothing was changed. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div class="backup">
      <p class="quiet">Keeps your courses, progress, saved videos and choices in a file. Use it on a new phone, or if this browser is cleared. Your YouTube key is not in the file.</p>
      <button class="button main wide" onClick={() => void save()}>Save a backup</button>
      <button class="button wide" onClick={() => field.current!.click()}>Restore a backup</button>
      <input ref={field} type="file" hidden aria-label="Choose a backup file" onChange={(e) => void choose(e.currentTarget.files?.[0])} />
      <div ref={answer}>
        {trouble && <p class="trouble" role="alert">{trouble}</p>}
        {chosen && (
          <div class="panel large ask" role="group" aria-label="Restore this backup">
            <h3>Restore this backup?</h3>
            <p>{`${chosen.madeAt ? `From ${day(chosen.madeAt)}: ` : ''}${inside(chosen)}.`}</p>
            <p class="quiet">It is added to what is on this device. Nothing here is deleted.</p>
            <div class="buttons">
              <button class="button" onClick={fresh}>Cancel</button>
              <button class="button main" disabled={busy} onClick={() => void restore(chosen)}>Restore</button>
            </div>
          </div>
        )}
        {said && <p role="status">{said}</p>}
      </div>
      {loaded && <p class="quiet">{last === null ? 'No backup made on this device yet.' : `Last backup: ${day(last)}`}</p>}
    </div>
  );
}
