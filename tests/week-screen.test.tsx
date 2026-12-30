import { fireEvent } from '@testing-library/preact';
import { expect, test } from 'vitest';
import { subject } from '../src/catalog/subjects';
import type { Store } from '../src/store/db';
import { button, NOW, screen, start, waitFor, within } from './app-helpers';

const DAY = 86_400_000; // NOW is Thursday, 24 December 2026
const [first, second] = subject('ai').steps[0]!.main as [string, string], film = subject('content').steps[0]!.main[0]!;
const some = async (s: Store) => {
  await s.saveWatched({ id: first, when: NOW, doneAt: NOW });
  await s.saveWatched({ id: film, when: NOW - DAY, doneAt: NOW - DAY });
  await s.saveWatched({ id: second, when: NOW - 6 * DAY, doneAt: NOW - 6 * DAY });
  await s.savePractice({ id: 'ai|understand', doneAt: NOW, when: NOW });
  await s.savePractice({ id: 'my-9|gone', doneAt: NOW, when: NOW }); // of a subject that was deleted
  await s.saveNoteOf({ id: 'note-1', video: first, at: 1, text: 'x', when: NOW });
};
const open = async () => { fireEvent.click(button('Saved')); fireEvent.click(button(/^Your week/)); return screen.findByRole('region', { name: 'Your week' }); };

test('the week by subject, with practice and notes', async () => {
  await start({ prepare: some });
  fireEvent.click(button('Saved'));
  expect(button(/^Your week/).textContent).toBe('Your week2 finished');
  const page = await open();
  expect(within(page).getByText('21 to 27 December')).toBeTruthy();
  expect(within(page).getByText('2 videos, 20 min')).toBeTruthy();
  expect(within(page).getByText('1 practice task done, 1 note written')).toBeTruthy();
  expect(within(page).getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['AI', 'Content', 'Practised']);
  expect([...page.querySelectorAll<HTMLElement>('[data-open]')].map((r) => r.dataset.open)).toEqual([first, film]);
  expect(within(page).getByRole('img', { name: 'Wednesday 1, Thursday 1' })).toBeTruthy();
});
test('earlier weeks, as far as there is something', async () => {
  await start({ prepare: some });
  const page = await open();
  expect((button('The week after', page) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(button('The week before', page));
  expect(within(page).getByText('14 to 20 December')).toBeTruthy();
  expect([...page.querySelectorAll<HTMLElement>('[data-open]')].map((r) => r.dataset.open)).toEqual([second]);
  expect((button('The week before', page) as HTMLButtonElement).disabled).toBe(true);
});
test('a video opens on top, and Back returns', async () => {
  await start({ prepare: some });
  const page = await open();
  fireEvent.click(page.querySelector<HTMLElement>(`[data-open="${film}"]`)!);
  fireEvent.click(button('Back to your week', await screen.findByRole('region', { name: 'Watch' })));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Watch' })).toBeNull());
  expect(page.isConnected).toBe(true);
});
test('a quiet week is only quiet', async () => {
  await start();
  const page = await open();
  expect(within(page).getByText('Nothing finished in this week yet.')).toBeTruthy();
});
