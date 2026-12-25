import { fireEvent } from '@testing-library/preact';
import { expect, test } from 'vitest';
import { subject } from '../src/catalog/subjects';
import { button, NOW, openSettings as open, screen, settings, start, waitFor, within } from './app-helpers';

const back = async () => { fireEvent.click(button('Back to feed')); await waitFor(() => expect(screen.queryByRole('region', { name: 'Settings' })).toBeNull()); };
const box = (name: RegExp) => screen.getByRole('checkbox', { name }) as HTMLInputElement;

/** What stands at the right of a row. */
const value = (page: HTMLElement, row: string) => within(page).getByText(row).closest('button')!.querySelector('.value')?.textContent;
test('Settings is one short list: every row says how it is now, and opens a screen of its own', async () => {
  await start({ settings: { ...settings, subjects: ['ai', 'content', 'business'], langs: ['hinglish'] }, prepare: async (s) => { await s.saveBackupAt(NOW - 86_400_000); } });
  const page = await open();
  expect(within(page).getAllByRole('list').map((l) => within(l).getAllByRole('listitem').length)).toEqual([3, 2, 3, 4]);
  expect(['Subjects', 'Language', 'YouTube key', 'Status'].map((r) => value(page, r))).toEqual(['3', 'Hinglish', 'Works', 'Everything works']);
  expect(Number(value(page, 'Channels'))).toBeGreaterThan(10);
  await waitFor(() => expect(value(page, 'Backup')).toBe('23 Dec'));
  expect(page.querySelector('.button, input:not([role=switch]), form')).toBeNull(); // no buttons or fields in between
  fireEvent.click(button(/^Language/, page));
  fireEvent.click(box(/^English/));
  fireEvent.click(button('Back to Settings'));
  await waitFor(() => expect(value(page, 'Language')).toBe('Hinglish, English'));
});
test('a problem shows in the list, where a person looks for it', async () => {
  await start({ update: 'bad-key' });
  const page = await open();
  await waitFor(() => expect(value(page, 'YouTube key')).toBe('Does not work'));
  expect(value(page, 'Status')).toBe('Needs a look');
});
test('turning a subject off removes it from the feed, and its progress stays', async () => {
  const { store } = await start({ prepare: async (s) => { await s.savePath({ subject: 'ai', stepId: 'tools', done: ['x'], easy: false }); } });
  await open('Subjects', 'Your subjects');
  fireEvent.click(button('Edit AI'));
  fireEvent.click(button('Remove this subject', await screen.findByRole('region', { name: 'Edit subject' })));
  fireEvent.click(button('Remove', await screen.findByRole('dialog')));
  await waitFor(async () => expect((await store.settings())!.subjects).toEqual(['content']));
  fireEvent.click(await screen.findByRole('button', { name: 'Back to Settings' }));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Your subjects' })).toBeNull());
  await back();
  expect(screen.getByRole('heading', { name: 'Start editing' })).toBeTruthy();
  expect(document.querySelector(`[data-card="${subject('ai').steps[2]!.main[0]}"]`)).toBeNull();
  expect((await store.paths())[0]!.done).toEqual(['x']);
});
test('the last language cannot be turned off', async () => {
  await start();
  await open('Language');
  fireEvent.click(box(/^Hinglish/));
  await waitFor(() => expect(box(/^English/).disabled).toBe(true));
});
test('a new key replaces the old one only when it works', async () => {
  const { store } = await start({ keyProblem: (k) => (k === 'good' ? null : 'bad-key') });
  await open('YouTube key');
  const change = async (key: string) => { fireEvent.input(screen.getByLabelText('New YouTube key'), { target: { value: key } }); fireEvent.click(button('Check and save')); };
  await change('wrong');
  expect(await screen.findByText('Your YouTube key does not work')).toBeTruthy();
  expect((await store.settings())!.key).toBe('saved-key');
  await change(' good ');
  expect(await screen.findByText('Your new key works and is saved.')).toBeTruthy();
  expect((await store.settings())!.key).toBe('good');
});
test('the saved key is never shown', async () => {
  await start();
  await open('YouTube key');
  expect(document.body.innerHTML).not.toContain('saved-key');
});
