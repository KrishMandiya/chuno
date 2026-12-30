import { act, fireEvent } from '@testing-library/preact';
import { expect, test } from 'vitest';
import { COURSES } from '../src/catalog/playlists';
import type { Store } from '../src/store/db';
import { button, NOW, screen, start, waitFor, within } from './app-helpers';
import { catalogVideos, video } from './helpers';

const [a, b, c] = ['one', 'two', 'three'].map((t, i) => video({ id: `pylesson00${i + 1}`, title: `Python ${t}`, found: true, fetchedAt: NOW })) as [ReturnType<typeof video>, ReturnType<typeof video>, ReturnType<typeof video>];
const python = async (s: Store) => { await s.saveCourse({ id: 'own-1', name: 'Python', ids: [a.id, b.id, c.id], madeAt: 1 }); };
const begin = (o: Parameters<typeof start>[0] = {}) => start({ videos: [...catalogVideos(NOW), a, b, c], ...o });
const courses = () => fireEvent.click(button('Courses', screen.getByRole('group', { name: 'Feed' })));
const course = () => screen.findByRole('region', { name: 'Course' });
const openPython = async () => { courses(); fireEvent.click(button(/^Python|Python.*lessons done/, screen.getByRole('region', { name: 'My courses' }))); return course(); };
const adding = () => screen.findByRole('region', { name: 'Add lessons' });
const type = (el: HTMLElement, value: string) => fireEvent.input(el, { target: { value } });
const watch = () => screen.findByRole('region', { name: 'Watch' });
const openFirst = async () => { fireEvent.click(document.querySelector<HTMLElement>('main [data-card] [data-open], main [data-card][data-open]')!); return watch(); };
const saved = async (s: Store) => (await s.courses()).map((x) => [x.name, x.ids]);

test('a new course is made with a name, and opens empty', async () => {
  const { store } = await begin();
  courses();
  fireEvent.click(button('New course'));
  const sheet = await screen.findByRole('dialog');
  expect(button('Create course', sheet)).toHaveProperty('disabled', true);
  type(within(sheet).getByLabelText('Name of the course'), '  Python ');
  fireEvent.click(button('Create course', sheet));
  const page = await course();
  expect(within(page).getByRole('heading', { name: 'Python' })).toBeTruthy();
  expect(within(page).getByText(/No lessons yet/)).toBeTruthy();
  expect(await saved(store)).toEqual([['Python', []]]);
  fireEvent.click(button('Back to courses', page));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Course' })).toBeNull());
  expect(button(/Python.*No lessons yet/)).toBeTruthy();
});
test('an own course is followed like any other, whatever subject is shown', async () => {
  const { player } = await begin({ prepare: python });
  courses();
  fireEvent.click(button('Content', screen.getByRole('navigation', { name: 'Subjects' })));
  const page = await openPython();
  fireEvent.click(button('Start lesson 1', page));
  const w = await watch();
  expect(player.last.id).toBe(a.id);
  expect(within(w).getByText('Lesson 1 of 3 in Python')).toBeTruthy();
  fireEvent.click(button('Done', w));
  await waitFor(async () => expect(within(await course()).getByText('1 of 3 lessons done')).toBeTruthy());
  expect(button('Continue with lesson 2')).toBeTruthy();
});
test('any video can be added to a course, and taken out again', async () => {
  const { store } = await begin({ prepare: python });
  const w = await openFirst(), id = document.querySelector<HTMLElement>('main [data-card]')!.dataset.card!;
  expect(within(w).queryByRole('group', { name: 'Your courses' })).toBeNull();
  fireEvent.click(button('Add to course', w));
  const box = within(within(w).getByRole('group', { name: 'Your courses' })).getByRole('checkbox', { name: /Python/ });
  expect(box).toHaveProperty('checked', false);
  fireEvent.click(box);
  await waitFor(async () => expect(await saved(store)).toEqual([['Python', [a.id, b.id, c.id, id]]]));
  expect(button('In a course', w).getAttribute('aria-expanded')).toBe('true');
  fireEvent.click(within(w).getByRole('checkbox', { name: /Python/ }));
  await waitFor(async () => expect(await saved(store)).toEqual([['Python', [a.id, b.id, c.id]]]));
  expect(button('Add to course', w)).toBeTruthy();
});
test('a course can be made right under the video', async () => {
  const { store } = await begin();
  const w = await openFirst(), id = document.querySelector<HTMLElement>('main [data-card]')!.dataset.card!;
  fireEvent.click(button('Add to course', w));
  type(within(w).getByLabelText('Name of the new course'), 'Editing');
  fireEvent.click(button('Create and add', w));
  await waitFor(async () => expect(await saved(store)).toEqual([['Editing', [id]]]));
  expect(within(w).getByRole('checkbox', { name: /Editing/ })).toHaveProperty('checked', true);
});
test('the buttons under a video: Done alone, the others together', async () => {
  await begin();
  const w = await openFirst(), others = within(w).getByRole('group', { name: 'More for this video' });
  expect(within(others).getAllByRole('button').map((x) => x.textContent)).toEqual(['Save', 'Note', 'Add to course', 'Too hard', 'Not useful']);
  expect(within(others).queryByRole('button', { name: 'Done' })).toBeNull();
});

