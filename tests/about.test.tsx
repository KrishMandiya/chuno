import { fireEvent } from '@testing-library/preact';
import { expect, test } from 'vitest';
import { subject } from '../src/catalog/subjects';
import { button, NOW, screen, start, waitFor, within } from './app-helpers';
import { catalogVideos } from './helpers';

const first = subject('ai').steps[0]!.main[0]!;
const videos = catalogVideos(NOW).map((v) => ({ ...v, chapters: [], ...(v.id === first ? { published: '2026-12-03' } : {}) }));
const open = async () => { fireEvent.click(document.querySelector<HTMLElement>(`[data-card="${first}"] [data-open]`)!); return screen.findByRole('region', { name: 'Watch' }); };
const TEXT = 'Learn loops.\nCode: https://github.com/a/loops\nInstagram: https://instagram.com/someone\n<b>Bye</b>';

test('shows the files a creator shares, and where they lead', async () => {
  await start({ videos, description: TEXT });
  const watch = await open();
  const list = await within(watch).findByRole('list', { name: 'Files and links' });
  const links = within(list).getAllByRole('link') as HTMLAnchorElement[];
  expect(links.map((a) => [a.textContent, a.href, a.target, a.rel])).toEqual([['Codegithub.com', 'https://github.com/a/loops', '_blank', 'noopener noreferrer']]);
});
test('the full description opens with a tap, unchanged, and its links work', async () => {
  await start({ videos, description: TEXT });
  const watch = await open();
  const more = await within(watch).findByRole('button', { name: 'Show the full description' });
  expect(within(watch).queryByText(/Learn loops/)).toBeNull();
  fireEvent.click(more);
  expect(watch.querySelector('.description')!.textContent).toBe(TEXT);
  expect([...watch.querySelectorAll<HTMLAnchorElement>('.description a')].map((a) => a.href)).toEqual(['https://github.com/a/loops', 'https://instagram.com/someone']);
  expect(watch.querySelector('.description b')).toBeNull(); // only text
  fireEvent.click(button('Hide the description', watch));
  expect(watch.querySelector('.description')).toBeNull();
});
test('says so when there are no files, and when there is no description', async () => {
  await start({ videos, description: 'Hello' });
  expect(await within(await open()).findByText('No files found for this video.')).toBeTruthy();
  fireEvent.click(button('Back to feed'));
});
test('an empty description has nothing to open', async () => {
  await start({ videos, description: ' ' });
  const watch = await open();
  expect(await within(watch).findByText('The creator wrote no description.')).toBeTruthy();
  expect(within(watch).queryByRole('button', { name: /description/ })).toBeNull();
});
test('many files start short', async () => {
  await start({ videos, description: Array.from({ length: 9 }, (_, i) => `File ${i}: https://drive.google.com/${i}`).join('\n') });
  const list = await within(await open()).findByRole('list', { name: 'Files and links' });
  expect(within(list).getAllByRole('link')).toHaveLength(5);
  fireEvent.click(button('Show all 9 files'));
  expect(within(list).getAllByRole('link')).toHaveLength(9);
});
test('the description is asked for once, together with the topics', async () => {
  const { asked } = await start({ videos: videos.map(({ chapters: _, ...v }) => v), description: '0:00 One\n1:00 Two\n2:00 Three\nCode https://github.com/a/b' });
  const watch = await open();
  expect(await within(watch).findByRole('list', { name: 'Files and links' })).toBeTruthy();
  expect(await within(watch).findByRole('list', { name: 'Topics in this video' })).toBeTruthy();
  fireEvent.click(button('Back to feed'));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Watch' })).toBeNull());
  await within(await open()).findByRole('list', { name: 'Files and links' });
  expect(asked).toEqual([first]);
});
test('without an answer the video still works, and it can be tried again', async () => {
  const { asked } = await start({ videos, description: 'server' });
  const watch = await open();
  expect(await within(watch).findByText('The description could not be loaded.')).toBeTruthy();
  fireEvent.click(button('Try again', watch));
  await waitFor(() => expect(asked).toEqual([first, first]));
  expect(button('Done', watch)).toBeTruthy();
});
test('the day of upload is in the lists and on the watch screen', async () => {
  await start({ videos, description: '' });
  expect(within(document.querySelector<HTMLElement>(`[data-card="${first}"]`)!).getByText('3 Dec 2026')).toBeTruthy();
  expect(within(await open()).getByText(/Uploaded 3 Dec 2026/)).toBeTruthy();
});
