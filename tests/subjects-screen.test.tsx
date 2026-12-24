import { fireEvent } from '@testing-library/preact';
import { beforeEach, expect, test } from 'vitest';
import { CHANNELS } from '../src/catalog/channels';
import { setOwnSubjects, subject } from '../src/catalog/subjects';
import type { OwnSubject, Settings } from '../src/types';
import { button, NOW, screen, settings, start, waitFor, within } from './app-helpers';
import { catalogVideos, video } from './helpers';

const photoshop: OwnSubject = { id: 'my-1', name: 'Photoshop', teachers: [{ id: 'UCgfx', lang: 'english' }, { id: 'UCart', lang: 'english' }], steps: [], madeAt: 1 };
const lesson = (title: string, o: object = {}) => video({ title, channelId: 'UCgfx', channelTitle: 'GFX Teacher', subject: 'my-1', fetchedAt: NOW, ...o });
const nav = () => screen.getByRole('navigation', { name: 'Subjects' });
const names = () => within(nav()).getAllByRole('button').map((b) => b.textContent!.trim()).filter(Boolean);
const box = (name: RegExp, inside: HTMLElement) => within(inside).getByRole('checkbox', { name }) as HTMLInputElement;
const openList = async () => { fireEvent.click(button('Your subjects', nav())); return screen.findByRole('region', { name: 'Your subjects' }); };
const backHome = async () => { fireEvent.click(button('Back to feed')); await waitFor(() => expect(screen.queryByRole('region', { name: 'Your subjects' })).toBeNull()); };
const type = (label: string, value: string) => fireEvent.input(screen.getByLabelText(label), { target: { value } });
const inFeed = (id: string) => document.querySelector(`main [data-card="${id}"]`) !== null;
const saved = async (store: { settings: () => Promise<Settings | null> }) => (await store.settings())!;
beforeEach(() => setOwnSubjects([]));

/* Choosing subjects */
test('a tick follows a ready-made subject, and it appears on Home', async () => {
  const { store } = await start();
  expect(names()).toEqual(['All', 'AI', 'Content']);
  const list = await openList();
  expect(box(/^AI Using/, list).checked).toBe(true);
  expect(box(/^Programming/, list).checked).toBe(false);
  fireEvent.click(box(/^Programming/, list));
  await waitFor(async () => expect((await saved(store)).subjects).toEqual(['ai', 'content', 'programming']));
  await backHome();
  expect(names()).toEqual(['All', 'AI', 'Content', 'Programming']);
  fireEvent.click(button('Programming', nav()));
  expect(screen.getByRole('heading', { name: 'Start with Python' })).toBeTruthy();
  expect(inFeed(subject('programming').steps[0]!.main[0]!)).toBe(true);
});
test('new subjects are read from YouTube together, when the list is closed', async () => {
  const { asked, store } = await start({ videos: catalogVideos(NOW).filter((v) => v.subject === 'ai' || v.subject === 'content'), youtube: [] });
  await store.deleteChannelState(CHANNELS.find((c) => c.name === 'Bro Code')!.id);
  const before = asked.length;
  const list = await openList(), read = (s: 'programming' | 'business') => asked.slice(before).some((ids) => ids.includes(subject(s).steps[0]!.main[0]!));
  fireEvent.click(box(/^Programming/, list));
  fireEvent.click(box(/^Business/, list));
  expect(read('programming')).toBe(false);
  await backHome();
  await waitFor(() => expect(read('programming') && read('business')).toBe(true));
});
test('at most 5 subjects, and the last one stays', async () => {
  const { store } = await start({ settings: { ...settings, subjects: ['ai', 'content', 'programming', 'aiml', 'business'] }, prepare: async (s) => { await s.saveSubject(photoshop); } });
  let list = await openList();
  expect(box(/^Photoshop/, list).disabled).toBe(true);
  expect(within(list).getByText(/You follow 5 subjects, which is the most/)).toBeTruthy();
  fireEvent.click(box(/^Business/, list));
  await waitFor(() => expect(box(/^Photoshop/, list).disabled).toBe(false));
  for (const name of [/^Content/, /^Programming/, /^AI\/ML/]) { fireEvent.click(box(name, list)); await waitFor(() => expect(box(name, list).checked).toBe(false)); }
  expect(box(/^AI Using/, list).disabled).toBe(true);
  expect((await saved(store)).subjects).toEqual(['ai']);
});
test('Settings shows what you follow and opens the same list', async () => {
  await start();
  fireEvent.click(button('Settings'));
  const page = await screen.findByRole('region', { name: 'Settings' });
  expect(within(page).getByText('You follow AI and Content.')).toBeTruthy();
  fireEvent.click(button('Change subjects', page));
  expect(await screen.findByRole('region', { name: 'Your subjects' })).toBeTruthy();
  fireEvent.click(button('Back to Settings'));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Your subjects' })).toBeNull());
  expect(screen.getByRole('region', { name: 'Settings' })).toBeTruthy();
});

