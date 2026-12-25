import { fireEvent } from '@testing-library/preact';
import { expect, test } from 'vitest';
import { button, NOW, screen, settings, start, waitFor, within } from './app-helpers';
import { video } from './helpers';

const HOUR = 3_600_000;
async function open(name: string, o: Parameters<typeof start>[0] = {}) {
  const r = await start(o);
  fireEvent.click(button('Settings'));
  fireEvent.click(await screen.findByRole('button', { name: new RegExp(`^${name}`) }));
  return { ...r, page: await screen.findByRole('region', { name }) };
}
/** "Last update" and what stands next to it. */
const fact = (page: HTMLElement, name: string) => within(page).getByText(name).nextElementSibling!.textContent;

/* Status */
test('Status says that everything works, and shows the numbers', async () => {
  const { page } = await open('Status', { prepare: async (s) => { await s.addUsage('2026-12-24', 1234); await s.addSearch('2026-12-24'); await s.saveNote({ at: NOW - HOUR, error: null }); } });
  expect(await within(page).findByRole('heading', { name: 'Everything works' })).toBeTruthy();
  expect(fact(page, 'YouTube key')).toBe('Works');
  expect(fact(page, 'Searches left today')).toBe('99 of 100');
  expect(fact(page, 'Daily limit used')).toBe('12%');
  expect(fact(page, 'Last update')).toMatch(/24 Dec 2026/);
  expect(fact(page, 'New searches start')).toMatch(/^\d{1,2}:\d{2} [ap]m$/i);
  expect(Number(fact(page, 'Videos on this device')!.replace(/\D/g, ''))).toBeGreaterThan(50);
  expect(fact(page, 'Last backup')).toBe('None yet');
  expect(fact(page, 'Version')).toMatch(/\d{4}/);
});
test('Status names the last problem in plain words, with what to do', async () => {
  const { page } = await open('Status', { update: 'bad-key' });
  expect(await within(page).findByRole('heading', { name: 'Your YouTube key does not work' })).toBeTruthy();
  expect(within(page).getByText('Check it in Settings or paste a new one.')).toBeTruthy();
  expect(fact(page, 'YouTube key')).toBe('Does not work');
});
test('offline, Status says that the feed still works', async () => {
  const { page } = await open('Status', { online: false });
  expect(await within(page).findByRole('heading', { name: 'You are offline' })).toBeTruthy();
  expect((button('Check now', page) as HTMLButtonElement).disabled).toBe(true);
});
test('Check now tests the key and says what came out', async () => {
  let good = false;
  const { page, keys } = await open('Status', { keyProblem: () => (good ? null : 'blocked-site') });
  fireEvent.click(button('Check now', page));
  expect(await within(page).findByRole('heading', { name: 'Your key does not allow this website' })).toBeTruthy();
  expect(within(page).getByText(`${location.origin}/*`)).toBeTruthy(); // the address that is missing
  good = true;
  fireEvent.click(button('Check now', page));
  expect(await within(page).findByRole('heading', { name: 'Everything works' })).toBeTruthy();
  expect(keys).toEqual(['saved-key', 'saved-key']);
  expect(document.body.innerHTML).not.toContain('saved-key');
});
test('a new version of the app can be started from Status, and Settings says that it is there', async () => {
  const { page, system } = await open('Status', { newVersion: true });
  fireEvent.click(await within(page).findByRole('button', { name: 'Start the new version' }));
  expect(system.startNewVersion).toHaveBeenCalledTimes(1);
  fireEvent.click(button('Back to Settings'));
  expect(await screen.findByText('A new version of the app is ready')).toBeTruthy();
});
test('without a new version there is no such button', async () => {
  const { page, system } = await open('Status');
  await waitFor(() => expect(system.newVersion).toHaveBeenCalled());
  expect(within(page).queryByRole('button', { name: 'Start the new version' })).toBeNull();
});

/* Deleting */
test('Delete my data says what goes and what stays, and asks once more', async () => {
  const { page, store, system } = await open('Delete my data', { videos: [video()] });
  expect(within(page).getByText(/This changes nothing at YouTube/)).toBeTruthy();
  fireEvent.click(button('Delete everything', page));
  const sure = await screen.findByRole('dialog');
  fireEvent.click(button('Keep my data', sure));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(await store.settings()).not.toBeNull();
  expect(system.restart).not.toHaveBeenCalled();
});
test('after the second yes nothing is left on this device, and the app starts from the beginning', async () => {
  localStorage.setItem('focus-feed.place', '{"id":"a","at":50,"when":1}');
  const { page, store, system } = await open('Delete my data', { prepare: async (s) => { await s.save('a', 1); await s.savePath({ subject: 'ai', stepId: 'tools', done: ['x'], easy: false }); } });
  const { name } = store;
  expect((await indexedDB.databases()).map((d) => d.name)).toContain(name);
  fireEvent.click(button('Delete everything', page));
  fireEvent.click(button('Delete everything', await screen.findByRole('dialog')));
  await waitFor(() => expect(system.restart).toHaveBeenCalledTimes(1));
  expect((await indexedDB.databases()).map((d) => d.name)).not.toContain(name);
  expect(localStorage.length).toBe(0);
});
test('a backup can be saved right there first', async () => {
  const { page } = await open('Delete my data');
  expect(button('Save a backup first', page)).toBeTruthy();
});

/* Guides */
test('the guide for limits says which ones can be ignored', async () => {
  const { page } = await open('Limit Instagram and YouTube');
  for (const text of [/Shorts feed limit/, /Digital Wellbeing/, /App timers/, /only a reminder/]) expect(within(page).getAllByText(text).length).toBeGreaterThan(0);
});
test('Help someone start: the address can be shared, and everybody needs an own key', async () => {
  const { page, system } = await open('Help someone start');
  expect(within(page).getByText(/Never give your own key away/)).toBeTruthy();
  fireEvent.click(button('Share Chuno', page));
  await waitFor(() => expect(system.share).toHaveBeenCalledWith(`${location.origin}/chuno/`));
});
test('Privacy: what YouTube wants an app to say', async () => {
  const { page } = await open('Privacy');
  for (const text of [/uses YouTube API Services/, /can show ads/, /cookies/, /stays on this device/]) expect(within(page).getAllByText(text).length).toBeGreaterThan(0);
  const links = within(page).getAllByRole('link').map((a) => a.getAttribute('href'));
  expect(links).toEqual(expect.arrayContaining(['https://www.youtube.com/t/terms', 'https://policies.google.com/privacy', 'https://github.com/KrishMandiya/chuno/issues']));
});
test('Back goes to Settings, and from there to the feed', async () => {
  await open('Privacy', { settings });
  history.back();
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Privacy' })).toBeNull());
  expect(screen.getByRole('region', { name: 'Settings' })).toBeTruthy();
});
