import { fireEvent } from '@testing-library/preact';
import { afterEach, expect, test, vi } from 'vitest';
import { button, NOW, openSettings, screen, start, waitFor, within } from './app-helpers';

afterEach(() => { vi.restoreAllMocks(); });
const V = (n: number) => `video${String(n).padStart(6, '0')}`;
const open = () => openSettings('Backup');
const choose = (page: HTMLElement, text: string) => { const input = within(page).getByLabelText('Choose a backup file'); Object.defineProperty(input, 'files', { configurable: true, value: [new File([text], 'b.json')] }); fireEvent.change(input); };
const backup = (more: object = {}) => JSON.stringify({ app: 'chuno', version: 1, madeAt: Date.parse('2026-12-20T10:00:00Z'), courses: [{ id: 'own-1', name: 'Python', ids: [V(1)], madeAt: 1 }], paths: [{ subject: 'ai', stepId: 'tools', done: [V(1), V(2)], easy: false }], saved: [{ id: V(3), when: 1 }], ...more });

test('Save a backup gives a file with the date, and remembers when', async () => {
  let made: Blob | undefined, name = '';
  URL.createObjectURL = (b) => { made = b as Blob; return 'blob:x'; };
  URL.revokeObjectURL = () => {};
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { name = this.download; });
  const { store } = await start({ prepare: async (s) => { await s.saveCourse({ id: 'own-1', name: 'Python', ids: [V(1)], madeAt: 1 }); } });
  const page = await open();
  expect(await within(page).findByText('No backup made on this device yet.')).toBeTruthy();
  fireEvent.click(button('Save a backup', page));
  await waitFor(() => expect(name).toBe('chuno-backup-2026-12-24.json'));
  expect(await made!.text()).toContain('Python');
  expect(await made!.text()).not.toContain('saved-key');
  expect(await within(page).findByText(/^Last backup: 24 Dec/)).toBeTruthy();
  expect(await store.backupAt()).toBe(NOW);
});
test('a backup is shown before it is restored, and then used at once', async () => {
  const { store } = await start();
  const page = await open();
  choose(page, backup());
  expect(await within(page).findByText(/1 course, 2 finished videos and 1 saved video/)).toBeTruthy();
  expect(within(page).getByText(/20 Dec/)).toBeTruthy();
  expect(await store.courses()).toEqual([]);
  fireEvent.click(button('Restore', page));
  expect(await within(page).findByText(/^Restored\./)).toBeTruthy();
  fireEvent.click(button('Back to Settings', page));
  fireEvent.click(await screen.findByRole('button', { name: 'Back to feed' }));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Settings' })).toBeNull());
  expect(button(/AI, step 3 of/)).toBeTruthy();
  fireEvent.click(button('Courses', screen.getByRole('group', { name: 'Feed' })));
  expect(button(/^Python/, screen.getByRole('region', { name: 'My courses' }))).toBeTruthy();
});
test('Cancel changes nothing', async () => {
  const { store } = await start();
  const page = await open();
  choose(page, backup());
  await within(page).findByText(/1 course/);
  fireEvent.click(button('Cancel', page));
  expect(within(page).queryByText(/1 course/)).toBeNull();
  expect(await store.courses()).toEqual([]);
});
test.each([['holiday photo', /not a Chuno backup/], ['{"app":"chuno","version":9}', /newer version/]])('a wrong file is explained: %s', async (text, says) => {
  await start();
  const page = await open();
  choose(page, text);
  expect((await within(page).findByRole('alert')).textContent).toMatch(says);
});
test('the question names everything in the file, and what it replaces', async () => {
  const trust = (id: string, choice: string) => ({ id, choice, subjects: ['ai'], lang: 'english', at: 1 });
  await start({ prepare: async (s) => { await s.saveEdit({ id: 'ai', name: 'My AI' }); } });
  const page = await open();
  choose(page, JSON.stringify({ app: 'chuno', version: 1, channels: [trust('UCa', 'trusted'), trust('UCb', 'trusted'), trust('UCc', 'hidden')], removed: [V(1)], edits: [{ id: 'ai', name: 'Other AI' }], settings: { subjects: ['content'] } }));
  const box = await within(page).findByRole('group', { name: 'Restore this backup' });
  expect(box.textContent).toContain('1 changed subject, 2 trusted channels, 1 hidden channel, 1 removed video and settings.');
  expect(box.textContent).toContain('Your settings and your changes to My AI are replaced by those in the file. Everything else here stays.');
  expect(box.textContent).toContain('Only restore a file that you made yourself.');
  expect(box.textContent).not.toContain('Nothing here is deleted');
  expect([...page.querySelectorAll('.button.main')].map((b) => b.textContent)).toEqual(['Restore']); // one green button
});
test('a file that only adds says so', async () => {
  await start();
  const page = await open();
  choose(page, backup());
  expect((await within(page).findByRole('group', { name: 'Restore this backup' })).textContent).toContain('It is added to what is on this device. Nothing here is deleted.');
});
test('new courses and subjects never take the place of others, also after a strange file', async () => {
  const { store } = await start({ prepare: async (s) => { await s.saveCourse({ id: `own-${NOW}`, name: 'From a file', ids: [], madeAt: 1 }); } });
  fireEvent.click(button('Courses', screen.getByRole('group', { name: 'Feed' })));
  for (const name of ['First', 'Second']) {
    fireEvent.click(await screen.findByRole('button', { name: 'New course' }));
    fireEvent.input(screen.getByLabelText('Name of the course'), { target: { value: name } });
    fireEvent.click(button('Create course'));
    await waitFor(async () => expect((await store.courses()).map((c) => c.name)).toContain(name));
    fireEvent.click(await screen.findByRole('button', { name: /^Back/ }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'New course' })).toBeTruthy());
  }
  expect((await store.courses()).map((c) => c.name).sort()).toEqual(['First', 'From a file', 'Second']);
});
