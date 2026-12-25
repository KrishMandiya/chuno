import { fireEvent } from '@testing-library/preact';
import { expect, test } from 'vitest';
import type { OwnSubject, Video } from '../src/types';
import { button, NOW, screen, settings, start, waitFor } from './app-helpers';
import { catalogVideos, video } from './helpers';

const philosophy: OwnSubject = { id: 'my-1', name: 'Philosophy', teachers: [{ id: 'UCthink', lang: 'english' }], steps: ['Different philosopher from india', 'Western Philosophers'], madeAt: 1 };
const step = 'different philosopher from india';
const lesson = (title: string, o: Partial<Video> = {}) => video({ title, subject: 'my-1', channelId: 'UCthink', fetchedAt: NOW, ...o });
const answers = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `answer${String(i).padStart(5, '0')}`, title: `Schools of Indian philosophy ${i}` }));
const nav = () => screen.getByRole('navigation', { name: 'Subjects' });
const cards = () => [...document.querySelectorAll('main [data-card]')].map((c) => c.getAttribute('data-card')!);
/** Opens the app with this subject, as somebody who follows it already. */
const open = async (o: Parameters<typeof start>[0] = {}) => {
  const r = await start({ settings: { ...settings, subjects: ['ai', 'my-1'] }, ...o, videos: [...catalogVideos(NOW), ...(o.videos ?? [])], prepare: async (s) => { await s.saveSubject(philosophy); await s.saveChannelState({ id: 'UCthink', pages: 4, next: null, updatedAt: NOW }); await o.prepare?.(s); } });
  return r;
};
const toSubjectTab = () => fireEvent.click(button('Philosophy', nav()));

test('a step without videos fills itself with 1 search', async () => {
  const { searches, store } = await open({ youtube: answers(12) });
  toSubjectTab();
  await waitFor(() => expect(cards()).toHaveLength(12));
  expect(searches.map((s) => s.q)).toEqual(['Different philosopher from india']);
  expect((await store.subjects())[0]!.more![step]).toHaveLength(12);
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull(); // the person did nothing to undo
  expect(screen.getByText(/^0 of 5 videos finished/)).toBeTruthy();
});
test('while it searches, the screen says so', async () => {
  let go = () => {};
  const wait = new Promise<void>((r) => { go = r; });
  await open({ youtube: answers(12), slowSearch: wait });
  toSubjectTab();
  expect(await screen.findByRole('heading', { name: 'Looking for videos' })).toBeTruthy();
  expect((button('Searching') as HTMLButtonElement).disabled).toBe(true);
  go();
  await waitFor(() => expect(cards()).toHaveLength(12));
  expect(screen.queryByRole('heading', { name: 'Looking for videos' })).toBeNull();
});
test('a step with enough videos uses no search', async () => {
  const { searches } = await open({ videos: Array.from({ length: 5 }, (_, i) => lesson(`Indian philosophy ${i}`)), youtube: answers(12) });
  toSubjectTab();
  await new Promise((r) => setTimeout(r, 60));
  expect(searches).toEqual([]);
  expect(cards()).toHaveLength(5);
});
test('ready-made steps and steps with chosen lessons are never searched', async () => {
  const chosen = lesson('Indian philosophy, the lesson I chose');
  const { searches } = await open({ videos: [chosen], youtube: answers(12), prepare: async (s) => { await s.saveSubject({ ...philosophy, mains: { [step]: [chosen.id] } }); } });
  toSubjectTab();
  await waitFor(() => expect(cards()).toContain(chosen.id));
  await new Promise((r) => setTimeout(r, 60));
  expect(searches).toEqual([]);
});
test('when YouTube has nothing, the screen says what to do, and there is no second search', async () => {
  const { searches } = await open({ youtube: [] });
  toSubjectTab();
  expect(await screen.findByRole('heading', { name: 'No videos found' })).toBeTruthy();
  const n = searches.length;
  expect(n).toBeLessThanOrEqual(2);
  expect(screen.queryByText(/That is everything/)).toBeNull();
  fireEvent.click(button('All', nav()));
  toSubjectTab();
  await new Promise((r) => setTimeout(r, 60));
  expect(searches).toHaveLength(n);
  fireEvent.click(button('Edit steps'));
  expect(await screen.findByRole('heading', { name: 'Edit Philosophy' })).toBeTruthy();
});
test('offline and without searches left, the reason is on the screen', async () => {
  await open({ youtube: 'limit' });
  toSubjectTab();
  expect(await screen.findByText(/Today's searches are used up\. The app looks again tomorrow/)).toBeTruthy();
});
test('offline: it waits for the internet', async () => {
  const { searches } = await open({ online: false });
  toSubjectTab();
  expect(await screen.findByText(/Connect to the internet, and the app looks for videos/)).toBeTruthy();
  expect(searches).toEqual([]);
});
test('Find more brings the next videos, and only says there are none when it is true', async () => {
  const { searches } = await open({ youtube: answers(12) });
  toSubjectTab();
  await waitFor(() => expect(cards()).toHaveLength(12));
  fireEvent.click(await screen.findByRole('button', { name: 'Find more videos for this step' })); // the same answers to every search
  expect(await screen.findByText('YouTube has no other videos for Different philosopher from india today.')).toBeTruthy();
  expect(new Set(searches.map((s) => s.q)).size).toBe(searches.length); // never the same words twice in a day
});
test('a video of a teacher that YouTube finds for the step comes into it, though its title did not fit', async () => {
  const talk = lesson('The man who walked to the mountains', { id: 'answer00000' });
  const { store } = await open({ videos: [talk], youtube: [{ id: talk.id, title: 'Schools of Indian philosophy' }] });
  toSubjectTab();
  await waitFor(() => expect(cards()).toEqual([talk.id]));
  expect((await store.found()).map((f) => f.id)).not.toContain(talk.id); // still a video of the teacher
});
test('a new name for the step searches again', async () => {
  const { searches } = await open({ youtube: answers(12) });
  toSubjectTab();
  await waitFor(() => expect(cards()).toHaveLength(12));
  fireEvent.click(button('See all steps'));
  fireEvent.click(button('Edit steps'));
  fireEvent.click(await screen.findByRole('button', { name: /^Different philosopher from india/ }));
  const field = await screen.findByLabelText('Name of the step');
  fireEvent.input(field, { target: { value: 'Indian schools' } });
  fireEvent.blur(field);
  fireEvent.click(button(/Back to Philosophy/));
  fireEvent.click(await screen.findByRole('button', { name: 'Back to feed' }));
  await waitFor(() => expect(searches.at(-1)!.q).toBe('Indian schools Philosophy'));
});
test('a tap while the app searches on its own never pays for the same search twice', async () => {
  let go = () => {};
  const { searches } = await open({ youtube: answers(12), slowSearch: new Promise<void>((r) => { go = r; }) });
  toSubjectTab();
  fireEvent.click(button(/^(Find more videos for this step|Searching)$/));
  await waitFor(() => expect(searches.length).toBeGreaterThan(0));
  await new Promise((r) => setTimeout(r, 60));
  go();
  await waitFor(() => expect(cards()).toHaveLength(12));
  expect(searches.map((s) => s.q)).toEqual(['Different philosopher from india']);
});
