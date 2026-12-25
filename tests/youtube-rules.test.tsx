import { fireEvent } from '@testing-library/preact';
import { expect, test } from 'vitest';
import { subject } from '../src/catalog/subjects';
import { toVideo } from '../src/youtube/details';
import { button, NOW, screen, start, waitFor, within } from './app-helpers';
import { catalogVideos } from './helpers';

// What YouTube asks of every app that uses its videos. The whole list is in docs/youtube-rules.md.
const lesson = subject('ai').steps[0]!.main[0]!;
const SOURCE = 'Videos and pictures from YouTube';
const menu = (name: string) => fireEvent.click(button(name, screen.getByRole('navigation', { name: 'Menu' })));
/** Is the source named before the first video? */
const isAbove = (inside: Element = document.querySelector('.base > div:not([hidden]), .page')!) => {
  const text = within(inside as HTMLElement).getByText(SOURCE), first = inside.querySelector('[data-open]')!;
  return Boolean(text.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING);
};

test('YouTube is named above every list of videos', async () => {
  await start({ prepare: async (s) => { await s.save(lesson, 1); } });
  const home = screen.getByRole('main');
  expect(isAbove(home)).toBe(true);
  fireEvent.click(button('Courses', screen.getByRole('group', { name: 'Feed' })));
  expect(within(home).getByText(SOURCE)).toBeTruthy();
  fireEvent.click(button('Explore', screen.getByRole('group', { name: 'Feed' })));
  await waitFor(() => expect(within(home).getByText(SOURCE)).toBeTruthy());
  menu('Saved');
  expect(isAbove(await screen.findByRole('region', { name: 'Saved videos' }))).toBe(true);
  menu('Search');
  const search = screen.getByRole('region', { name: 'Search' });
  expect(within(search).queryByText(SOURCE)).toBeNull(); // nothing from YouTube yet
  fireEvent.input(screen.getByLabelText('Search videos'), { target: { value: 'lesson 1' } });
  await waitFor(() => expect(isAbove(search)).toBe(true));
});
test('a search of all of YouTube says what Chuno leaves out', async () => {
  await start({ youtube: [{ id: 'foundonyt01', title: 'AI agents explained' }] });
  menu('Search');
  fireEvent.input(screen.getByLabelText('Search videos'), { target: { value: 'ai agents' } });
  fireEvent.click(await screen.findByRole('button', { name: 'Search all of YouTube' }));
  expect(await screen.findByText(/Chuno leaves out Shorts and videos only in Hindi\. YouTube has them too\./)).toBeTruthy();
});
test('the app knows which videos are made for kids, and gives them the other player', async () => {
  const details = (madeForKids?: boolean) => ({ id: lesson, snippet: { title: 'Lesson', channelId: 'UCx', channelTitle: 'X', publishedAt: '2026-01-01T00:00:00Z' }, contentDetails: { duration: 'PT10M' }, status: { privacyStatus: 'public', embeddable: true, ...(madeForKids === undefined ? {} : { madeForKids }) } });
  expect(toVideo(details(true), NOW)).toMatchObject({ kids: true });
  for (const x of [false, undefined]) expect(toVideo(details(x), NOW)).not.toHaveProperty('kids');
  const { player } = await start({ videos: catalogVideos(NOW).map((v) => (v.id === lesson ? { ...v, kids: true } : v)) });
  fireEvent.click(document.querySelector<HTMLElement>(`[data-open="${lesson}"]`)!);
  await waitFor(() => expect(player.last).toMatchObject({ id: lesson, kids: true }));
});
