import { describe, expect, test, vi } from 'vitest';
import { createClient, YouTubeError, type Problem } from '../src/youtube/client';
import { langOf } from '../src/youtube/details';
import { nextReset, pacificDate } from '../src/youtube/usage';

const KEY = 'SECRET-KEY';
const NOON = Date.parse('2026-12-24T20:00:00Z');

/** A small usage counter in memory, with the same rules as the database. */
function counter() {
  const days = new Map<string, { units: number; blocked: boolean; searches: number; searchesBlocked: boolean }>();
  const day = (date: string) => days.get(date) ?? days.set(date, { units: 0, blocked: false, searches: 0, searchesBlocked: false }).get(date)!;
  return { days, usage: async (date: string) => ({ date, ...day(date) }), addUsage: async (date: string, n: number) => { day(date).units += n; }, blockUsage: async (date: string) => { day(date).blocked = true; }, addSearch: async (date: string) => { day(date).searches++; }, blockSearches: async (date: string) => { day(date).searchesBlocked = true; } };
}
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const refusal = (status: number, o: { detail?: string; error?: string; limit?: string }) => reply(status, { error: { message: `Bad ${KEY}`, details: o.detail ? [{ reason: o.detail, metadata: { quota_limit: o.limit } }] : [], errors: o.error ? [{ reason: o.error }] : [] } });
function setup(answers: (() => Response | Error)[]) {
  const store = counter();
  let i = 0, time = NOON;
  const fetch = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => { const a = answers[Math.min(i++, answers.length - 1)]!(); if (a instanceof Error) throw a; return a; });
  const sleep = vi.fn(async (_ms: number) => {});
  return { store, fetch, sleep, setTime: (t: number) => { time = t; }, client: createClient({ key: KEY, store, fetch, sleep, now: () => time }) };
}
const problemOf = (p: Promise<unknown>) => p.then(() => 'none', (e: unknown) => (e instanceof YouTubeError ? e.problem : `other error: ${e}`));

test('the key travels in the header, never in the address', async () => {
  const { client, fetch } = setup([() => reply(200, { items: [1] })]);
  expect(await client.get('videos', { id: 'a,b', part: 'snippet' })).toEqual({ items: [1] });
  const [url, init] = fetch.mock.calls[0]!;
  expect(String(url)).toBe('https://youtube.googleapis.com/youtube/v3/videos?id=a%2Cb&part=snippet');
  expect(new Headers(init!.headers).get('X-Goog-Api-Key')).toBe(KEY);
});

describe('problems', () => {
  test.each<[string, () => Response | Error, Problem]>([
    ['wrong key', () => refusal(400, { detail: 'API_KEY_INVALID' }), 'bad-key'],
    ['website not allowed', () => refusal(403, { detail: 'API_KEY_HTTP_REFERRER_BLOCKED' }), 'blocked-site'],
    ['website not allowed, as YouTube really answers since December 2026', () => refusal(403, { detail: 'ACCESS_DENIED', error: 'forbidden' }), 'blocked-site'],
    ['YouTube not turned on', () => refusal(403, { detail: 'SERVICE_DISABLED' }), 'api-off'],
    ['YouTube not turned on, old style', () => refusal(403, { error: 'accessNotConfigured' }), 'api-off'],
    ['key limited to other services', () => refusal(403, { detail: 'API_KEY_SERVICE_BLOCKED' }), 'api-off'],
    ['limit finished', () => refusal(403, { error: 'quotaExceeded' }), 'limit'],
    ['daily limit finished, new style', () => refusal(429, { detail: 'RATE_LIMIT_EXCEEDED', limit: 'defaultPerDayPerProject' }), 'limit'],
    ['too many requests in one minute', () => refusal(429, { detail: 'RATE_LIMIT_EXCEEDED', limit: 'defaultPerMinutePerProject' }), 'server'],
    ['no internet', () => new TypeError('Failed to fetch'), 'offline'],
    ['YouTube is down', () => refusal(503, {}), 'server'],
    ['not found', () => refusal(404, { error: 'playlistNotFound' }), 'other'],
  ])('%s', async (_, answer, problem) => {
    const { client } = setup([answer]);
    expect(await problemOf(client.get('videos', {}))).toBe(problem);
  });
  test('an error never contains the key', async () => {
    const { client } = setup([() => refusal(400, { detail: 'API_KEY_INVALID' })]);
    const e = await client.get('videos', {}).catch((x: Error) => x) as Error;
    expect(`${e.message} ${e.stack} ${JSON.stringify(e)}`).not.toContain(KEY);
  });
  test('an answer that is not JSON is a server problem', async () => {
    const { client } = setup([() => new Response('<html>', { status: 200 })]);
    expect(await problemOf(client.get('videos', {}))).toBe('server');
  });
});

