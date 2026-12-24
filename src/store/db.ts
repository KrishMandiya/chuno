import { openDB, type DBSchema } from 'idb';
import type { PathState, Place, Settings, SubjectId, Video } from '../types';

export interface ChannelState { id: string; pages: number; next: string | null; updatedAt: number }
export interface Usage { date: string; units: number; blocked: boolean }
export interface UpdateNote { at: number; error: string | null }
export interface Saved { id: string; when: number }

/** YouTube's rule: details may be kept for 30 days without asking again. */
const KEEP_MS = 30 * 86_400_000;

interface Tables extends DBSchema {
  settings: { key: string; value: Settings };
  notes: { key: string; value: UpdateNote };
  videos: { key: string; value: Video };
  paths: { key: SubjectId; value: PathState };
  places: { key: string; value: Place };
  saved: { key: string; value: Saved };
  removed: { key: string; value: { id: string } };
  gone: { key: string; value: { id: string } };
  channels: { key: string; value: ChannelState };
  usage: { key: string; value: Usage };
}

export type Store = Awaited<ReturnType<typeof openStore>>;

export async function openStore(name = 'focus-feed') {
  const db = await openDB<Tables>(name, 1, {
    upgrade(d) {
      d.createObjectStore('settings');
      d.createObjectStore('notes');
      d.createObjectStore('paths', { keyPath: 'subject' });
      d.createObjectStore('usage', { keyPath: 'date' });
      for (const t of ['videos', 'places', 'saved', 'removed', 'gone', 'channels'] as const) d.createObjectStore(t, { keyPath: 'id' });
    },
    blocking(_current, _blocked, event) { (event.target as IDBDatabase).close(); }, // let a newer version of the app open it
  });
  const ids = async (table: 'removed' | 'gone') => new Set(await db.getAllKeys(table));
  const usage = async (date: string): Promise<Usage> => (await db.get('usage', date)) ?? { date, units: 0, blocked: false };
  async function changeUsage(date: string, change: (u: Usage) => Usage) {
    const tx = db.transaction('usage', 'readwrite'); // one step, so overlapping requests are all counted
    await tx.store.put(change((await tx.store.get(date)) ?? { date, units: 0, blocked: false }));
    await tx.done;
  }

  return {
    settings: async (): Promise<Settings | null> => (await db.get('settings', 'all')) ?? null,
    saveSettings: async (s: Settings) => { await db.put('settings', s, 'all'); },

    videos: () => db.getAll('videos'),
    async putVideos(list: Video[]) {
      const tx = db.transaction('videos', 'readwrite');
      await Promise.all([...list.map((v) => tx.store.put(v)), tx.done]);
    },
    async deleteVideos(list: string[]) {
      const tx = db.transaction('videos', 'readwrite');
      await Promise.all([...list.map((id) => tx.store.delete(id)), tx.done]);
    },
    async deleteOldVideos(now: number): Promise<number> {
      const old = (await db.getAll('videos')).filter((v) => now - v.fetchedAt >= KEEP_MS).map((v) => v.id);
      await this.deleteVideos(old);
      return old.length;
    },

    paths: () => db.getAll('paths'),
    savePath: async (p: PathState) => { await db.put('paths', p); },
    places: () => db.getAll('places'),
    savePlace: async (p: Place) => { await db.put('places', p); },
    forgetPlace: (id: string) => db.delete('places', id),
    saved: async () => (await db.getAll('saved')).sort((a, b) => b.when - a.when),
    save: async (id: string, when: number) => { await db.put('saved', { id, when }); },
    unsave: (id: string) => db.delete('saved', id),
    removed: () => ids('removed'),
    remove: async (id: string) => { await db.put('removed', { id }); },
    restore: (id: string) => db.delete('removed', id),
    gone: () => ids('gone'),
    setGone: async (id: string, gone: boolean) => { await (gone ? db.put('gone', { id }) : db.delete('gone', id)); },

    channelState: () => db.getAll('channels'),
    saveChannelState: async (c: ChannelState) => { await db.put('channels', c); },
    usage,
    addUsage: (date: string, units: number) => changeUsage(date, (u) => ({ ...u, units: u.units + units })),
    blockUsage: (date: string) => changeUsage(date, (u) => ({ ...u, blocked: true })),
    note: async (): Promise<UpdateNote> => (await db.get('notes', 'update')) ?? { at: 0, error: null },
    saveNote: async (n: UpdateNote) => { await db.put('notes', n, 'update'); },
  };
}
