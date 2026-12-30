import { COURSES, LISTS, type Course, type List } from '../catalog/playlists';
import { pickedIds, SUBJECTS } from '../catalog/subjects';
import { teachersOf, type Teacher } from '../feed/channels';
import type { ChannelState, Store } from '../store/db';
import { allChanged } from '../subjects/edit';
import type { Lang, SubjectId } from '../types';
import { YouTubeError, type Client, type Problem } from '../youtube/client';
import { toVideo, type Details } from '../youtube/details';

const HOUR = 3_600_000;
const CHECK_CHANNELS = 12 * HOUR;
const REFRESH_DETAILS = 25 * 24 * HOUR;
const REFRESH_COURSES = 7 * 24 * HOUR;
const MAX_PAGES = 4; // 200 videos for each channel
const AT_ONCE = 50;
/** Videos not known yet that one update asks for: at most 100 units. The rest waits for the next one, so that no list can stop everything else. */
const MOST_UNKNOWN = 5000;

export interface UpdateOptions {
  store: Store;
  client: Pick<Client, 'get'>;
  now: () => number;
  online: () => boolean;
  /** Also asks for own videos that are not on this device, for example after restoring a backup. */
  missing?: boolean;
  /** Called when new videos are ready: first the chosen lessons, then after each channel. */
  onProgress?: (p: { done: number; total: number }) => void;
}

const chunks = <T>(list: T[]): T[][] => Array.from({ length: Math.ceil(list.length / AT_ONCE) }, (_, i) => list.slice(i * AT_ONCE, (i + 1) * AT_ONCE));

