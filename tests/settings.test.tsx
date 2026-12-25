import { fireEvent } from '@testing-library/preact';
import { expect, test } from 'vitest';
import { subject } from '../src/catalog/subjects';
import { button, NOW, screen, start, waitFor, within } from './app-helpers';

const open = async () => { fireEvent.click(button('Settings')); return screen.findByRole('region', { name: 'Settings' }); };
const back = async () => { fireEvent.click(button('Back to feed')); await waitFor(() => expect(screen.queryByRole('region', { name: 'Settings' })).toBeNull()); };
const subjects = async () => { fireEvent.click(button('Change subjects')); return screen.findByRole('region', { name: 'Your subjects' }); };
const box = (name: RegExp) => screen.getByRole('checkbox', { name }) as HTMLInputElement;

test('turning a subject off removes it from the feed, and its progress stays', async () => {
  const { store } = await start({ prepare: async (s) => { await s.savePath({ subject: 'ai', stepId: 'tools', done: ['x'], easy: false }); } });
  await open();
  await subjects();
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
  await open();
  fireEvent.click(box(/^Hinglish/));
  await waitFor(() => expect(box(/^English/).disabled).toBe(true));
});
test('a new key replaces the old one only when it works', async () => {
  const { store } = await start({ keyProblem: (k) => (k === 'good' ? null : 'bad-key') });
  await open();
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
  await open();
  expect(document.body.innerHTML).not.toContain('saved-key');
});
test('status: last update, units used and the last problem', async () => {
  await start({ prepare: async (s) => { await s.addUsage('2026-12-24', 1234); await s.addSearch('2026-12-24'); await s.saveNote({ at: NOW - 3_600_000, error: 'server' }); } });
  const page = await open();
  expect(await within(page).findByText('1,234 of 10,000 units used today')).toBeTruthy();
  expect(within(page).getByText('99 of 100 searches left today')).toBeTruthy();
  expect(within(page).getByText(/^Last update: /).textContent).not.toContain('not yet');
  expect(within(page).getByText('Last problem: YouTube did not answer')).toBeTruthy();
});
test('the privacy page can be read again', async () => {
  await start();
  await open();
  fireEvent.click(button('Privacy'));
  expect(await screen.findByText(/stays on this device/)).toBeTruthy();
});
