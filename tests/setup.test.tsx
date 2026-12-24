import { fireEvent } from '@testing-library/preact';
import { expect, test } from 'vitest';
import { button, screen, start, waitFor } from './app-helpers';

const fresh = (o: Parameters<typeof start>[0] = {}) => start({ settings: null, ...o });
async function toKey() {
  fireEvent.click(screen.getByRole('checkbox', { name: /I agree/ }));
  fireEvent.click(button('Continue'));
  return screen.getByLabelText('Your YouTube key') as HTMLInputElement;
}
async function toSubjects(key = 'AIza-test') {
  fireEvent.input(await toKey(), { target: { value: key } });
  fireEvent.click(button('Check my key'));
  await screen.findByRole('heading', { name: 'Choose your subjects' });
}

test('nothing continues before you agree to the privacy page', async () => {
  await fresh();
  expect(screen.getByRole('heading', { name: 'Before you start' })).toBeTruthy();
  expect((button('Continue') as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getByRole('link', { name: /YouTube Terms of Service/ }).getAttribute('href')).toBe('https://www.youtube.com/t/terms');
  expect(screen.getByRole('link', { name: /Google Privacy Policy/ }).getAttribute('href')).toBe('https://policies.google.com/privacy');
});
test('the whole setup, and the first feed', async () => {
  const { store, keys } = await fresh();
  await toSubjects('  AIza-test\n');
  expect(keys).toEqual(['AIza-test']);
  fireEvent.click(button('Continue'));
  expect(await screen.findByRole('heading', { name: 'Choose your language' })).toBeTruthy();
  fireEvent.click(button('Start'));
  await screen.findByRole('main');
  expect(await store.settings()).toMatchObject({ key: 'AIza-test', subjects: ['ai', 'content'], langs: ['hinglish', 'english'] });
});
test('the key is hidden while typing, and can be shown', async () => {
  await fresh();
  const field = await toKey();
  expect(field.type).toBe('password');
  fireEvent.click(button('Show'));
  expect(field.type).toBe('text');
});
test('a wrong key stays on this part and says so', async () => {
  const { store } = await fresh({ keyProblem: () => 'bad-key' });
  fireEvent.input(await toKey(), { target: { value: 'wrong' } });
  fireEvent.click(button('Check my key'));
  expect(await screen.findByText('Your YouTube key does not work')).toBeTruthy();
  expect(screen.getByLabelText('Your YouTube key')).toBeTruthy();
  expect(await store.settings()).toBeNull();
});
test('a key that does not allow this website shows the address to add', async () => {
  await fresh({ keyProblem: () => 'blocked-site' });
  fireEvent.input(await toKey(), { target: { value: 'k' } });
  fireEvent.click(button('Check my key'));
  expect(await screen.findByText('Your key does not allow this website')).toBeTruthy();
  expect(screen.getByText(`${location.origin}/*`)).toBeTruthy();
});
test('an empty key is not sent', async () => {
  const { keys } = await fresh();
  await toKey();
  fireEvent.click(button('Check my key'));
  await waitFor(() => expect(screen.getByText('Paste your key first.')).toBeTruthy());
  expect(keys).toEqual([]);
});
test('at least one subject and one language', async () => {
  await fresh();
  await toSubjects();
  fireEvent.click(screen.getByRole('checkbox', { name: /^AI Using/ }));
  fireEvent.click(screen.getByRole('checkbox', { name: /^Content/ }));
  expect((button('Continue') as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole('checkbox', { name: /^AI Using/ }));
  fireEvent.click(button('Continue'));
  fireEvent.click(await screen.findByRole('checkbox', { name: /^Hinglish/ }));
  fireEvent.click(screen.getByRole('checkbox', { name: /^English/ }));
  expect((button('Start') as HTMLButtonElement).disabled).toBe(true);
});
test('no more than five subjects can be chosen', async () => {
  const { store } = await fresh();
  await toSubjects();
  const box = (name: RegExp) => screen.getByRole('checkbox', { name }) as HTMLInputElement;
  expect(screen.getByText(/Choose up to 5/)).toBeTruthy();
  for (const name of [/^Programming/, /^Business/, /^Communication/]) fireEvent.click(box(name));
  expect(box(/^AI\/ML/).disabled).toBe(true);
  expect(box(/^Business/).disabled).toBe(false); // a chosen one can still be turned off
  fireEvent.click(box(/^Business/));
  expect(box(/^AI\/ML/).disabled).toBe(false);
  fireEvent.click(box(/^Business/));
  fireEvent.click(button('Continue'));
  fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
  await screen.findByRole('main');
  expect((await store.settings())?.subjects).toEqual(['ai', 'content', 'programming', 'business', 'communication']);
});
