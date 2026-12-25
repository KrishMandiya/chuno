import { fireEvent } from '@testing-library/preact';
import { expect, test } from 'vitest';
import { subject } from '../src/catalog/subjects';
import { button, screen, start, waitFor } from './app-helpers';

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
