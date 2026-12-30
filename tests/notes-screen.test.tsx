import { act, fireEvent } from '@testing-library/preact';
import { expect, test } from 'vitest';
import { subject } from '../src/catalog/subjects';
import type { Store } from '../src/store/db';
import { button, NOW, screen, start, waitFor, within } from './app-helpers';
import { catalogVideos, video } from './helpers';

const [first, second] = subject('ai').steps[0]!.main as [string, string];
const watch = () => screen.getByRole('region', { name: 'Watch' });
const open = async (id = first) => { fireEvent.click(document.querySelector<HTMLElement>(`[data-card="${id}"] [data-open]`)!); return screen.findByRole('region', { name: 'Watch' }); };
const field = (name = /^Note at/) => screen.getByLabelText(name) as HTMLTextAreaElement;
const write = (value: string, name?: RegExp) => fireEvent.input(field(name), { target: { value } });
const texts = () => [...watch().querySelectorAll('.notes li')].map((l) => l.textContent);
const note = (n: number, video: string, at: number, text: string) => ({ id: `note-${n}` as const, video, at, text, when: n });
const three = async (s: Store) => { await s.saveNoteOf(note(1, first, 65, 'Agents use tools')); await s.saveNoteOf(note(2, first, 10, 'Good start')); await s.saveNoteOf(note(3, second, 30, 'Ask for steps')); };
const openNotes = async () => { fireEvent.click(button('Saved')); fireEvent.click(button(/^Notes/)); return screen.findByRole('region', { name: 'Notes' }); };

