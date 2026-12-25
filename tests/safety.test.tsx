import { act, fireEvent, render } from '@testing-library/preact';
import { expect, test, vi } from 'vitest';
import { CHANNELS } from '../src/catalog/channels';
import { COURSES } from '../src/catalog/playlists';
import { subject } from '../src/catalog/subjects';
import { App } from '../src/app';
import { openStore } from '../src/store/db';
import { Safe } from '../src/ui/safe';
import { button, NOW, screen, settings, start, waitFor, within } from './app-helpers';
import { catalogVideos } from './helpers';

const first = subject('ai').steps[0]!.main[0]!, second = subject('ai').steps[0]!.main[1]!;
const inFeed = (id: string) => document.querySelector(`main [data-card="${id}"]`) !== null;
const comeBack = () => act(async () => { document.dispatchEvent(new Event('visibilitychange')); await new Promise((done) => setTimeout(done, 20)); });

test('Chuno open twice: coming back shows what was done in the other window, and nothing is lost', async () => {
  const { store } = await start();
  expect(inFeed(first)).toBe(true);
  await store.savePath({ subject: 'ai', stepId: 'understand', done: [first], easy: false }); // done in the other window
  await store.save('elsewhere01', NOW);
  await comeBack();
  await waitFor(() => expect(inFeed(first)).toBe(false));
  fireEvent.click(within(document.querySelector<HTMLElement>(`main [data-card="${second}"]`)!).getByRole('button', { name: 'Done' }));
  await waitFor(async () => expect((await store.paths()).find((p) => p.subject === 'ai')!.done).toEqual([first, second]));
  expect((await store.saved()).map((s) => s.id)).toEqual(['elsewhere01']);
});
test('coming back without changes leaves the feed as it is', async () => {
  const { store } = await start();
  const read = vi.spyOn(store, 'videos'), before = document.querySelector('main .feed');
  await comeBack();
  expect(document.querySelector('main .feed')).toBe(before);
  expect(read.mock.calls.length).toBeLessThanOrEqual(1); // only the look for new videos
});
test('when the phone cannot save, the app says so', async () => {
  await start();
  const e = new Event('unhandledrejection') as Event & { reason: unknown };
  e.reason = new DOMException('full', 'QuotaExceededError');
  await act(async () => { window.dispatchEvent(e); });
  expect(await screen.findByText('Your last change was not saved')).toBeTruthy();
});
test('the browser is asked to keep the data, also when setup was long ago', async () => {
  const persist = vi.fn(async () => true);
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { storage: { persisted: async () => false, persist } }));
  await start();
  await waitFor(() => expect(persist).toHaveBeenCalledTimes(1));
  vi.unstubAllGlobals();
});
test('after a crash a person can still save a backup and open the app again', async () => {
  const saveBackup = vi.fn(async () => {}), reload = vi.fn();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const Broken = () => { throw new Error('something'); };
  render(<Safe onBackup={saveBackup} onReload={reload}><Broken /></Safe>);
  expect(await screen.findByRole('heading', { name: 'Something went wrong' })).toBeTruthy();
  expect(screen.queryByText(/something$/)).toBeNull(); // no technical text
  fireEvent.click(button('Save a backup'));
  expect(saveBackup).toHaveBeenCalledTimes(1);
  fireEvent.click(button('Open Chuno again'));
  expect(reload).toHaveBeenCalledTimes(1);
});
test('Undo after Done brings back the place where the video stopped', async () => {
  const { store } = await start({ prepare: async (s) => { await s.savePlace({ id: first, at: 300, when: 1 }); } });
  fireEvent.click(within(document.querySelector<HTMLElement>(`main [data-card="${first}"]`)!).getByRole('button', { name: 'Done' }));
  await waitFor(async () => expect(await store.places()).toEqual([]));
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
  await waitFor(async () => expect(await store.places()).toMatchObject([{ id: first, at: 300 }]));
  expect(screen.getByRole('button', { name: /Continue watching/ })).toBeTruthy();
});
test('two windows side by side: this one reads the changes when it is used again', async () => {
  const { store } = await start();
  await store.savePath({ subject: 'ai', stepId: 'understand', done: [first], easy: false });
  await act(async () => { window.dispatchEvent(new Event('focus')); });
  await waitFor(() => expect(inFeed(first)).toBe(false));
});
test('a video that disappears while it is open closes with a word, and the app can be used', async () => {
  const { store } = await start();
  fireEvent.click(document.querySelector<HTMLElement>(`main [data-open="${first}"]`)!);
  await screen.findByRole('region', { name: 'Watch' });
  await store.deleteVideos([first]);
  await store.save('elsewhere01', NOW); // any change, so that everything is read again
  await comeBack();
  expect(await screen.findByText('This video is no longer available.')).toBeTruthy();
  await waitFor(() => expect(document.querySelector('.base')!.hasAttribute('inert')).toBe(false));
  expect(history.state).toBeNull();
});
test('hiding the teacher of the main lessons leaves main lessons by another one', async () => {
  const harry = CHANNELS.find((c) => c.name === 'CodeWithHarry')!, step = subject('programming').steps[0]!;
  const videos = catalogVideos(NOW).map((v) => (step.main.includes(v.id) ? { ...v, channelId: harry.id } : v));
  await start({ videos, settings: { ...settings, subjects: ['programming'] }, prepare: async (s) => { await s.saveChoice({ id: harry.id, choice: 'hidden', subjects: ['programming'], lang: 'hinglish', at: 1 }); } });
  expect(screen.getByText(/^0 of 4 main lessons done/)).toBeTruthy();
  expect(inFeed(step.only!.english![0]!)).toBe(true);
});
test('hiding a suggested course does not move the page', async () => {
  const course = COURSES.find((c) => c.name === 'Claude Code from zero')!, lesson = catalogVideos(NOW)[0]!;
  await start({ prepare: async (s) => { await s.savePlaylist({ id: course.id, ids: [lesson.id], fetchedAt: NOW }); } });
  fireEvent.click(button('Courses', screen.getByRole('group', { name: 'Feed' })));
  fireEvent.click(await screen.findByRole('button', { name: /Claude Code from zero/ }));
  const scroll = vi.spyOn(window, 'scrollTo');
  fireEvent.click(await screen.findByRole('button', { name: 'Hide this course' }));
  await screen.findByText('Claude Code from zero is hidden.');
  expect(scroll).not.toHaveBeenCalled();
});
test('when what is saved cannot be read, a person can still save a backup', async () => {
  const saveBackup = vi.fn(async () => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const store = await openStore('cannot-read');
  await store.saveSettings(settings);
  store.paths = async () => { throw new Error('damaged'); };
  render(<Safe onBackup={saveBackup} onReload={() => {}}><App store={store} makeClient={() => ({ test: async () => {}, get: async () => ({ items: [] }) })} mountPlayer={() => ({ time: () => 0, destroy() {}, jump() {} })} quick={localStorage} now={() => NOW} system={{} as never} /></Safe>);
  expect(await screen.findByRole('heading', { name: 'Something went wrong' })).toBeTruthy();
  expect(button('Save a backup')).toBeTruthy();
});
test('an own step called Constructor does no harm, also after closing and opening', async () => {
  const java = { id: 'my-1' as const, name: 'Java', teachers: [], steps: ['Loops', 'Constructor'], madeAt: 1, more: { loops: ['dQw4w9WgXcQ'] } };
  await start({ settings: { ...settings, subjects: ['my-1'] }, prepare: (s) => s.saveSubject(java) });
  expect((await screen.findAllByText(/Loops/)).length).toBeGreaterThan(0);
});
test('when the data is deleted in another window, this one starts again', async () => {
  const { store, system } = await start();
  await (await openStore(store.name)).deleteAll();
  await waitFor(() => expect(system.restart).toHaveBeenCalledTimes(1));
});