test('words find lessons in our channels, then in all of YouTube together with the name of the course', async () => {
  const own = video({ title: 'Loops for beginners', fetchedAt: NOW });
  const { store, searches } = await begin({ videos: [...catalogVideos(NOW), a, own], prepare: async (s) => { await s.saveCourse({ id: 'own-1', name: 'Python', ids: [a.id], madeAt: 1 }); }, youtube: [{ id: 'fromsearch1', title: 'Python loops in Hindi' }] });
  fireEvent.click(button('Add lessons', await openPython()));
  const page = await adding();
  type(within(page).getByLabelText('Search, or paste a YouTube link'), 'loops');
  fireEvent.click(await within(page).findByRole('button', { name: /Loops for beginners/ }));
  expect(button(/Loops for beginners/, page).getAttribute('aria-pressed')).toBe('true');
  expect(searches).toEqual([]);
  expect(within(page).getByText(/“Python loops”/)).toBeTruthy();
  fireEvent.click(button('Search YouTube', page));
  fireEvent.click(await within(page).findByRole('button', { name: /Python loops in Hindi/ }));
  expect(searches.map((s) => s.q)).toEqual(['Python loops']);
  await waitFor(async () => expect(await saved(store)).toEqual([['Python', [a.id, own.id, 'fromsearch1']]]));
  await waitFor(async () => expect((await store.found()).map((f) => f.id)).toEqual(['fromsearch1'])); // it can be refreshed later
  fireEvent.click(button('Back to the course', page));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Add lessons' })).toBeNull());
  expect(within(await course()).getAllByRole('listitem')).toHaveLength(3);
});
test('videos that also fit the name of the course come first', async () => {
  const agents = video({ title: 'Loops in AI agents', published: '2026-12-01', fetchedAt: NOW }), wanted = video({ title: 'While loops in Python', published: '2023-01-01', fetchedAt: NOW });
  await begin({ videos: [...catalogVideos(NOW), a, agents, wanted], prepare: async (s) => { await s.saveCourse({ id: 'own-1', name: 'Learn Python', ids: [a.id], madeAt: 1 }); } });
  fireEvent.click(button('Add lessons', await openPython()));
  const page = await adding();
  type(within(page).getByLabelText('Search, or paste a YouTube link'), 'loops');
  await waitFor(() => expect([...page.querySelectorAll('.pick .title')].map((x) => x.textContent)).toEqual(['While loops in Python', 'Loops in AI agents']));
});
test('a pasted playlist shows its lessons, and all are added once, in order', async () => {
  const youtube = [{ id: a.id, title: 'Python one' }, { id: 'listlesson2', title: 'Lists' }, { id: 'listlesson3', title: 'Functions' }];
  const { store, searches } = await begin({ prepare: async (s) => { await s.saveCourse({ id: 'own-1', name: 'Python', ids: [a.id], madeAt: 1 }); }, youtube });
  fireEvent.click(button('Add lessons', await openPython()));
  const page = await adding();
  type(within(page).getByLabelText('Search, or paste a YouTube link'), 'https://youtube.com/playlist?list=PLu0W_9lII9agwh1XjRt242xIpHhPT2llg');
  expect(await within(page).findByText('3 lessons')).toBeTruthy();
  fireEvent.click(button('Add the other 2 lessons', page));
  await waitFor(async () => expect(await saved(store)).toEqual([['Python', [a.id, 'listlesson2', 'listlesson3']]]));
  expect(within(page).getByText('All of them are in your course.')).toBeTruthy();
  expect(searches).toEqual([]);
});
test('a link that cannot be used, and a private playlist, are explained', async () => {
  await begin({ prepare: python, youtube: 'other' });
  fireEvent.click(button('Add lessons', await openPython()));
  const page = await adding(), field = within(page).getByLabelText('Search, or paste a YouTube link');
  type(field, 'https://www.youtube.com/@CodeWithHarry');
  expect(within(page).getByText(/not a link to a video or a playlist/)).toBeTruthy();
  type(field, 'https://youtube.com/playlist?list=PLu0W_9lII9agwh1XjRt242xIpHhPT2llg');
  expect(await within(page).findByText(/private or was deleted/)).toBeTruthy();
});

