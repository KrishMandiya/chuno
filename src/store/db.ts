import { deleteDB, openDB, type DBSchema } from 'idb';
import { SHORT_SECONDS } from '../feed/judge';
import type { ChannelChoice, Lang, Note, OwnCourse, OwnSubject, PathState, Place, Plan, Practice, Revise, Settings, SubjectEdit, SubjectId, Topic, Video, Watched } from '../types';

export interface ChannelState { id: string; pages: number; next: string | null; updatedAt: number }
/** What was used on one Pacific day. YouTube counts searches apart from everything else. */
export interface Usage { date: string; units: number; blocked: boolean; searches: number; searchesBlocked: boolean }
export interface UpdateNote { at: number; error: string | null }
export interface Saved { id: string; when: number }
/** One search, kept for its day. `videos` is null until the details have arrived. */
export interface SavedSearch { key: string; date: string; ids: string[]; videos: Video[] | null }
/** The lessons of a course, in YouTube's order. */
export interface Playlist { id: string; ids: string[]; fetchedAt: number }
/** What was found for a topic, and the Pacific day of the last search. */
export interface TopicVideos { id: string; date: string; videos: Video[] }
/** A video from a YouTube search that was opened, with the subject it was found for. */
export interface Found { id: string; subject: SubjectId; lang: Lang }

/** Everything a person made. Written together when a backup is restored. */
export interface Everything { settings: Settings | null; paths: PathState[]; places: Place[]; history: Watched[]; notes: Note[]; revise: Revise[]; practice: Practice[]; saved: Saved[]; removed: string[]; courses: OwnCourse[]; topics: Topic[]; found: Found[]; channels: ChannelChoice[]; mine: OwnSubject[]; edits: SubjectEdit[] }

/** YouTube's rule: details may be kept for 30 days without asking again. */
const KEEP_MS = 30 * 86_400_000;

interface Tables extends DBSchema {
  settings: { key: string; value: Settings };
  notes: { key: string; value: UpdateNote };
  videos: { key: string; value: Video };
  paths: { key: SubjectId; value: PathState };
  places: { key: string; value: Place };
  history: { key: string; value: Watched };
  written: { key: string; value: Note };
  revise: { key: string; value: Revise };
  practice: { key: string; value: Practice };
  plan: { key: string; value: Plan };
  saved: { key: string; value: Saved };
  removed: { key: string; value: { id: string } };
  gone: { key: string; value: { id: string } };
  channels: { key: string; value: ChannelState };
  usage: { key: string; value: Partial<Usage> & { date: string } };
  searches: { key: string; value: SavedSearch };
  found: { key: string; value: Found };
  topics: { key: string; value: Topic };
  topicVideos: { key: string; value: TopicVideos };
  playlists: { key: string; value: Playlist };
  courses: { key: string; value: OwnCourse };
  choices: { key: string; value: ChannelChoice | OldChoice };
  subjects: { key: string; value: OwnSubject };
  edits: { key: string; value: SubjectEdit };
}
/** Before 26 December 2026 a channel was trusted for one subject. */
type OldChoice = Omit<ChannelChoice, 'subjects'> & { subject: SubjectId };
const newChoice = (c: ChannelChoice | OldChoice): ChannelChoice => { if ('subjects' in c) return c; const { subject, ...rest } = c; return { ...rest, subjects: [subject] }; };

export type Store = Awaited<ReturnType<typeof openStore>>;

/** What a person made or chose. */
const MADE = ['settings', 'paths', 'places', 'history', 'written', 'revise', 'practice', 'plan', 'saved', 'removed', 'courses', 'topics', 'found', 'choices', 'subjects', 'edits'] as const;
type Made = (typeof MADE)[number];

