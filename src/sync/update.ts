import { CHANNELS } from '../catalog/channels';
import { pickedIds, SUBJECTS, VIDEO_LANG } from '../catalog/subjects';
import type { ChannelState, Store } from '../store/db';
import type { Channel, Lang, SubjectId, Video } from '../types';
import { readChapters } from '../youtube/chapters';
import { YouTubeError, type Client, type Problem } from '../youtube/client';

const HOUR = 3_600_000;
const CHECK_CHANNELS = 12 * HOUR;
const REFRESH_DETAILS = 25 * 24 * HOUR;
const MAX_PAGES = 4; // 200 videos for each channel
const AT_ONCE = 50;

export interface UpdateOptions {
  store: Store;
  client: Pick<Client, 'get'>;
  now: () => number;
  online: () => boolean;
  /** Called when new videos are ready: first the chosen lessons, then after each channel. */
  onProgress?: (p: { done: number; total: number }) => void;
}

const picked = new Map<string, SubjectId>(SUBJECTS.flatMap((s) => s.steps.flatMap((x) => [...x.main, ...x.more].map((id) => [id, s.id] as const))));
const channels = new Map(CHANNELS.map((c) => [c.id, c]));
const chunks = <T>(list: T[]): T[][] => Array.from({ length: Math.ceil(list.length / AT_ONCE) }, (_, i) => list.slice(i * AT_ONCE, (i + 1) * AT_ONCE));

/** PT1H2M3S as seconds. */
export function seconds(iso: string | undefined): number {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(iso ?? '');
  return m ? Number(m[1] ?? 0) * 86_400 + Number(m[2] ?? 0) * 3600 + Number(m[3] ?? 0) * 60 + Number(m[4] ?? 0) : 0;
}

interface Details {
  id: string;
  snippet: { title: string; description?: string; tags?: string[]; channelId: string; channelTitle: string; publishedAt: string; liveBroadcastContent?: string };
  contentDetails?: { duration?: string };
  status?: { privacyStatus?: string; embeddable?: boolean };
}

/** Null when the video cannot be used in the app. */
function toVideo(d: Details, now: number): Video | null {
  const length = seconds(d.contentDetails?.duration);
  const live = d.snippet.liveBroadcastContent;
  if (!length || d.status?.privacyStatus !== 'public' || d.status.embeddable === false || (live && live !== 'none')) return null;
  const byHand = picked.get(d.id);
  const channel = channels.get(d.snippet.channelId);
  const about: { subject: SubjectId; lang: Lang } | undefined = byHand ? { subject: byHand, lang: VIDEO_LANG[d.id]! } : channel;
  if (!about) return null;
  return {
    id: d.id, title: d.snippet.title, tags: (d.snippet.tags ?? []).slice(0, 12), channelId: d.snippet.channelId, channelTitle: d.snippet.channelTitle,
    seconds: length, published: d.snippet.publishedAt.slice(0, 10), subject: about.subject, lang: about.lang, picked: byHand !== undefined, fetchedAt: now,
    chapters: readChapters(d.snippet.description, length),
  };
}

/** Gets new videos and keeps old details fresh. Safe to stop at any moment: the next run continues. */
export async function runUpdate({ store, client, now, online, onProgress }: UpdateOptions): Promise<'fresh' | 'updated' | Problem> {
  const start = now();
  if (await store.deleteOldVideos(start)) {
    // The list is too old to trust: read every channel again from the start.
    for (const c of await store.channelState()) await store.saveChannelState({ id: c.id, pages: 0, next: null, updatedAt: 0 });
  }
  if (!online()) return 'offline';

  const have = new Map((await store.videos()).map((v) => [v.id, v.fetchedAt]));
  const states = new Map((await store.channelState()).map((c) => [c.id, c]));
  const stateOf = (c: Channel): ChannelState => states.get(c.id) ?? { id: c.id, pages: 0, next: null, updatedAt: 0 };
  const gone = await store.gone();
  const isOld = (id: string) => start - (have.get(id) ?? -Infinity) >= REFRESH_DETAILS;

  const due = CHANNELS.filter((c) => start - stateOf(c).updatedAt >= CHECK_CHANNELS);
  const total = CHANNELS.length + 1;
  let asked = false;
  let failure: Problem | null = null;

  async function getDetails(ids: string[]) {
    for (const part of chunks(ids)) {
      asked = true;
      const answer: { items?: Details[] } = await client.get('videos', { part: 'snippet,contentDetails,status', id: part.join(), maxResults: String(AT_ONCE) });
      const usable = (answer.items ?? []).flatMap((d) => toVideo(d, start) ?? []);
      const found = new Set(usable.map((v) => v.id));
      const lost = part.filter((id) => !found.has(id));
      await store.putVideos(usable);
      await store.deleteVideos(lost);
      for (const v of usable) { have.set(v.id, start); if (gone.delete(v.id)) await store.setGone(v.id, false); }
      for (const id of lost) { have.delete(id); if (picked.has(id) && !gone.has(id)) { gone.add(id); await store.setGone(id, true); } }
    }
  }

  async function getPage(c: Channel, playlistId: string, pageToken: string | null) {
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
    await store.saveChannelState(state);
  }

  /** One channel's own problem is skipped; a general problem stops the update. */
  async function tryChannel(c: Channel, work: () => Promise<void>) {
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
    await getDetails(pickedIds().filter(missing));
    let done = total - due.length;
    onProgress?.({ done, total });

    const older = () => CHANNELS.filter((c) => { const s = stateOf(c); return s.next !== null && s.pages < MAX_PAGES; });
    if (due.length || older().length) {
      asked = true;
      const answer: { items?: { id: string; contentDetails: { relatedPlaylists: { uploads: string } } }[] } = await client.get('channels', { part: 'contentDetails', id: CHANNELS.map((c) => c.id).join(), maxResults: String(AT_ONCE) });
      const uploads = new Map((answer.items ?? []).map((i) => [i.id, i.contentDetails.relatedPlaylists.uploads]));
      for (const c of due) {
        const list = uploads.get(c.id);
        await tryChannel(c, async () => { if (!list) throw new YouTubeError('other'); await getPage(c, list, null); });
        onProgress?.({ done: ++done, total });
      }
      for (let list = older(); list.length; list = older()) {
        for (const c of list) await tryChannel(c, async () => { const from = uploads.get(c.id); if (!from) throw new YouTubeError('other'); await getPage(c, from, stateOf(c).next); });
        onProgress?.({ done: total, total });
      }
    }

    const mine = [...(await store.places()), ...(await store.saved())].map((x) => x.id);
    const wanted = new Set([...have.keys(), ...mine.filter((id) => have.has(id) || due.length > 0)]);
    await getDetails([...wanted].filter(isOld));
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
