import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, vi } from 'vitest';
import { App } from '../src/app';
import type { MountPlayer, PlayerOptions } from '../src/player/player';
import { openStore, type Store } from '../src/store/db';
import type { Settings, Video } from '../src/types';
import { YouTubeError, type Client, type Problem } from '../src/youtube/client';
import { catalogVideos } from './helpers';

export const NOW = Date.parse('2026-12-24T12:00:00Z');
export const settings: Settings = { key: 'saved-key', privacyAt: 1, subjects: ['ai', 'content'], langs: ['hinglish', 'english'], revise: false }; // the question after a lesson has its own tests
let n = 0;
window.scrollTo = () => {}; // jsdom has no scrolling

afterEach(() => { cleanup(); localStorage.clear(); history.replaceState(null, ''); });

/** A player that does what the test tells it to do. */
export function fakePlayer() {
  const p = { mounted: [] as PlayerOptions[], destroyed: 0, at: 0, jumps: [] as number[], slow: false, get last() { return this.mounted.at(-1)!; } };
  const mount: MountPlayer = (_el, o) => { p.mounted.push(o); p.at = o.start; return { time: () => p.at, destroy: () => { p.destroyed++; }, jump: (s) => { p.jumps.push(s); if (!p.slow) p.at = s; } }; };
  return { p, mount };
}

export async function start(o: { settings?: Settings | null; videos?: Video[]; prepare?: (s: Store) => Promise<void>; keyProblem?: (key: string) => Problem | null; update?: Problem | null; online?: boolean; description?: string | Problem; youtube?: { id: string; title: string }[] | Problem; /** Searches answer after this. */ slowSearch?: Promise<void>; now?: () => number; /** A newer version of the app waits. */ newVersion?: boolean } = {}) {
  const store = await openStore(`app-${++n}`);
  if (o.settings !== null) await store.saveSettings(o.settings ?? settings);
  await store.putVideos(o.videos ?? catalogVideos(NOW));
  // Everything was checked just now, so no update runs unless the test asks for one.
  const { CHANNELS } = await import('../src/catalog/channels');
  if (o.update === undefined) for (const c of CHANNELS) await store.saveChannelState({ id: c.id, pages: 4, next: null, updatedAt: NOW });
  const { COURSES, LISTS } = await import('../src/catalog/playlists');
  for (const c of [...COURSES, ...LISTS]) await store.savePlaylist({ id: c.id, ids: [], fetchedAt: NOW });
  await o.prepare?.(store);
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(o.online ?? true);
  const keys: string[] = [];
  const searches: Record<string, string>[] = [];
  const asked: string[] = []; // videos whose details were asked for
  const makeClient = (key: string): Client => ({
    test: async () => { keys.push(key); const problem = o.keyProblem?.(key); if (problem) throw new YouTubeError(problem); },
    get: async (path, params) => {
      if (o.description !== undefined && path === 'videos' && params.part === 'snippet') {
        asked.push(params.id!);
        if (o.description === 'server' || o.description === 'offline') throw new YouTubeError(o.description);
        return { items: [{ id: params.id, snippet: { description: o.description } }] };
      }
      if (path === 'search') {
        searches.push(params);
        await o.slowSearch;
        if (typeof o.youtube === 'string') { if (o.youtube === 'limit') await store.blockSearches('2026-12-24'); throw new YouTubeError(o.youtube); }
        await store.addSearch('2026-12-24');
        return { items: (o.youtube ?? []).map((i) => ({ id: { videoId: i.id } })) };
      }
      if (typeof o.youtube === 'string') throw new YouTubeError(o.youtube);
      if (Array.isArray(o.youtube) && path === 'playlistItems') return { items: o.youtube.map((i) => ({ contentDetails: { videoId: i.id }, snippet: { title: i.title } })) };
      if (Array.isArray(o.youtube) && path === 'channels') return { items: params.id!.split(',').map((id) => ({ id, contentDetails: { relatedPlaylists: { uploads: `UU${id.slice(2)}` } } })) };
      if (path === 'videos') asked.push(params.id!);
      if (Array.isArray(o.youtube) && path === 'videos') return { items: o.youtube.map((i) => ({ id: i.id, snippet: { title: i.title, description: '', channelId: 'UCnew', channelTitle: 'New channel', publishedAt: '2026-05-01T00:00:00Z', liveBroadcastContent: 'none' }, contentDetails: { duration: 'PT10M' }, status: { privacyStatus: 'public', embeddable: true } })) };
      if (o.update) throw new YouTubeError(o.update);
      return { items: [] };
    },
  });
  const { p, mount } = fakePlayer();
  const system = { restart: vi.fn(), newVersion: vi.fn(async () => o.newVersion ?? false), startNewVersion: vi.fn(), share: vi.fn(async (_url: string) => 'shared' as const), isProtected: async () => true };
  const view = render(<App store={store} makeClient={makeClient} mountPlayer={mount} quick={localStorage} now={o.now ?? (() => NOW)} system={system} />);
  await waitFor(() => { if (!document.querySelector('main, form, [role=status]')) throw new Error('not ready'); });
  return { store, keys, asked, searches, player: p, view, system };
}
export const button = (name: string | RegExp, inside: HTMLElement = document.body) => within(inside).getByRole('button', { name });
export { screen, waitFor, within };
/** Opens Settings and one of its rows. Returns the screen of that row. */
export async function openSettings(row?: string, title = row!): Promise<HTMLElement> {
  if (!screen.queryByRole('region', { name: 'Settings' })) fireEvent.click(button('Settings'));
  const settings = await screen.findByRole('region', { name: 'Settings' });
  if (!row) return settings;
  fireEvent.click(button(new RegExp(`^${row}`), settings));
  return screen.findByRole('region', { name: title });
}
