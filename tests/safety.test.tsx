import { act, fireEvent, render } from '@testing-library/preact';
import { expect, test, vi } from 'vitest';
import { subject } from '../src/catalog/subjects';
import { Safe } from '../src/ui/safe';
import { button, NOW, screen, start, waitFor, within } from './app-helpers';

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