/** Gets new videos and keeps old details fresh. Safe to stop at any moment: the next run continues. */
export async function runUpdate({ store, client, now, online, missing: wantMissing, onProgress }: UpdateOptions): Promise<'fresh' | 'updated' | Problem> {
  const start = now();
  if (await store.deleteOldVideos(start)) {
    // The list is too old to trust: read every channel again from the start.
    for (const c of await store.channelState()) await store.saveChannelState({ id: c.id, pages: 0, next: null, updatedAt: 0 });
  }
  if (!online()) return 'offline';

  const have = new Map((await store.videos()).map((v) => [v.id, v.fetchedAt]));
  const states = new Map((await store.channelState()).map((c) => [c.id, c]));
  const stateOf = (c: Teacher): ChannelState => states.get(c.id) ?? { id: c.id, pages: 0, next: null, updatedAt: 0 };
  const gone = await store.gone();
  // What is known about videos from teachers outside our channels.
  const others = new Map<string, { subject: SubjectId; lang: Lang }>((await store.found()).map((f) => [f.id, f]));
  const playlists = new Map((await store.playlists()).map((p) => [p.id, p]));
  const lists: (List & Partial<Course>)[] = [...COURSES, ...LISTS];
  for (const c of lists) for (const id of playlists.get(c.id)?.ids ?? []) others.set(id, c);
  const readTeachers = async () => { const [choices, own, edits] = await Promise.all([store.choices(), store.subjects(), store.edits()]); return { choices, own, edits, all: teachersOf([...SUBJECTS, ...own].map((s) => s.id), choices, own, edits) }; };
  const settings = await store.settings(), { choices, own, edits, all } = await readTeachers();
  const followed = settings?.subjects ?? SUBJECTS.map((s) => s.id);
  // Also those the person chose or searched for a step. The screens can be ahead of what is saved, so nothing is told to them here.
  const picks = pickedIds(followed, allChanged(own, edits));
  /** The person wants these, so it is remembered when YouTube has them no more. */
  const wanted = new Set(picks);
  const isOld = (id: string) => start - (have.get(id) ?? -Infinity) >= REFRESH_DETAILS;

  const channels = [...teachersOf(followed, choices, own, edits).values()].filter((t) => !t.lists);
  // Subjects that are turned off keep their videos, so their teachers must be known too. Read again while this runs, because the person can stop trusting one.
  let teachers = all;
  const isTeacher = async (c: Teacher) => (teachers = (await readTeachers()).all).has(c.id);
  const due = channels.filter((c) => start - stateOf(c).updatedAt >= CHECK_CHANNELS);
  const total = channels.length + 1;
  let asked = false;
  let failure: Problem | null = null;
  /** Nothing asked means nothing new, so the screens need not read everything again. */
  const tell = (done: number) => { if (asked) onProgress?.({ done, total }); };

  let left = MOST_UNKNOWN;
  /** Those that are new come before those YouTube did not know last time. */
  function some(ids: string[]): string[] {
    const news = new Set(ids.filter((id) => !have.has(id)).sort((a, b) => Number(gone.has(a)) - Number(gone.has(b))).slice(0, left));
    left -= news.size;
    return ids.filter((id) => have.has(id) || news.has(id));
  }

  async function getDetails(ids: string[]) {
    for (const part of chunks(ids)) {
      asked = true;
      const answer: { items?: Details[] } = await client.get('videos', { part: 'snippet,contentDetails,status', id: part.join(), maxResults: String(AT_ONCE) });
      teachers = (await readTeachers()).all;
      const usable = (answer.items ?? []).flatMap((d) => toVideo(d, start, others.get(d.id), teachers) ?? []);
      const found = new Set(usable.map((v) => v.id));
      const lost = part.filter((id) => !found.has(id));
      await store.putVideos(usable);
      await store.deleteVideos(lost);
      for (const v of usable) { have.set(v.id, start); if (gone.delete(v.id)) await store.setGone(v.id, false); }
      for (const id of lost) { have.delete(id); if (wanted.has(id) && !gone.has(id)) { gone.add(id); await store.setGone(id, true); } }
    }
  }

  async function getPage(c: Teacher, playlistId: string, pageToken: string | null) {
    asked = true;
    const before = stateOf(c);
    const page: { items?: { contentDetails: { videoId: string } }[]; nextPageToken?: string } = await client.get('playlistItems', { part: 'contentDetails', playlistId, maxResults: String(AT_ONCE), ...(pageToken ? { pageToken } : {}) });
    await getDetails((page.items ?? []).map((i) => i.contentDetails.videoId).filter((id) => !have.has(id)));
    const newest = !pageToken;
    // Reading the newest page again must not lose the place in the older pages.
    const state: ChannelState = newest && before.pages > 0
      ? { ...before, updatedAt: start }
      : { id: c.id, pages: before.pages + 1, next: page.nextPageToken ?? null, updatedAt: newest ? start : before.updatedAt };
    states.set(c.id, state);
    if (await isTeacher(c)) await store.saveChannelState(state);
  }

  /** One channel's own problem is skipped; a general problem stops the update. */
  async function tryChannel(c: Teacher, work: () => Promise<void>) {
    if (!(await isTeacher(c))) { states.set(c.id, { ...stateOf(c), next: null }); return; }
    try {
      await work();
    } catch (e) {
      if (!(e instanceof YouTubeError) || e.problem !== 'other') throw e;
      const state = { ...stateOf(c), next: null, updatedAt: start };
      states.set(c.id, state);
      await store.saveChannelState(state);
    }
  }

  try {
    const missing = (id: string) => isOld(id) && (!gone.has(id) || due.length > 0);
    await getDetails(some(picks.filter(missing)));
    let done = total - due.length;
    tell(done); // Home can be shown now
    for (const c of lists.filter((x) => [x, ...(x.also ?? [])].some((at) => followed.includes(at.subject)) && start - (playlists.get(x.id)?.fetchedAt ?? -Infinity) >= REFRESH_COURSES)) {
      const ids: string[] = [];
      try {
        for (let page = 0, next: string | undefined = ''; next !== undefined && page < MAX_PAGES; page++) {
          asked = true;
          const answer: { items?: { contentDetails: { videoId: string } }[]; nextPageToken?: string } = await client.get('playlistItems', { part: 'contentDetails', playlistId: c.id, maxResults: String(AT_ONCE), ...(next ? { pageToken: next } : {}) });
          ids.push(...(answer.items ?? []).map((i) => i.contentDetails.videoId));
          next = answer.nextPageToken;
        }
      } catch (e) {
        if (!(e instanceof YouTubeError) || e.problem !== 'other') throw e;
        ids.splice(0, ids.length, ...(playlists.get(c.id)?.ids ?? [])); // the course is gone: keep what we have
      }
      for (const id of ids) others.set(id, c);
      await getDetails(ids.filter((id) => !have.has(id)));
      await store.savePlaylist({ id: c.id, ids: [...new Set(ids)], fetchedAt: start });
    }
    tell(done);

    const older = () => channels.filter((c) => { const s = stateOf(c); return s.next !== null && s.pages < MAX_PAGES; });
    if (due.length || older().length) {
      asked = true;
      const uploads = new Map<string, string>();
      for (const part of chunks(channels.map((c) => c.id))) {
        const answer: { items?: { id: string; contentDetails: { relatedPlaylists: { uploads: string } } }[] } = await client.get('channels', { part: 'contentDetails', id: part.join(), maxResults: String(AT_ONCE) });
        for (const i of answer.items ?? []) uploads.set(i.id, i.contentDetails.relatedPlaylists.uploads);
      }
      for (const c of due) {
        const list = uploads.get(c.id);
        await tryChannel(c, async () => { if (!list) throw new YouTubeError('other'); await getPage(c, list, null); });
        tell(++done);
      }
      for (let list = older(); list.length; list = older()) {
        for (const c of list) await tryChannel(c, async () => { const from = uploads.get(c.id); if (!from) throw new YouTubeError('other'); await getPage(c, from, stateOf(c).next); });
        tell(total);
      }
    }

    for (const f of await store.found()) if (!others.has(f.id)) others.set(f.id, f); // also those opened while this update was running
    const mine = [...[...(await store.places()), ...(await store.saved()), ...(await store.history()), ...(await store.revise())].map((x) => x.id), ...(await store.notesOf()).map((n) => n.video), ...(await store.courses()).flatMap((c) => c.ids)];
    for (const id of mine) wanted.add(id);
    const all = new Set([...have.keys(), ...mine.filter((id) => have.has(id) || due.length > 0 || wantMissing)]);
    await getDetails(some([...all].filter(isOld)));
  } catch (e) {
    if (!(e instanceof YouTubeError)) throw e;
    failure = e.problem;
  }

  if (failure) {
    const last = await store.note();
    if (failure !== 'offline') await store.saveNote({ at: last.at, error: failure });
    return failure;
  }
  if (!asked) return 'fresh';
  await store.saveNote({ at: start, error: null });
  return 'updated';
}