/* Focus */
test('with one or two subjects there is nothing to focus on', async () => {
  await start();
  const list = await openList();
  expect(within(list).queryByRole('group', { name: 'Focus' })).toBeNull();
  fireEvent.click(box(/^Business/, list));
  expect(await within(list).findByRole('group', { name: 'Focus' })).toBeTruthy();
});
test('focus: up to 2, and the one chosen first makes room', async () => {
  const { store } = await start({ settings: { ...settings, subjects: ['ai', 'content', 'business'] } });
  const list = await openList(), group = within(list).getByRole('group', { name: 'Focus' });
  const on = (name: string) => button(name, group).getAttribute('aria-pressed') === 'true';
  expect([on('AI'), on('Content'), on('Business')]).toEqual([true, true, false]);
  expect(within(list).getByText(/About 6 of every 10 videos in All are about AI and Content/)).toBeTruthy();
  fireEvent.click(button('Business', group));
  await waitFor(async () => expect((await saved(store)).focus).toEqual(['content', 'business']));
  expect([on('AI'), on('Content'), on('Business')]).toEqual([false, true, true]);
  fireEvent.click(button('Business', group));
  fireEvent.click(button('Content', group));
  expect(await within(list).findByText(/^All your subjects get the same number of videos\./)).toBeTruthy();
});
test('the subjects in focus get more places in All', async () => {
  await start({ settings: { ...settings, subjects: ['ai', 'content', 'programming', 'business'] } });
  const about = [...document.querySelectorAll('main [data-card]')].slice(0, 20).map((c) => (c.textContent!.match(/(AI|Content|Programming|Business), Channel/) ?? [])[1]);
  expect(about.filter((s) => s === 'AI' || s === 'Content').length).toBe(12);
});

/* Finished is finished in every subject */
test('a video that was finished in one subject is finished in the others', async () => {
  const [first] = subject('programming').steps[0]!.main;
  await start({ settings: { ...settings, subjects: ['ai', 'programming'] }, prepare: async (s) => { await s.savePath({ subject: 'ai', stepId: 'agents', done: [first!], easy: false }); } });
  fireEvent.click(button('Programming', nav()));
  expect(screen.getByText(/^1 of 4 main lessons done/)).toBeTruthy();
  expect(inFeed(first!)).toBe(false);
});

