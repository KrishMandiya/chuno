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
