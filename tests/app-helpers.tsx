import 'fake-indexeddb/auto';
import { cleanup, render, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, vi } from 'vitest';
import { App } from '../src/app';
import type { MountPlayer, PlayerOptions } from '../src/player/player';
import { openStore, type Store } from '../src/store/db';
import type { Settings, Video } from '../src/types';
import { YouTubeError, type Client, type Problem } from '../src/youtube/client';
import { catalogVideos } from './helpers';

export const NOW = Date.parse('2026-12-24T12:00:00Z');
export const settings: Settings = { key: 'saved-key', privacyAt: 1, subjects: ['ai', 'content'], langs: ['hinglish', 'english'] };
let n = 0;
window.scrollTo = () => {}; // jsdom has no scrolling

afterEach(() => { cleanup(); localStorage.clear(); history.replaceState(null, ''); });

/** A player that does what the test tells it to do. */
export function fakePlayer() {
  const p = { mounted: [] as PlayerOptions[], destroyed: 0, at: 0, jumps: [] as number[], slow: false, get last() { return this.mounted.at(-1)!; } };
  const mount: MountPlayer = (_el, o) => { p.mounted.push(o); p.at = o.start; return { time: () => p.at, destroy: () => { p.destroyed++; }, jump: (s) => { p.jumps.push(s); if (!p.slow) p.at = s; } }; };
  return { p, mount };
}

export async function start(o: { settings?: Settings | null; videos?: Video[]; prepare?: (s: Store) => Promise<void>; keyProblem?: (key: string) => Problem | null; update?: Problem | null; online?: boolean; description?: string | Problem } = {}) {
  const store = await openStore(`app-${++n}`);
  if (o.settings !== null) await store.saveSettings(o.settings ?? settings);
  await store.putVideos(o.videos ?? catalogVideos(NOW));
  // Everything was checked just now, so no update runs unless the test asks for one.
  const { CHANNELS } = await import('../src/catalog/channels');
  if (o.update === undefined) for (const c of CHANNELS) await store.saveChannelState({ id: c.id, pages: 4, next: null, updatedAt: NOW });
  await o.prepare?.(store);
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(o.online ?? true);
  const keys: string[] = [];
  const asked: string[] = []; // videos whose description was asked for
  const makeClient = (key: string): Client => ({
    test: async () => { keys.push(key); const problem = o.keyProblem?.(key); if (problem) throw new YouTubeError(problem); },
    get: async (path, params) => {
      if (o.description !== undefined && path === 'videos' && params.part === 'snippet') {
        asked.push(params.id!);
        if (o.description === 'server' || o.description === 'offline') throw new YouTubeError(o.description);
        return { items: [{ id: params.id, snippet: { description: o.description } }] };
      }
      if (o.update) throw new YouTubeError(o.update);
      return { items: [] };
    },
  });
  const { p, mount } = fakePlayer();
  const view = render(<App store={store} makeClient={makeClient} mountPlayer={mount} quick={localStorage} now={() => NOW} />);
  await waitFor(() => { if (!document.querySelector('main, form, [role=status]')) throw new Error('not ready'); });
  return { store, keys, asked, player: p, view };
}
export const button = (name: string | RegExp, inside: HTMLElement = document.body) => within(inside).getByRole('button', { name });
export { screen, waitFor, within };