/** `quick` is localStorage: it keeps at once, also when the app is closed in the same moment. The browser can drop what the database has not finished. */
export async function openStore(name = 'focus-feed', quick?: Storage) {
  let deleted = false, tell = () => {};
  const db = await openDB<Tables>(name, 11, {
    upgrade(d, from, _to, tx) {
      if (from < 11) for (const t of ['practice', 'plan'] as const) d.createObjectStore(t, { keyPath: 'id' });
      if (from < 10) for (const t of ['written', 'revise'] as const) d.createObjectStore(t, { keyPath: 'id' });
      if (from < 9) {
        const history = d.createObjectStore('history', { keyPath: 'id' });
        // Before, finished videos had no day. Shorts are not in History.
        if (from >= 1) void Promise.all([tx.objectStore('paths').getAll(), tx.objectStore('places').getAll(), tx.objectStore('videos').getAll()]).then(([paths, places, videos]) => {
          const long = new Set(videos.filter((v) => v.seconds > SHORT_SECONDS).map((v) => v.id)), days = new Map(places.map((p) => [p.id, p.when]));
          for (const id of new Set([...paths.flatMap((p) => p.done), ...days.keys()])) if (long.has(id)) void history.put({ id, when: days.get(id) ?? 0 });
        });
      }
      if (from < 8) d.createObjectStore('edits', { keyPath: 'id' });
      if (from < 7) d.createObjectStore('subjects', { keyPath: 'id' });
      if (from < 6) d.createObjectStore('choices', { keyPath: 'id' });
      if (from < 5) d.createObjectStore('courses', { keyPath: 'id' });
      if (from < 4) d.createObjectStore('playlists', { keyPath: 'id' });
      if (from < 3) {
        d.createObjectStore('topics', { keyPath: 'id' });
        d.createObjectStore('topicVideos', { keyPath: 'id' });
      }
      if (from < 2) {
        d.createObjectStore('searches', { keyPath: 'key' });
        d.createObjectStore('found', { keyPath: 'id' });
      }
      if (from >= 1) return;
      d.createObjectStore('settings');
      d.createObjectStore('notes');
      d.createObjectStore('paths', { keyPath: 'subject' });
      d.createObjectStore('usage', { keyPath: 'date' });
      for (const t of ['videos', 'places', 'saved', 'removed', 'gone', 'channels'] as const) d.createObjectStore(t, { keyPath: 'id' });
    },
    blocking(_current, wanted, event) {
      (event.target as IDBDatabase).close(); // let a newer version of the app open it
      if (wanted === null) { deleted = true; tell(); }
    },
  });
  /* A change of the person is first copied to `quick`. The copy goes when the database has the change. */
  const FRONT = `${name}.now.`;
  interface Copy { value?: unknown; key?: string; gone?: string }
  const copies = (table = '') => Array.from({ length: quick?.length ?? 0 }, (_, i) => quick!.key(i)!).filter((k) => k.startsWith(FRONT + table));
  function dropCopies(table?: Made) { try { for (const k of copies(table && `${table}|`)) quick!.removeItem(k); } catch { /* it was never allowed to keep anything */ } }
  async function withCopy(table: Made, id: string, copy: Copy, work: () => Promise<void>): Promise<void> {
    const at = `${FRONT}${table}|${id}`, text = JSON.stringify(copy);
    try { if (!deleted) quick?.setItem(at, text); } catch { /* the database alone is enough */ }
    await work();
    try { if (quick?.getItem(at) === text) quick.removeItem(at); } catch { /* as above */ }
  }
  /** What was still on its way when the app was closed. */
  for (const at of (() => { try { return copies(); } catch { return []; } })()) {
    try {
      const table = MADE.find((t) => at.startsWith(`${FRONT}${t}|`)), copy: Copy = JSON.parse(quick!.getItem(at)!);
      if (table && copy.gone !== undefined) await db.delete(table, copy.gone);
      else if (table && copy.value) await db.put(table, copy.value as never, copy.key);
    } catch { /* a damaged copy */ }
    quick!.removeItem(at);
  }
  /** It is finished at once, so a change is not lost when the app is closed right after it. */
  const putNow = <T extends Made>(table: T, value: Tables[T]['value'], key?: Tables[T]['key']) => withCopy(table, String(key ?? ('subject' in value && table === 'paths' ? value.subject : (value as { id: string }).id)), { value, ...(key === undefined ? {} : { key }) }, () => write(table, value, key));
  async function write<T extends Made>(table: T, value: Tables[T]['value'], key?: Tables[T]['key']): Promise<void> {
    const tx = db.transaction(table, 'readwrite');
    const put = tx.store.put(value, key);
    tx.commit();
    await Promise.all([put, tx.done]);
  }
  const deleteNow = <T extends Made>(table: T, key: Tables[T]['key']) => withCopy(table, key, { gone: key }, () => erase(table, key));
  async function erase<T extends Made>(table: T, key: Tables[T]['key']): Promise<void> {
    const tx = db.transaction(table, 'readwrite');
    const gone = tx.store.delete(key);
    tx.commit();
    await Promise.all([gone, tx.done]);
  }
  const ids = async (table: 'removed' | 'gone') => new Set(await db.getAllKeys(table));
  const whole = (date: string, u?: Partial<Usage>): Usage => ({ units: 0, blocked: false, searches: 0, searchesBlocked: false, ...u, date });
  const usage = async (date: string): Promise<Usage> => whole(date, await db.get('usage', date));
  async function changeUsage(date: string, change: (u: Usage) => Usage) {
    const tx = db.transaction('usage', 'readwrite'); // one step, so overlapping requests are all counted
    await tx.store.put(change(whole(date, await tx.store.get(date))));
    await tx.done;
  }

  return {
    name,
    /** Everything on this device. Afterwards this store cannot be used any more. */
    async deleteAll() { deleted = true; dropCopies(); db.close(); await deleteDB(name); },
    /** Was everything deleted, here or in another window? Then nothing may be written any more. */
    wasDeleted: () => deleted,
    /** Called when another window deletes everything. */
    onDeleted(then: () => void) { tell = then; },
    settings: async (): Promise<Settings | null> => (await db.get('settings', 'all')) ?? null,
    saveSettings: (s: Settings) => putNow('settings', s, 'all'),

    videos: () => db.getAll('videos'),
    async putVideos(list: Video[]) {
      const tx = db.transaction('videos', 'readwrite');
      const puts = list.map((v) => tx.store.put(v));
      tx.commit(); // also when the app is closed right after
      await Promise.all([...puts, tx.done]);
    },
    async deleteVideos(list: string[]) {
      const tx = db.transaction('videos', 'readwrite');
      await Promise.all([...list.map((id) => tx.store.delete(id)), tx.done]);
    },
    /** Every video of these channels, also those that the screens have not read yet. `keep` are the ones that stay. */
    async deleteChannelVideos(channels: string[], keep: Set<string>) {
      const tx = db.transaction('videos', 'readwrite');
      const off = (await tx.store.getAll()).filter((v) => channels.includes(v.channelId) && !keep.has(v.id));
      await Promise.all([...off.map((v) => tx.store.delete(v.id)), tx.done]);
    },
    async deleteOldVideos(now: number): Promise<number> {
      const old = (await db.getAll('videos')).filter((v) => now - v.fetchedAt >= KEEP_MS).map((v) => v.id);
      await this.deleteVideos(old);
      for (const p of await db.getAll('playlists')) if (now - p.fetchedAt >= KEEP_MS) await db.delete('playlists', p.id);
      for (const t of await db.getAll('topicVideos')) {
        const videos = t.videos.filter((v) => now - v.fetchedAt < KEEP_MS);
        if (videos.length < t.videos.length) await db.put('topicVideos', { ...t, videos });
      }
      return old.length;
    },

    paths: () => db.getAll('paths'),
    savePath: (p: PathState) => putNow('paths', p),
    deletePath: (id: SubjectId) => deleteNow('paths', id),
    /** Subjects the person made, oldest first. */
    subjects: async () => (await db.getAll('subjects')).sort((a, b) => a.madeAt - b.madeAt),
    saveSubject: (s: OwnSubject) => putNow('subjects', s),
    deleteSubject: (id: SubjectId) => deleteNow('subjects', id),
    /** What the person changed in the ready-made subjects. */
    edits: () => db.getAll('edits'),
    saveEdit: (e: SubjectEdit) => putNow('edits', e),
    deleteEdit: (id: SubjectId) => deleteNow('edits', id),
    places: () => db.getAll('places'),
    savePlace: (p: Place) => putNow('places', p),
    forgetPlace: (id: string) => deleteNow('places', id),
    history: () => db.getAll('history'),
    saveWatched: (w: Watched) => putNow('history', w),
    forgetWatched: (id: string) => deleteNow('history', id),
    async clearHistory() {
      dropCopies('history');
      const tx = db.transaction('history', 'readwrite'), gone = tx.store.clear();
      tx.commit();
      await Promise.all([gone, tx.done]);
    },
    /** What the person wrote in videos. */
    notesOf: () => db.getAll('written'),
    saveNoteOf: (n: Note) => putNow('written', n),
    deleteNoteOf: (id: string) => deleteNow('written', id),
    revise: () => db.getAll('revise'),
    saveRevise: (r: Revise) => putNow('revise', r),
    deleteRevise: (id: string) => deleteNow('revise', id),
    practice: () => db.getAll('practice'),
    savePractice: (p: Practice) => putNow('practice', p),
    deletePractice: (id: string) => deleteNow('practice', id),
    plan: async (): Promise<Plan | null> => (await db.get('plan', 'today')) ?? null,
    savePlan: (p: Plan) => putNow('plan', p),
    forgetPlan: () => deleteNow('plan', 'today'),
    saved: async () => (await db.getAll('saved')).sort((a, b) => b.when - a.when),
    save: (id: string, when: number) => putNow('saved', { id, when }),
    unsave: (id: string) => deleteNow('saved', id),
    removed: () => ids('removed'),
    remove: (id: string) => putNow('removed', { id }),
    restore: (id: string) => deleteNow('removed', id),
    gone: () => ids('gone'),
    setGone: async (id: string, gone: boolean) => { await (gone ? db.put('gone', { id }) : db.delete('gone', id)); },

    channelState: () => db.getAll('channels'),
    saveChannelState: async (c: ChannelState) => { await db.put('channels', c); },
    deleteChannelState: (id: string) => db.delete('channels', id),
    /** Channels the person trusts or hides, newest first. */
    choices: async () => (await db.getAll('choices')).map(newChoice).sort((a, b) => b.at - a.at),
    saveChoice: (c: ChannelChoice) => putNow('choices', c),
    deleteChoice: (id: string) => deleteNow('choices', id),
    usage,
    addUsage: (date: string, units: number) => changeUsage(date, (u) => ({ ...u, units: u.units + units })),
    blockUsage: (date: string) => changeUsage(date, (u) => ({ ...u, blocked: true })),
    addSearch: (date: string) => changeUsage(date, (u) => ({ ...u, searches: u.searches + 1 })),
    blockSearches: (date: string) => changeUsage(date, (u) => ({ ...u, searchesBlocked: true })),
    search: async (key: string): Promise<SavedSearch | null> => (await db.get('searches', key)) ?? null,
    /** Also deletes the searches of other days. */
    async saveSearch(s: SavedSearch) {
      const tx = db.transaction('searches', 'readwrite');
      const old = (await tx.store.getAll()).filter((x) => x.date !== s.date);
      await Promise.all([...old.map((x) => tx.store.delete(x.key)), tx.store.put(s), tx.done]);
    },
    playlists: () => db.getAll('playlists'),
    savePlaylist: async (p: Playlist) => { await db.put('playlists', p); },
    /** Newest first. */
    courses: async () => (await db.getAll('courses')).sort((a, b) => b.madeAt - a.madeAt),
    saveCourse: (c: OwnCourse) => putNow('courses', c),
    deleteCourse: (id: string) => deleteNow('courses', id),
    topics: async () => (await db.getAll('topics')).sort((a, b) => a.addedAt - b.addedAt),
    saveTopic: (t: Topic) => putNow('topics', t),
    async deleteTopic(id: string) {
      const tx = db.transaction(['topics', 'topicVideos'], 'readwrite');
      const gone = [tx.objectStore('topics').delete(id), tx.objectStore('topicVideos').delete(id)];
      tx.commit();
      await Promise.all([...gone, tx.done]);
    },
    topicVideos: () => db.getAll('topicVideos'),
    saveTopicVideos: async (t: TopicVideos) => { await db.put('topicVideos', t); },
    found: () => db.getAll('found'),
    saveFound: (f: Found) => putNow('found', f),
    /** All of it or nothing. */
    async writeAll(e: Everything) {
      const tx = db.transaction(['settings', 'paths', 'places', 'history', 'written', 'revise', 'practice', 'saved', 'removed', 'courses', 'topics', 'found', 'choices', 'subjects', 'edits'], 'readwrite');
      tx.done.catch(() => {}); // the error is given below
      try {
        const work: Promise<unknown>[] = [];
        const add = (p: Promise<unknown>) => { p.catch(() => {}); work.push(p); };
        if (e.settings) add(tx.objectStore('settings').put(e.settings, 'all'));
        for (const x of e.paths) add(tx.objectStore('paths').put(x));
        for (const x of e.places) add(tx.objectStore('places').put(x));
        for (const x of e.history) add(tx.objectStore('history').put(x));
        for (const x of e.notes) add(tx.objectStore('written').put(x));
        for (const x of e.revise) add(tx.objectStore('revise').put(x));
        for (const x of e.practice) add(tx.objectStore('practice').put(x));
        for (const x of e.saved) add(tx.objectStore('saved').put(x));
        for (const id of e.removed) add(tx.objectStore('removed').put({ id }));
        for (const x of e.courses) add(tx.objectStore('courses').put(x));
        for (const x of e.topics) add(tx.objectStore('topics').put(x));
        for (const x of e.channels) add(tx.objectStore('choices').put(x));
        for (const x of e.found) add(tx.objectStore('found').put(x));
        for (const x of e.mine) add(tx.objectStore('subjects').put(x));
        for (const x of e.edits) add(tx.objectStore('edits').put(x));
        await Promise.all([...work, tx.done]);
      } catch (error) {
        try { tx.abort(); } catch { /* it has already stopped */ }
        throw error;
      }
    },
    /** When a backup file was last made on this device. */
    backupAt: async (): Promise<number | null> => (await db.get('notes', 'backup'))?.at ?? null,
    saveBackupAt: async (at: number) => { await db.put('notes', { at, error: null }, 'backup'); },
    note: async (): Promise<UpdateNote> => (await db.get('notes', 'update')) ?? { at: 0, error: null },
    saveNote: async (n: UpdateNote) => { await db.put('notes', n, 'update'); },
  };
}