test('a note gets the time of the tap, also when the video goes on', async () => {
  const { player, store } = await start();
  await open();
  act(() => player.last.onState('playing'));
  player.at = 125.7;
  fireEvent.click(button('Note', watch()));
  expect(document.activeElement).toBe(field());
  player.at = 190;
  write('  Loops repeat code  ');
  fireEvent.click(button('Save note', watch()));
  expect(texts()).toEqual(['2:05Loops repeat code']);
  await waitFor(async () => expect(await store.notesOf()).toEqual([{ id: `note-${NOW}`, video: first, at: 125, text: 'Loops repeat code', when: NOW }]));
});
test('while writing, only the player and the note are there', async () => {
  await start();
  await open();
  fireEvent.click(button('Note', watch()));
  expect(within(watch()).queryByRole('button', { name: 'Done' })).toBeNull();
  expect((button('Save note', watch()) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(button('Cancel', watch()));
  expect(button('Done', watch())).toBeTruthy();
  expect(watch().querySelector('.notes')).toBeNull();
});
test('a tap on a note goes to its time', async () => {
  const { player } = await start({ prepare: three });
  await open();
  expect(texts()).toEqual(['0:10Good start', '1:05Agents use tools']); // in the order of the video
  fireEvent.click(button(/Agents use tools/, watch().querySelector<HTMLElement>('.notes')!));
  expect(player.jumps).toEqual([65]);
});
test('a note can be changed and deleted, and Undo brings it back', async () => {
  const { store } = await start({ prepare: three });
  await open();
  fireEvent.click(button('Edit the note at 1:05'));
  expect(field().value).toBe('Agents use tools');
  write('Agents plan first');
  fireEvent.click(button('Save note', watch()));
  await waitFor(async () => expect((await store.notesOf())[0]).toEqual({ ...note(1, first, 65, 'Agents plan first'), when: NOW }));
  fireEvent.click(button('Edit the note at 1:05'));
  fireEvent.click(button('Delete', watch()));
  expect(texts()).toEqual(['0:10Good start']);
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
  expect(texts()).toEqual(['0:10Good start', '1:05Agents plan first']);
  await waitFor(async () => expect(await store.notesOf()).toHaveLength(3));
});
test('going back while writing keeps the words', async () => {
  const { store } = await start();
  await open();
  fireEvent.click(button('Note', watch()));
  write('Half a thought');
  history.back();
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Watch' })).toBeNull());
  await waitFor(async () => expect((await store.notesOf()).map((n) => n.text)).toEqual(['Half a thought']));
});
test('a video that ends while a person writes waits for the note', async () => {
  const { store, player } = await start();
  await open();
  act(() => player.last.onState('playing'));
  fireEvent.click(button('Note', watch()));
  write('The last idea');
  act(() => player.last.onState('ended'));
  expect(field().value).toBe('The last idea');
  fireEvent.click(button('Save note', watch()));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Watch' })).toBeNull());
  await waitFor(async () => { expect((await store.notesOf()).map((n) => n.text)).toEqual(['The last idea']); expect((await store.paths())[0]!.done).toEqual([first]); });
});
test('played again while writing, the video stays open after the note', async () => {
  const { player } = await start();
  await open();
  act(() => player.last.onState('playing'));
  fireEvent.click(button('Note', watch()));
  act(() => player.last.onState('ended'));
  act(() => player.last.onState('playing'));
  write('Again');
  fireEvent.click(button('Save note', watch()));
  expect(texts()).toHaveLength(1);
  expect(button('Done', watch())).toBeTruthy();
});
test('Notes lists them under their videos, the newest video first', async () => {
  await start({ prepare: three });
  fireEvent.click(button('Saved'));
  expect(button(/^Notes/).textContent).toBe('Notes3 notes');
  const page = await openNotes();
  expect([...page.querySelectorAll('.noted')].map((g) => [g.querySelector<HTMLElement>('[data-open]')!.dataset.open, [...g.querySelectorAll('li')].map((l) => l.textContent)]))
    .toEqual([[second, ['0:30Ask for steps']], [first, ['0:10Good start', '1:05Agents use tools']]]);
});
test('a tap there opens the video at that time, and Back returns', async () => {
  const { player } = await start({ prepare: async (s) => { await three(s); await s.savePlace({ id: first, at: 300, when: 1 }); } });
  const page = await openNotes();
  fireEvent.click(button(/Agents use tools/, page));
  await screen.findByRole('region', { name: 'Watch' });
  expect(player.last).toMatchObject({ id: first, start: 65 });
  fireEvent.click(button('Back to Notes', watch()));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Watch' })).toBeNull());
  fireEvent.click(button(/Lesson/, page.querySelectorAll<HTMLElement>('.noted')[1]!));
  await screen.findByRole('region', { name: 'Watch' });
  expect(player.last.start).toBe(300); // the video itself continues where it stopped
});
test('the search looks at the words and the title', async () => {
  await start({ videos: catalogVideos(NOW).map((v) => (v.id === second ? video({ ...v, title: 'Prompting' }) : v)), prepare: three });
  const page = await openNotes(), find = (value: string) => fireEvent.input(within(page).getByLabelText('Search in Notes'), { target: { value } });
  const shown = () => [...page.querySelectorAll('.noted li')].map((l) => l.textContent);
  find('TOOLS');
  expect(shown()).toEqual(['1:05Agents use tools']);
  find('prompting');
  expect(shown()).toEqual(['0:30Ask for steps']);
  find('cooking');
  expect(within(page).getByText('No note has these words.')).toBeTruthy();
});
test('notes stay when YouTube loses the video, and can be deleted there', async () => {
  const { store } = await start({ prepare: (s) => s.saveNoteOf(note(1, 'lostvideo01', 65, 'Still useful')) });
  const page = await openNotes();
  expect(within(page).getByText('Video not available')).toBeTruthy();
  expect(within(page).getByText('Still useful')).toBeTruthy();
  fireEvent.click(button('Edit', page));
  fireEvent.click(button('Delete “Still useful”', page));
  await waitFor(async () => expect(await store.notesOf()).toEqual([]));
  expect(within(page).getByText(/No notes yet/)).toBeTruthy();
});