test('Edit moves, removes with Undo, and renames', async () => {
  const { store } = await begin({ prepare: python });
  const page = await openPython();
  fireEvent.click(button('Edit', page));
  expect(within(page).queryByRole('button', { name: /^Move up/ })).toBeNull(); // the arrows wait for a tap on the handle
  fireEvent.click(button('Move: Python three', page));
  fireEvent.click(button('Move up: Python three', page));
  await waitFor(async () => expect(await saved(store)).toEqual([['Python', [a.id, c.id, b.id]]]));
  fireEvent.click(button('Move: Python one', page));
  expect(within(page).getAllByRole('button', { name: /^Move up/ })).toHaveLength(1);
  expect(button('Move up: Python one', page)).toHaveProperty('disabled', true);
  fireEvent.click(button('Remove: Python three', page));
  await waitFor(async () => expect(await saved(store)).toEqual([['Python', [a.id, b.id]]]));
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
  await waitFor(async () => expect(await saved(store)).toEqual([['Python', [a.id, c.id, b.id]]]));
  fireEvent.click(button('Turn the order around', page));
  await waitFor(async () => expect(await saved(store)).toEqual([['Python', [b.id, c.id, a.id]]]));
  const name = within(page).getByLabelText('Name of the course');
  type(name, 'Learn Python');
  fireEvent.click(button('Finish editing', page));
  await waitFor(async () => expect((await saved(store))[0]![0]).toBe('Learn Python'));
  expect(within(page).getByRole('heading', { name: 'Learn Python' })).toBeTruthy();
});
test('the arrow keys move a lesson too', async () => {
  const { store } = await begin({ prepare: python });
  const page = await openPython();
  fireEvent.click(button('Edit', page));
  fireEvent.keyDown(button('Move: Python one', page), { key: 'ArrowDown' });
  await waitFor(async () => expect(await saved(store)).toEqual([['Python', [b.id, a.id, c.id]]]));
  fireEvent.keyDown(button('Move: Python one', page), { key: 'ArrowUp' });
  await waitFor(async () => expect(await saved(store)).toEqual([['Python', [a.id, b.id, c.id]]]));
});
test('an empty name keeps the old one', async () => {
  const { store } = await begin({ prepare: python });
  const page = await openPython();
  fireEvent.click(button('Edit', page));
  type(within(page).getByLabelText('Name of the course'), '  ');
  fireEvent.click(button('Finish editing', page));
  expect(within(page).getByRole('heading', { name: 'Python' })).toBeTruthy();
  expect((await saved(store))[0]![0]).toBe('Python');
});
test('a lesson that is not available can still be removed', async () => {
  const { store } = await begin({ prepare: async (s) => { await s.saveCourse({ id: 'own-1', name: 'Python', ids: ['nothere0001', a.id], madeAt: 1 }); } });
  const page = await openPython();
  expect(within(page).getByText(/1 video is not available now/)).toBeTruthy();
  expect(button('Start lesson 1', page)).toBeTruthy();
  fireEvent.click(button('Edit', page));
  fireEvent.click(button('Remove: Video not available', page));
  await waitFor(async () => expect(await saved(store)).toEqual([['Python', [a.id]]]));
});
test('deleting asks first, and keeps the progress', async () => {
  const { store } = await begin({ prepare: async (s) => { await python(s); await s.savePath({ subject: 'ai', stepId: 'understand', done: [a.id], easy: false }); } });
  const page = await openPython();
  fireEvent.click(button('Edit', page));
  fireEvent.click(button('Delete this course', page));
  const sheet = await screen.findByRole('dialog');
  fireEvent.click(button('Keep it', sheet));
  expect(await saved(store)).toHaveLength(1);
  fireEvent.click(button('Delete this course', page));
  fireEvent.click(button('Delete', await screen.findByRole('dialog')));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Course' })).toBeNull());
  await waitFor(async () => expect(await saved(store)).toEqual([]));
  expect((await store.paths())[0]!.done).toEqual([a.id]);
});
test('Not useful inside an own course takes the lesson out, with Undo', async () => {
  const { store } = await begin({ prepare: python });
  fireEvent.click(button(/Python two/, await openPython()));
  fireEvent.click(button('Not useful', await watch()));
  await waitFor(async () => expect(await saved(store)).toEqual([['Python', [a.id, c.id]]]));
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
  await waitFor(async () => expect(await saved(store)).toEqual([['Python', [a.id, b.id, c.id]]]));
  expect(await store.removed()).toEqual(new Set());
});
test('Not useful in the feed does not touch an own course', async () => {
  const id = catalogVideos(NOW)[0]!.id;
  const { store } = await begin({ prepare: async (s) => { await s.saveCourse({ id: 'own-1', name: 'Mine', ids: [id], madeAt: 1 }); await s.remove(id); } });
  courses();
  fireEvent.click(button(/Mine.*0 of 1 lessons done/));
  expect(within(await course()).getAllByRole('listitem')).toHaveLength(1);
  expect(await saved(store)).toEqual([['Mine', [id]]]);
});
test('a suggested course can be hidden, brought back at once, or later', async () => {
  const claude = COURSES.find((x) => x.name === 'Claude Code from zero')!;
  const { store } = await begin({ prepare: async (s) => { await s.savePlaylist({ id: claude.id, ids: [a.id, b.id], fetchedAt: NOW }); } });
  const hide = async () => { fireEvent.click(button(/Claude Code from zero/)); fireEvent.click(button('Hide this course', await course())); await waitFor(() => expect(screen.queryByRole('button', { name: /Claude Code from zero/ })).toBeNull()); };
  courses();
  await hide();
  await waitFor(async () => expect((await store.settings())!.hidden).toEqual([claude.id]));
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
  expect(await screen.findByRole('button', { name: /Claude Code from zero/ })).toBeTruthy();
  await hide();
  fireEvent.click(await screen.findByRole('button', { name: 'Show 1 hidden course' }));
  expect(await screen.findByRole('button', { name: /Claude Code from zero/ })).toBeTruthy();
});
test("the phone's Back goes from Add lessons to the course, then to Home", async () => {
  await begin({ prepare: python });
  fireEvent.click(button('Add lessons', await openPython()));
  await adding();
  act(() => history.back());
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Add lessons' })).toBeNull());
  await course();
  act(() => history.back());
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Course' })).toBeNull());
});