describe('trying again', () => {
  test('server problems: after 1, 4 and 10 seconds, then gives up', async () => {
    const { client, sleep, fetch } = setup([() => refusal(500, {})]);
    expect(await problemOf(client.get('videos', {}))).toBe('server');
    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([1000, 4000, 10000]);
    expect(fetch).toHaveBeenCalledTimes(4);
  });
  test('no internet for a moment', async () => {
    const { client } = setup([() => new TypeError('x'), () => reply(200, { ok: 1 })]);
    expect(await client.get('videos', {})).toEqual({ ok: 1 });
  });
  test('a wrong key is not tried again', async () => {
    const { client, fetch } = setup([() => refusal(400, { detail: 'API_KEY_INVALID' })]);
    await problemOf(client.get('videos', {}));
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe('daily counter', () => {
  test('every answered request adds 1 unit', async () => {
    const { client, store } = setup([() => reply(200, {})]);
    await client.get('videos', {});
    await client.get('channels', {});
    expect(store.days.get('2026-12-24')!.units).toBe(2);
  });
  test('a limit for one minute does not block the whole day', async () => {
    const { client, store } = setup([() => refusal(429, { detail: 'RATE_LIMIT_EXCEEDED', limit: 'defaultPerMinutePerProject' }), () => reply(200, { ok: 1 })]);
    expect(await client.get('videos', {})).toEqual({ ok: 1 });
    expect(store.days.get('2026-12-24')!.blocked).toBe(false);
  });
  test('after the limit nothing is sent until the next Pacific day', async () => {
    const { client, fetch, setTime } = setup([() => refusal(403, { error: 'quotaExceeded' }), () => reply(200, { ok: 1 })]);
    await problemOf(client.get('videos', {}));
    expect(await problemOf(client.get('videos', {}))).toBe('limit');
    expect(fetch).toHaveBeenCalledTimes(1);
    setTime(NOON + 86_400_000);
    expect(await client.get('videos', {})).toEqual({ ok: 1 });
  });
});

test.each([['2026-12-24T07:59:00Z', '2026-12-23'], ['2026-12-24T08:01:00Z', '2026-12-24'], ['2026-07-01T07:01:00Z', '2026-07-01']])('%s is %s in Pacific time', (utc, date) => expect(pacificDate(Date.parse(utc))).toBe(date));

describe('searches', () => {
  test('a search uses 1 search and no units', async () => {
    const { client, store } = setup([() => reply(200, {})]);
    await client.get('search', { q: 'hooks' });
    expect(store.days.get('2026-12-24')).toMatchObject({ units: 0, searches: 1 });
  });
  test('a finished search limit stops searches, not updates', async () => {
    const { client, store } = setup([() => refusal(403, { error: 'quotaExceeded' }), () => reply(200, { ok: 1 })]);
    expect(await problemOf(client.get('search', {}))).toBe('limit');
    expect(store.days.get('2026-12-24')).toMatchObject({ blocked: false, searchesBlocked: true });
    expect(await problemOf(client.get('search', {}))).toBe('limit');
    expect(await client.get('videos', {})).toEqual({ ok: 1 });
  });
  test('a finished unit limit does not count as a finished search limit', async () => {
    const { client, store } = setup([() => refusal(403, { error: 'quotaExceeded' })]);
    await problemOf(client.get('videos', {}));
    expect(store.days.get('2026-12-24')).toMatchObject({ blocked: true, searchesBlocked: false });
  });
  test('the 101st search is not sent', async () => {
    const { client, store, fetch } = setup([() => reply(200, {})]);
    for (let i = 0; i < 100; i++) await store.addSearch('2026-12-24');
    expect(await problemOf(client.get('search', {}))).toBe('limit');
    expect(fetch).not.toHaveBeenCalled();
  });
  test('a failed search is not sent again by itself, because each one may count', async () => {
    const { client, fetch } = setup([() => refusal(500, {})]);
    expect(await problemOf(client.get('search', {}))).toBe('server');
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
test.each([['2026-12-24T12:00:00Z', '2026-12-25T08:00:00.000Z'], ['2026-07-01T06:59:00Z', '2026-07-01T07:00:00.000Z'], ['2026-07-01T07:00:00Z', '2026-07-02T07:00:00.000Z'], ['2026-03-08T09:00:00Z', '2026-03-09T07:00:00.000Z'], ['2026-11-01T08:00:00Z', '2026-11-02T08:00:00.000Z']])('after %s the limits start again at %s', (now, reset) => {
  expect(new Date(nextReset(Date.parse(now))).toISOString()).toBe(reset);
});
test.each([
  ['Share market kaise sikhe', undefined, 'hinglish'], ['Photoshop tutorial in Hindi', undefined, 'hinglish'], ['Guitar lesson 1 (Hindi)', undefined, 'hinglish'], ['फोटोशॉप सीखें', undefined, 'hinglish'], ['Learn guitar', 'hi', 'hinglish'],
  ['Photoshop for beginners', undefined, 'english'], ['Learn guitar', 'en-US', 'english'], ['The history of Hindi films', undefined, 'english'],
])('the language of "%s" (%s) is %s', (title, defaultAudioLanguage, lang) => {
  expect(langOf({ id: 'x', snippet: { title, channelId: 'c', channelTitle: 'c', publishedAt: '', ...(defaultAudioLanguage ? { defaultAudioLanguage } : {}) } })).toBe(lang);
});