/* An own subject */
/** Teachers talk about other things too: the third video must not come into the feed. */
const youtube = [{ id: 'mystory0001', title: 'How I made my first video' }, { id: 'maskvideo01', title: 'Photoshop masks for beginners' }, { id: 'layervideo1', title: 'Photoshop layers explained' }];
async function toTeachers(name = 'Photoshop') {
  fireEvent.click(button(/Add your own subject/, await openList()));
  await screen.findByRole('heading', { name: 'Add your own subject' });
  type('What do you want to get better at?', name);
  fireEvent.click(button('Find teachers'));
}
test('adding an own subject: name, teachers, steps, and its feed', async () => {
  const { store, searches } = await start({ youtube });
  await toTeachers();
  await screen.findByRole('heading', { name: 'Choose your teachers' });
  expect(searches).toHaveLength(2);
  const page = screen.getByRole('region', { name: 'Add a subject' });
  expect((button('Continue', page) as HTMLButtonElement).disabled).toBe(true);
  expect(within(page).getByText('Photoshop masks for beginners')).toBeTruthy(); // an example of their lessons
  expect(within(page).getByText('2 of 3 videos fit')).toBeTruthy();
  fireEvent.click(box(/^New channel/, page));
  fireEvent.click(button(/^Language of New channel: English/, page));
  fireEvent.click(button('Continue', page));
  await screen.findByRole('heading', { name: 'Choose the steps' });
  expect((screen.getByRole('radio', { name: /^From easy to hard/ }) as HTMLInputElement).checked).toBe(true);
  fireEvent.click(button('Add Photoshop'));
  await waitFor(async () => expect(await store.subjects()).toMatchObject([{ name: 'Photoshop', teachers: [{ id: 'UCnew', lang: 'hinglish' }], steps: [] }]));
  // Home shows the new subject with its first lessons.
  await waitFor(() => expect(names()).toEqual(['All', 'AI', 'Content', 'Photoshop']));
  expect(button('Photoshop', nav()).getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByRole('heading', { name: 'Basics' })).toBeTruthy();
  await waitFor(() => expect(inFeed('maskvideo01')).toBe(true));
  expect(inFeed('mystory0001')).toBe(false);
});
test('own step names', async () => {
  const { store } = await start({ youtube });
  await toTeachers();
  fireEvent.click(await screen.findByRole('checkbox', { name: /^New channel/ }));
  fireEvent.click(button('Continue'));
  fireEvent.click(await screen.findByRole('radio', { name: /^My own steps/ }));
  expect((button('Add Photoshop') as HTMLButtonElement).disabled).toBe(true);
  type('Your steps, one on each line', 'Layers\n\nMasks\nlayers');
  fireEvent.click(button('Add Photoshop'));
  await waitFor(async () => expect((await store.subjects())[0]!.steps).toEqual(['Layers', 'Masks']));
  expect(await screen.findByRole('heading', { name: 'Layers' })).toBeTruthy();
});
test('no teachers, a used-up limit, and a name that is there already', async () => {
  await start({ youtube: [{ id: 'other000001', title: 'My holiday' }] });
  await toTeachers('Pottery');
  expect(await screen.findByText(/No teachers found for “Pottery”/)).toBeTruthy();
  type('What do you want to get better at?', 'business');
  fireEvent.click(button('Find teachers'));
  expect(await screen.findByText(/Business is in your list already/)).toBeTruthy();
});
test('when the searches of the day are used up, it says so', async () => {
  await start({ youtube: 'limit' });
  await toTeachers();
  expect((await screen.findByRole('alert')).textContent).toMatch(/searches are used up/i);
});
test('with 5 subjects already, the new one is saved but not followed', async () => {
  const { store } = await start({ youtube, settings: { ...settings, subjects: ['ai', 'content', 'programming', 'aiml', 'business'] } });
  await toTeachers();
  fireEvent.click(await screen.findByRole('checkbox', { name: /^New channel/ }));
  fireEvent.click(button('Continue'));
  fireEvent.click(await screen.findByRole('button', { name: 'Add Photoshop' }));
  const list = await screen.findByRole('region', { name: 'Your subjects' });
  await waitFor(() => expect(box(/^Photoshop/, list).checked).toBe(false));
  expect(screen.getByText(/Photoshop is saved\. Turn off another subject to follow it/)).toBeTruthy();
  expect((await saved(store)).subjects).toHaveLength(5);
});

