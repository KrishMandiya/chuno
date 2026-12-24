import { pickedIds } from '../catalog/subjects';
import type { Store } from '../store/db';
import { DAILY_SEARCHES, pacificDate } from './usage';

export type Problem = 'offline' | 'bad-key' | 'blocked-site' | 'api-off' | 'limit' | 'server' | 'other';

/** Never carries YouTube's own error text, because that text can contain the key. */
export class YouTubeError extends Error {
  constructor(readonly problem: Problem) {
    super(`YouTube problem: ${problem}`);
    this.name = 'YouTubeError';
  }
}

const REASONS: Record<string, Problem> = {
  API_KEY_INVALID: 'bad-key',
  keyInvalid: 'bad-key',
  API_KEY_HTTP_REFERRER_BLOCKED: 'blocked-site',
  ACCESS_DENIED: 'blocked-site', // what YouTube really answers (checked on 25 December 2026)
  SERVICE_DISABLED: 'api-off',
  accessNotConfigured: 'api-off',
  API_KEY_SERVICE_BLOCKED: 'api-off',
  quotaExceeded: 'limit',
  dailyLimitExceeded: 'limit',
};
const ADDRESS = 'https://youtube.googleapis.com/youtube/v3/';
const WAITS = [1000, 4000, 10_000];

export interface ClientOptions {
  key: string;
  store: Pick<Store, 'usage' | 'addUsage' | 'blockUsage' | 'addSearch' | 'blockSearches'>;
  fetch?: typeof fetch;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}
export type Client = ReturnType<typeof createClient>;

/** The only code that talks to YouTube. Counts every request. */
export function createClient({ key, store, fetch = (...a) => globalThis.fetch(...a), now = Date.now, sleep = (ms) => new Promise((done) => setTimeout(done, ms)) }: ClientOptions) {
  async function once(path: string, params: Record<string, string>): Promise<any> {
    const date = pacificDate(now());
    const isSearch = path === 'search';
    const used = await store.usage(date);
    if (isSearch ? used.searchesBlocked || used.searches >= DAILY_SEARCHES : used.blocked) throw new YouTubeError('limit');
    let answer: Response;
    try {
      answer = await fetch(`${ADDRESS}${path}?${new URLSearchParams(params)}`, { headers: { 'X-Goog-Api-Key': key } });
    } catch {
      throw new YouTubeError('offline');
    }
    await (isSearch ? store.addSearch(date) : store.addUsage(date, 1));
    const body = await answer.json().catch(() => null);
    if (answer.ok && body) return body;
    if (answer.ok || answer.status >= 500) throw new YouTubeError('server');
    const parts: { reason?: string; metadata?: { quota_limit?: string } }[] = [...(body?.error?.details ?? []), ...(body?.error?.errors ?? [])];
    const today = parts.some((d) => /PerDay/i.test(d.metadata?.quota_limit ?? ''));
    // Too many requests in one minute is over soon; the daily limit is not.
    const problem = today ? 'limit' : parts.map((d) => REASONS[d.reason ?? '']).find(Boolean) ?? (answer.status === 429 ? 'server' : 'other');
    if (problem === 'limit') await (isSearch ? store.blockSearches(date) : store.blockUsage(date));
    throw new YouTubeError(problem);
  }

  async function get(path: 'channels' | 'playlistItems' | 'videos' | 'search', params: Record<string, string>) {
    if (path === 'search') return once(path, params); // each try may count, so a person decides to try again
    for (let i = 0; ; i++) {
      try {
        return await once(path, params);
      } catch (e) {
        const again = e instanceof YouTubeError && (e.problem === 'server' || e.problem === 'offline');
        const wait = WAITS[i];
        if (!again || wait === undefined) throw e;
        await sleep(wait);
      }
    }
  }
  return {
    get,
    /** Checks the key with the cheapest request. No retries, because a person is waiting. */
    test: async (): Promise<void> => { await once('videos', { part: 'id', id: pickedIds()[0]! }); },
  };
}
