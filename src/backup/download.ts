import type { Store } from '../store/db';
import { makeBackup } from './file';

/** Gives the person a file with everything they made, and remembers when. */
export async function downloadBackup(store: Store, at: number): Promise<void> {
  const url = URL.createObjectURL(new Blob([JSON.stringify(await makeBackup(store, at))], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `chuno-backup-${new Date(at).toLocaleDateString('en-CA')}.json`; // 2026-12-25
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  await store.saveBackupAt(at);
}