/* Learning with an own subject */
const mine = (o: Parameters<typeof start>[0] = {}) => start({ settings: { ...settings, subjects: ['ai', 'my-1'] }, ...o, videos: [...catalogVideos(NOW), ...(o.videos ?? [])], prepare: async (s) => { await s.saveSubject(photoshop); for (const t of photoshop.teachers) await s.saveChannelState({ id: t.id, pages: 4, next: null, updatedAt: NOW }); await o.prepare?.(s); } });
test('five finished videos open the next step', async () => {
  const videos = Array.from({ length: 15 }, (_, i) => lesson(`Photoshop for beginners ${i}`)); // every third one is large, with its own Done
  await mine({ videos: [...videos, lesson('Blend modes in Photoshop')] });
  fireEvent.click(button('Photoshop', nav()));
  expect(screen.getByText(/^0 of 5 videos finished\. Finish them to open Go further\./)).toBeTruthy();
  for (let i = 0; i < 5; i++) fireEvent.click(screen.getAllByRole('button', { name: 'Done' })[0]!);
  expect(await screen.findByRole('heading', { name: 'Basics is finished' })).toBeTruthy();
  fireEvent.click(button('Show Go further'));
  expect(await screen.findByRole('heading', { name: 'Go further' })).toBeTruthy();
});
test('a subject without any videos says what to do', async () => {
  await start({ videos: catalogVideos(NOW).filter((v) => v.subject === 'ai'), settings: { ...settings, subjects: ['ai', 'business'] }, online: false });
  fireEvent.click(button('Business', nav()));
  expect(await screen.findByRole('heading', { name: 'No lessons here yet' })).toBeTruthy(); // after a look for new videos, which ends at once
  expect(screen.queryByText(/That is everything/)).toBeNull();
});
test('a video that was opened from Search can be added to a step, a finished one is not', async () => {
  const opened = lesson('Photoshop basics for beginners', { id: 'morebasics1', channelId: 'UCstranger', found: true });
  const { store } = await mine({ videos: [opened], youtube: [{ id: 'morebasics1', title: 'Photoshop basics for beginners' }, { id: 'donebasics1', title: 'Photoshop basics explained' }], prepare: async (s) => { await s.savePath({ subject: 'ai', stepId: 'tools', done: ['donebasics1'], easy: false }); } });
  fireEvent.click(button('Photoshop', nav()));
  fireEvent.click(button('Find more videos for this step'));
  expect(await screen.findByText('1 video is added to Basics.')).toBeTruthy();
  expect((await store.subjects())[0]!.more).toEqual({ easy: ['morebasics1'] });
});
test('more videos for a step cost 1 search and come into the feed', async () => {
  const { searches, store } = await mine({ youtube: [{ id: 'morebasics1', title: 'Photoshop basics for beginners' }, { id: 'nothing0001', title: 'My holiday' }] });
  fireEvent.click(button('Photoshop', nav()));
  fireEvent.click(button('Find more videos for this step'));
  expect(await screen.findByText('1 video is added to Basics.')).toBeTruthy();
  expect(searches).toHaveLength(1);
  expect(inFeed('morebasics1')).toBe(true);
  expect((await store.subjects())[0]!.more).toEqual({ easy: ['morebasics1'] });
});
test('editing: name, teachers and steps', async () => {
  const { store } = await mine({ videos: [lesson('Photoshop for beginners'), lesson('Photoshop basics', { channelId: 'UCart', channelTitle: 'Art Teacher', id: 'artteacher1' })] });
  fireEvent.click(button('Edit Photoshop', await openList()));
  const page = await screen.findByRole('region', { name: 'Edit subject' });
  expect(within(page).getAllByText('1 video about Photoshop')).toHaveLength(2); // what each teacher brings
  type('Name of the subject', 'Photo editing');
  fireEvent.click(box(/^Art Teacher/, page));
  fireEvent.click(within(page).getByRole('radio', { name: /^My own steps/ }));
  type('Your steps, one on each line', 'Photoshop\nLight');
  fireEvent.click(button('Save changes', page));
  await waitFor(async () => expect(await store.subjects()).toMatchObject([{ id: 'my-1', name: 'Photo editing', teachers: [{ id: 'UCgfx' }], steps: ['Photoshop', 'Light'] }]));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Edit subject' })).toBeNull());
  await waitFor(async () => expect((await store.videos()).some((v) => v.id === 'artteacher1')).toBe(false)); // the videos of a teacher who left go too
  await backHome();
  expect(names()).toEqual(['All', 'AI', 'Photo editing']);
});
test('deleting asks first; finished and saved videos stay', async () => {
  const kept = lesson('Photoshop masks', { id: 'savedmasks1' }), gone = lesson('Photoshop basics', { id: 'plainbasic1' });
  const { store } = await mine({ videos: [kept, gone], prepare: async (s) => { await s.save(kept.id, 1); await s.savePath({ subject: 'my-1', stepId: 'easy', done: ['finished001'], easy: false, count: 1 }); await s.saveTopic({ id: 'x', text: 'x', words: 'x', subjects: ['my-1'], addedAt: 1 }); } });
  fireEvent.click(button('Edit Photoshop', await openList()));
  fireEvent.click(button('Delete this subject', await screen.findByRole('region', { name: 'Edit subject' })));
  expect(await store.subjects()).toHaveLength(1);
  fireEvent.click(button('Delete', await screen.findByRole('dialog')));
  await waitFor(async () => expect(await store.subjects()).toEqual([]));
  expect((await saved(store)).subjects).toEqual(['ai']);
  await waitFor(async () => { const v = await store.videos(); expect(v.some((x) => x.id === gone.id)).toBe(false); expect(v.find((x) => x.id === kept.id)).toMatchObject({ subject: 'ai', found: true }); });
  expect((await store.paths()).flatMap((p) => p.done)).toContain('finished001');
  expect((await store.paths()).some((p) => p.subject === 'my-1')).toBe(false);
  expect(await store.topics()).toEqual([]);
});
test('the only subject cannot be deleted', async () => {
  await mine({ settings: { ...settings, subjects: ['my-1'] } });
  fireEvent.click(button('Edit Photoshop', await openList()));
  const page = await screen.findByRole('region', { name: 'Edit subject' });
  expect((button('Delete this subject', page) as HTMLButtonElement).disabled).toBe(true);
  expect(within(page).getByText('Turn on another subject before you delete this one.')).toBeTruthy();
});

/* A lesson of a subject that is not followed, for example from the Python course for AI */
test('lessons of a subject you do not follow can be continued and finished, without its steps', async () => {
  const mains = subject('programming').steps[0]!.main, last = mains.at(-1)!;
  const { store } = await start({ prepare: async (s) => { await s.savePath({ subject: 'programming', stepId: 'py-start', done: mains.slice(0, -1), easy: false }); await s.savePlace({ id: last, at: 100, when: NOW }); } });
  fireEvent.click(screen.getByRole('button', { name: /Continue watching/ }));
  const w = await screen.findByRole('region', { name: 'Watch' });
  expect(within(w).queryByText('Main lesson')).toBeNull();
  expect(within(w).queryByText('Next main lesson')).toBeNull();
  expect(within(w).queryByRole('button', { name: 'Too hard' })).toBeNull();
  fireEvent.click(button('Done', w));
  expect(await screen.findByText('Done.')).toBeTruthy();
  expect(screen.queryByRole('heading', { name: /is finished/ })).toBeNull();
  // Its step has moved on, so Programming starts at the right place when it is followed later.
  await waitFor(async () => expect((await store.paths()).find((p) => p.subject === 'programming')!.stepId).toBe('py-flow'));
});
