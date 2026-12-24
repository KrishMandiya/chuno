import { act, fireEvent } from '@testing-library/preact';
import { expect, test } from 'vitest';
import { COURSES } from '../src/catalog/playlists';
import { courseIn } from '../src/courses/build';
import type { Store } from '../src/store/db';
import type { SubjectId } from '../src/types';
import { button, NOW, screen, settings, start, waitFor, within } from './app-helpers';
import { catalogVideos, video } from './helpers';

const claude = COURSES.find((c) => c.name === 'Claude Code from zero')!, premiere = COURSES.find((c) => c.name === 'Premiere Pro in 12 classes')!;
const lessons = (key: string, n: number, subject: 'ai' | 'content') => Array.from({ length: n }, (_, i) => video({ id: `${key}${String(i + 1).padStart(11 - key.length, '0')}`, title: `${key} lesson ${i + 1}`, subject, lang: 'hinglish', found: true, fetchedAt: NOW }));
const cc = lessons('claude', 4, 'ai'), pp = lessons('premiere', 3, 'content');
const long = video({ id: 'fullcourse1', title: 'n8n full course for beginners', seconds: 7200, fetchedAt: NOW });
const prepare = async (s: Store) => { await s.savePlaylist({ id: claude.id, ids: cc.map((v) => v.id), fetchedAt: NOW }); await s.savePlaylist({ id: premiere.id, ids: pp.map((v) => v.id), fetchedAt: NOW }); };
const begin = (o: Parameters<typeof start>[0] = {}) => start({ videos: [...catalogVideos(NOW), ...cc, ...pp, long], prepare, ...o });
const courses = () => fireEvent.click(button('Courses', screen.getByRole('group', { name: 'Feed' })));
const openCourse = async (name = /Claude Code from zero/) => { courses(); fireEvent.click(button(name)); return screen.findByRole('region', { name: 'Course' }); };
const watch = () => screen.findByRole('region', { name: 'Watch' });

test('courses that are loaded are listed, and full courses in one video', async () => {
  await begin();
  courses();
  expect(button(/Claude Code from zero.*CampusX.*0 of 4 lessons done/)).toBeTruthy();
  expect(button(/Premiere Pro in 12 classes.*0 of 3 lessons done/)).toBeTruthy();
  expect(screen.queryByText('Python for beginners')).toBeNull(); // has no lessons on this phone
  expect(screen.getByRole('heading', { name: 'In one long video' })).toBeTruthy();
  expect(button(/n8n full course for beginners/)).toBeTruthy();
});
test('the subject names filter courses too', async () => {
  await begin();
  courses();
  fireEvent.click(button('Content', screen.getByRole('navigation', { name: 'Subjects' })));
  expect(screen.queryByRole('button', { name: /Claude Code from zero/ })).toBeNull();
  expect(button(/Premiere Pro in 12 classes/)).toBeTruthy();
});
test('Continue opens the first lesson that is not done, and Done moves the course forward', async () => {
  const { player } = await begin();
  const page = await openCourse();
  expect(within(page).getAllByRole('listitem')).toHaveLength(4);
  fireEvent.click(button('Start lesson 1', page));
  const w = await watch();
  expect(player.last.id).toBe(cc[0]!.id);
  expect(within(w).getByText('Lesson 1 of 4 in Claude Code from zero')).toBeTruthy();
  expect(within(w).getByRole('heading', { name: 'Next lesson' })).toBeTruthy();
  fireEvent.click(button('Done', w));
  const again = await screen.findByRole('region', { name: 'Course' });
  await waitFor(() => expect(within(again).getByText('1 of 4 lessons done')).toBeTruthy());
  expect(button('Continue with lesson 2', again)).toBeTruthy();
});
test('Back goes from the lesson to the course, and from the course to Home', async () => {
  await begin();
  await openCourse();
  fireEvent.click(button(/claude lesson 3/));
  fireEvent.click(button('Back to the course', await watch()));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Watch' })).toBeNull());
  fireEvent.click(button('Back to courses', screen.getByRole('region', { name: 'Course' })));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Course' })).toBeNull());
  expect(button('Courses', screen.getByRole('group', { name: 'Feed' })).getAttribute('aria-pressed')).toBe('true');
});
test('the next lesson can be opened from the lesson, and Back still goes to the course', async () => {
  const { player } = await begin();
  await openCourse();
  fireEvent.click(button(/claude lesson 1/));
  fireEvent.click(button(/claude lesson 2/, await watch()));
  await waitFor(() => expect(player.last.id).toBe(cc[1]!.id));
  fireEvent.click(button('Back to the course', await watch()));
  await waitFor(() => expect(screen.getByRole('region', { name: 'Course' })).toBeTruthy());
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Watch' })).toBeNull());
});
test('watching a lesson to the end counts', async () => {
  const { store, player } = await begin();
  await openCourse();
  fireEvent.click(button(/claude lesson 1/));
  await watch();
  act(() => player.last.onState('playing'));
  act(() => player.last.onState('ended'));
  await waitFor(async () => expect((await store.paths())[0]!.done).toEqual([cc[0]!.id]));
  expect(player.mounted).toHaveLength(1); // the next one waits for a tap
});
test('a finished course says so', async () => {
  await begin({ prepare: async (s) => { await prepare(s); await s.savePath({ subject: 'ai', stepId: 'understand', done: cc.map((v) => v.id), easy: false }); } });
  const page = await openCourse();
  expect(within(page).getByText('You finished this course.')).toBeTruthy();
});
test('a step shows its own course', async () => {
  await begin({ settings: { ...settings, subjects: ['content'] }, prepare: async (s) => { await prepare(s); await s.savePath({ subject: 'content', stepId: 'premiere', done: [], easy: false }); } });
  fireEvent.click(button(/Follow a course.*Premiere Pro in 12 classes/));
  expect(await screen.findByRole('region', { name: 'Course' })).toBeTruthy();
});
test('course lessons from other teachers never enter My steps', async () => {
  await begin({ prepare: async (s) => { await prepare(s); await s.savePath({ subject: 'content', stepId: 'premiere', done: [], easy: false }); } });
  expect(document.querySelector(`main [data-card="${pp[0]!.id}"]`)).toBeNull();
});
test('Saved also lists everything that is not finished', async () => {
  await begin({ prepare: async (s) => { await prepare(s); await s.savePlace({ id: cc[0]!.id, at: 60, when: 1 }); await s.savePlace({ id: cc[1]!.id, at: 120, when: 2 }); } });
  fireEvent.click(button('Saved', screen.getByRole('navigation', { name: 'Menu' })));
  const list = await screen.findByRole('region', { name: 'Not finished yet' });
  expect(within(list).getAllByRole('button').map((b) => b.dataset.open)).toEqual([cc[1]!.id, cc[0]!.id]);
});
test('with many subjects, the list of suggested courses starts short', async () => {
  const lessons = catalogVideos(NOW).slice(0, 30);
  const subjects: SubjectId[] = ['ai', 'content', 'programming', 'aiml', 'business'], all = COURSES.filter((c) => courseIn(c, subjects)).length;
  await start({ settings: { ...settings, subjects }, prepare: async (s) => { for (const [i, c] of COURSES.entries()) await s.savePlaylist({ id: c.id, ids: [lessons[i % 30]!.id], fetchedAt: NOW }); } });
  fireEvent.click(button('Courses', screen.getByRole('group', { name: 'Feed' })));
  const rows = () => screen.getAllByRole('button', { name: /lessons done$/ }).length;
  expect(rows()).toBe(8);
  fireEvent.click(button(`Show all ${all} courses`));
  expect(rows()).toBe(all);
});
