import { fireEvent } from '@testing-library/preact';
import { beforeEach, expect, test } from 'vitest';
import { CHANNELS } from '../src/catalog/channels';
import { setOwnSubjects, subject } from '../src/catalog/subjects';
import type { OwnSubject, Settings } from '../src/types';
import { button, NOW, screen, settings, start, waitFor, within } from './app-helpers';
import { catalogVideos, video } from './helpers';

const photoshop: OwnSubject = { id: 'my-1', name: 'Photoshop', teachers: [{ id: 'UCgfx', lang: 'english' }, { id: 'UCart', lang: 'english' }], steps: [], madeAt: 1 };
const lesson = (title: string, o: object = {}) => video({ title, channelId: 'UCgfx', channelTitle: 'GFX Teacher', subject: 'my-1', fetchedAt: NOW, ...o });
const nav = () => screen.getByRole('navigation', { name: 'Subjects', hidden: true }); // also behind another screen
const names = () => within(nav()).getAllByRole('button', { hidden: true }).map((b) => b.textContent!.trim()).filter(Boolean);
const box = (name: RegExp, inside: HTMLElement) => within(inside).getByRole('checkbox', { name }) as HTMLInputElement;
const openList = async () => { fireEvent.click(button('Your subjects')); return screen.findByRole('region', { name: 'Your subjects' }); };
const backHome = async () => { fireEvent.click(button('Back to feed')); await waitFor(() => expect(screen.queryByRole('region', { name: 'Your subjects' })).toBeNull()); };
const type = (label: string, value: string) => fireEvent.input(screen.getByLabelText(label), { target: { value } });
const inFeed = (id: string) => document.querySelector(`main [data-card="${id}"]`) !== null;
const saved = async (store: { settings: () => Promise<Settings | null> }) => (await store.settings())!;
beforeEach(() => setOwnSubjects([]));

/* Choosing subjects */
const toAdd = async () => { fireEvent.click(button('Add a subject', await openList())); return screen.findByRole('region', { name: 'Add a subject' }); };
const inList = (list: HTMLElement) => within(list).queryAllByRole('button', { name: /^Edit / }).map((b) => b.getAttribute('aria-label')!.slice(5));
const edit = async (name: string, list?: HTMLElement) => { fireEvent.click(button(`Edit ${name}`, list ?? await openList())); return screen.findByRole('region', { name: 'Edit subject' }); };
const remove = async (page: HTMLElement) => { fireEvent.click(button('Remove this subject', page)); fireEvent.click(button('Remove', await screen.findByRole('dialog'))); await waitFor(() => expect(screen.queryByRole('region', { name: 'Edit subject' })).toBeNull()); };

test('the list has only your subjects; a ready-made one is added with a tap', async () => {
  const { store } = await start();
  expect(names()).toEqual(['All', 'AI', 'Content']);
  let list = await openList();
  expect(inList(list)).toEqual(['AI', 'Content']);
  fireEvent.click(button('Add a subject', list));
  const page = await screen.findByRole('region', { name: 'Add a subject' });
  expect(within(page).queryByRole('button', { name: 'Add AI' })).toBeNull(); // it is there already
  fireEvent.click(button('Add Programming', page));
  await waitFor(async () => expect((await saved(store)).subjects).toEqual(['ai', 'content', 'programming']));
  list = await screen.findByRole('region', { name: 'Your subjects' });
  await waitFor(() => expect(inList(list)).toEqual(['AI', 'Content', 'Programming']));
  await backHome();
  fireEvent.click(button('Programming', nav()));
  expect(screen.getByRole('heading', { name: 'Start with Python' })).toBeTruthy();
  expect(inFeed(subject('programming').steps[0]!.main[0]!)).toBe(true);
});
test('new subjects are read from YouTube together, when the list is closed', async () => {
  const { asked, store } = await start({ videos: catalogVideos(NOW).filter((v) => v.subject === 'ai' || v.subject === 'content'), youtube: [], prepare: async (s) => { for (const c of [CHANNELS.find((x) => x.name === 'Bro Code')!, CHANNELS.find((x) => x.subjects.includes('ai') && !x.lists)!]) await s.deleteChannelState(c.id); } });
  await waitFor(async () => expect((await store.note()).at).toBe(NOW)); // the first update has ended
  const before = asked.length, read = (s: 'programming' | 'business') => asked.slice(before).some((ids) => ids.includes(subject(s).steps[0]!.main[0]!));
  const list = await openList();
  for (const name of ['Programming', 'Business']) {
    fireEvent.click(button('Add a subject', list));
    fireEvent.click(await screen.findByRole('button', { name: `Add ${name}` }));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Add a subject' })).toBeNull());
  }
  expect(read('programming')).toBe(false);
  await backHome();
  await waitFor(() => expect(read('programming') && read('business')).toBe(true));
});
test('at most 5 subjects; removing one makes room, and its progress comes back with it', async () => {
  const { store } = await start({ settings: { ...settings, subjects: ['ai', 'content', 'programming', 'aiml', 'business'] }, prepare: async (s) => { await s.saveSubject(photoshop); await s.savePath({ subject: 'business', stepId: subject('business').steps[2]!.id, done: ['x'], easy: false }); } });
  let page = await toAdd();
  expect((button('Add Photoshop', page) as HTMLButtonElement).disabled).toBe(true);
  expect(within(page).getByText(/You follow 5 subjects, which is the most/)).toBeTruthy();
  fireEvent.click(button('Back', page));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Add a subject' })).toBeNull());
  const list = screen.getByRole('region', { name: 'Your subjects' });
  await remove(await edit('Business', list));
  expect(await screen.findByText('Business is removed. You can add it again.')).toBeTruthy();
  expect((await saved(store)).subjects).toEqual(['ai', 'content', 'programming', 'aiml']);
  fireEvent.click(button('Add a subject', list));
  page = await screen.findByRole('region', { name: 'Add a subject' });
  expect((button('Add Photoshop', page) as HTMLButtonElement).disabled).toBe(false);
  fireEvent.click(button('Add Business', page));
  await waitFor(() => expect(inList(list)).toContain('Business'));
  await backHome();
  expect(screen.getByRole('button', { name: /^Business, step 3 of 6/ })).toBeTruthy();
});
test('also the last subject can be removed; Home then says what to do', async () => {
  const { store } = await start({ settings: { ...settings, subjects: ['ai'] } });
  await remove(await edit('AI'));
  await waitFor(async () => expect((await saved(store)).subjects).toEqual([]));
  await backHome();
  expect(screen.getByRole('heading', { name: 'Choose what to learn' })).toBeTruthy();
});

/* Changing a ready-made subject */
const rows = (page: HTMLElement) => [...page.querySelectorAll('.lessons.edit b')].map((b) => b.textContent);
const openStep = async (name: string, page: HTMLElement) => { fireEvent.click([...page.querySelectorAll<HTMLElement>('.lessons.edit .open')].find((b) => b.querySelector('b')!.textContent === name)!); return screen.findByRole('region', { name: 'Edit step' }); };
test('the name and the order of the steps', async () => {
  const { store } = await start();
  const page = await edit('AI');
  expect(within(page).queryByRole('button', { name: 'Go back to the original' })).toBeNull();
  type('Name of the subject', 'My AI');
  fireEvent.blur(screen.getByLabelText('Name of the subject'));
  await waitFor(() => expect(names()).toContain('My AI'));
  const [one, two] = rows(page);
  fireEvent.keyDown(button(`Move: ${two}`, page), { key: 'ArrowUp' });
  await waitFor(() => expect(rows(page).slice(0, 2)).toEqual([two, one]));
  await waitFor(async () => expect(await store.edits()).toMatchObject([{ id: 'ai', name: 'My AI', steps: [{ id: 'prompting' }, { id: 'understand' }, {}, {}, {}, {}, {}] }]));
  // The step that was put first is learned now.
  expect(within(page).getByText(/^You are here\./).closest('button')!.querySelector('b')!.textContent).toBe(two);
  fireEvent.click(button('Go back to the original', page));
  fireEvent.click(button('Go back', await screen.findByRole('dialog')));
  await waitFor(async () => expect(await store.edits()).toEqual([]));
  await waitFor(() => expect(rows(page).slice(0, 2)).toEqual([one, two]));
  expect(names()).toContain('AI');
});
test('a step is added, renamed, removed, and brought back', async () => {
  const { store } = await start({ videos: [...catalogVideos(NOW), video({ id: 'cursorvid01', title: 'Cursor in 20 minutes', channelId: CHANNELS[0]!.id, fetchedAt: NOW })] });
  const page = await edit('AI'), count = rows(page).length;
  fireEvent.click(button('Add a step', page));
  type('Name of the step', 'Cursor');
  fireEvent.click(button('Add step', await screen.findByRole('dialog')));
  await waitFor(() => expect(rows(page).at(-1)).toBe('Cursor'));
  let step = await openStep('Prompting', page);
  type('Name of the step', 'cursor');
  fireEvent.blur(screen.getByLabelText('Name of the step'));
  expect(await screen.findByText(/Another one has this name already/)).toBeTruthy();
  type('Name of the step', 'Good prompts');
  fireEvent.click(button('Back to AI', step)); // leaving is enough
  await waitFor(() => expect(rows(page)).toContain('Good prompts'));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Edit step' })).toBeNull());
  step = await openStep('Good prompts', page);
  fireEvent.click(button('Remove this step', step));
  await waitFor(() => expect(rows(page)).toHaveLength(count));
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
  await waitFor(() => expect(rows(page)).toContain('Good prompts'));
  fireEvent.click(button('Remove this step', await openStep('Good prompts', page)));
  fireEvent.click(await screen.findByRole('button', { name: 'Add back: Prompting' }));
  await waitFor(() => expect(rows(page)[1]).toBe('Prompting'));
  await waitFor(async () => expect((await store.edits())[0]!.steps).toHaveLength(count + 1));
});
test('main lessons: one is taken out, one is added from YouTube, and the feed follows', async () => {
  const { store } = await start({ youtube: [{ id: 'mychoice001', title: 'A lesson I like' }] });
  const [first, second] = subject('ai').steps[0]!.main as [string, string];
  const page = await edit('AI'), step = await openStep('Understand AI', page);
  const title = (id: string) => catalogVideos(NOW).find((v) => v.id === id)!.title;
  fireEvent.click(button(`Remove: ${title(first)}`, step));
  await waitFor(() => expect(rows(step)[0]).toBe(title(second)));
  fireEvent.click(button('Add lessons', step));
  const add = await screen.findByRole('region', { name: 'Add lessons' });
  fireEvent.input(within(add).getByRole('searchbox'), { target: { value: 'lesson i like' } });
  fireEvent.click(await within(add).findByRole('button', { name: 'Search YouTube' }));
  fireEvent.click(await within(add).findByRole('button', { name: /A lesson I like/ }));
  expect(await within(add).findByText('Understand AI: 4 lessons')).toBeTruthy();
  fireEvent.click(button('Back to the step', add));
  await waitFor(() => expect(rows(step).at(-1)).toBe('A lesson I like'));
  await waitFor(async () => expect((await store.edits())[0]!.steps![0]!.main).toEqual([...subject('ai').steps[0]!.main]));
  fireEvent.click(button('Back to AI', step));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Edit step' })).toBeNull());
  fireEvent.click(button('Back to subjects', page));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Edit subject' })).toBeNull());
  await backHome();
  expect(inFeed('mychoice001')).toBe(true);
  expect((await store.found()).map((f) => f.id)).toContain('mychoice001');
});
test('a step without main lessons asks for five videos, and the original lessons can come back', async () => {
  await start();
  const step = await openStep('Prompting', await edit('AI')), had = rows(step);
  for (const t of had) { fireEvent.click(button(`Remove: ${t}`, step)); await waitFor(() => expect(rows(step)).not.toContain(t)); }
  expect(within(step).getByText('None chosen. Any 5 finished videos open the next step.')).toBeTruthy();
  fireEvent.click(button('Use the original lessons again', step));
  await waitFor(() => expect(rows(step)).toEqual(had));
});
test('teachers of a ready-made subject: one leaves, a new one comes', async () => {
  const { store } = await start({ youtube: [{ id: 'aiteacher01', title: 'AI tutorial for beginners' }], videos: catalogVideos(NOW) });
  const page = await edit('AI'), ours = CHANNELS.find((c) => c.subjects[0] === 'ai')!;
  fireEvent.click(button('Change teachers', page));
  const list = await screen.findByRole('region', { name: 'Edit teachers' });
  fireEvent.click(box(new RegExp(`^${ours.name}`), list));
  fireEvent.click(button('Find more teachers', list));
  fireEvent.click(await within(list).findByRole('checkbox', { name: /^New channel/ }));
  fireEvent.click(button('Save teachers', list));
  await waitFor(async () => expect(await store.edits()).toEqual([{ id: 'ai', without: [ours.id] }]));
  expect(await store.choices()).toMatchObject([{ id: 'UCnew', choice: 'trusted', subjects: ['ai'] }]);
  expect(await screen.findByText('Your teachers are saved.')).toBeTruthy();
});
test('the steps can be edited from See all steps, and Back returns to the feed', async () => {
  await start();
  fireEvent.click(button('AI', nav()));
  fireEvent.click(button('See all steps'));
  fireEvent.click(button('Edit steps', await screen.findByRole('dialog')));
  const page = await screen.findByRole('region', { name: 'Edit subject' });
  expect(screen.queryByRole('region', { name: 'Your subjects' })).toBeNull();
  fireEvent.click(button('Back to feed', page));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Edit subject' })).toBeNull());
  expect(button('AI', nav()).getAttribute('aria-pressed')).toBe('true');
});

test('Settings shows what you follow and opens the same list', async () => {
  await start();
  fireEvent.click(button('Settings'));
  const page = await screen.findByRole('region', { name: 'Settings' });
  fireEvent.click(button(/^Subjects/, page));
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
  fireEvent.click(button('Add a subject', list));
  fireEvent.click(await screen.findByRole('button', { name: 'Add Business' }));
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
  await toAdd();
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
  expect(within(page).getByText('Most of their new videos fit')).toBeTruthy();
  expect(within(page).getByText(/This is a guess of Chuno, not of YouTube/)).toBeTruthy();
  expect(page.textContent).not.toMatch(/\d+ of \d+ videos/); // YouTube does not want apps to make numbers out of its data
  fireEvent.click(box(/^New channel/, page));
  fireEvent.click(button(/^Language of New channel: English/, page));
  fireEvent.click(button('Continue', page));
  await screen.findByRole('heading', { name: 'Choose the steps' });
  expect((screen.getByRole('radio', { name: /^From easy to hard/ }) as HTMLInputElement).checked).toBe(true);
  fireEvent.click(button('Add Photoshop'));
  await waitFor(async () => expect(await store.subjects()).toMatchObject([{ name: 'Photoshop', teachers: [{ id: 'UCnew', lang: 'hinglish' }], steps: [] }]));
  // Home shows the new subject with its first lessons.
  await waitFor(() => expect(names()).toEqual(['All', 'AI', 'Content', 'Photoshop']));
  await waitFor(() => expect(document.querySelector('.screen')).toBeNull());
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
  expect(await screen.findByText(/Business is there already\. Tap Add next to its name/)).toBeTruthy();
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
  await waitFor(() => expect(screen.getByText(/Photoshop is saved\. Remove another subject, then add it/)).toBeTruthy());
  expect(inList(list)).not.toContain('Photoshop');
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
/** Enough for the step, so the app does not search on its own. */
const enough = () => Array.from({ length: 5 }, (_, i) => lesson(`Photoshop for beginners ${i}`));
test('a video that was opened from Search can be added to a step, a finished one is not', async () => {
  const opened = lesson('Photoshop basics for beginners', { id: 'morebasics1', channelId: 'UCstranger', found: true });
  const { store } = await mine({ videos: [opened, ...enough()], youtube: [{ id: 'morebasics1', title: 'Photoshop basics for beginners' }, { id: 'donebasics1', title: 'Photoshop basics explained' }], prepare: async (s) => { await s.savePath({ subject: 'ai', stepId: 'tools', done: ['donebasics1'], easy: false }); } });
  fireEvent.click(button('Photoshop', nav()));
  fireEvent.click(button('Find more videos for this step'));
  expect(await screen.findByText('1 video is added to Basics.')).toBeTruthy();
  expect((await store.subjects())[0]!.more).toEqual({ easy: ['morebasics1'] });
});
test('more videos for a step cost 1 search and come into the feed', async () => {
  const { searches, store } = await mine({ videos: enough(), youtube: [{ id: 'morebasics1', title: 'Photoshop basics for beginners' }, { id: 'nothing0001', title: 'My holiday' }] });
  fireEvent.click(button('Photoshop', nav()));
  fireEvent.click(button('Find more videos for this step'));
  expect(await screen.findByText('1 video is added to Basics.')).toBeTruthy();
  expect(searches).toHaveLength(1);
  expect(inFeed('morebasics1')).toBe(true);
  expect((await store.subjects())[0]!.more).toEqual({ easy: ['morebasics1'] });
});
test('editing an own subject: name, teachers and steps', async () => {
  const { store } = await mine({ videos: [lesson('Photoshop for beginners'), lesson('Photoshop basics', { channelId: 'UCart', channelTitle: 'Art Teacher', id: 'artteacher1' })] });
  const page = await edit('Photoshop');
  type('Name of the subject', 'Photo editing');
  fireEvent.blur(screen.getByLabelText('Name of the subject'));
  for (const name of ['Photoshop', 'Light']) {
    fireEvent.click(button(name === 'Light' ? 'Add a step' : 'Make my own steps', page));
    type('Name of the step', name);
    fireEvent.click(button('Add step', await screen.findByRole('dialog')));
    await waitFor(() => expect(rows(page)).toContain(name));
  }
  // The place on the screen follows a new name.
  const step = await openStep('Light', page);
  type('Name of the step', 'Light and colour');
  fireEvent.blur(screen.getByLabelText('Name of the step'));
  expect(await screen.findByRole('heading', { name: 'Edit Light and colour' })).toBeTruthy();
  fireEvent.click(button(/^Back to Photo editing/, step));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Edit step' })).toBeNull());
  fireEvent.click(button('Change teachers', page));
  const list = await screen.findByRole('region', { name: 'Edit teachers' });
  expect(within(list).getAllByText('1 video here')).toHaveLength(2); // what each teacher brings
  fireEvent.click(box(/^Art Teacher/, list));
  fireEvent.click(button('Save teachers', list));
  await waitFor(async () => expect(await store.subjects()).toMatchObject([{ id: 'my-1', name: 'Photo editing', teachers: [{ id: 'UCgfx' }], steps: ['Photoshop', 'Light and colour'] }]));
  await waitFor(async () => expect((await store.videos()).some((v) => v.id === 'artteacher1')).toBe(false)); // the videos of a teacher who left go too
  expect(names()).toEqual(['All', 'AI', 'Photo editing']);
});
test('deleting asks first; finished and saved videos stay', async () => {
  const kept = lesson('Photoshop masks', { id: 'savedmasks1' }), gone = lesson('Photoshop basics', { id: 'plainbasic1' });
  const { store } = await mine({ videos: [kept, gone], prepare: async (s) => { await s.save(kept.id, 1); await s.savePath({ subject: 'my-1', stepId: 'easy', done: ['finished001'], easy: false, count: 1 }); await s.saveTopic({ id: 'x', text: 'x', words: 'x', subjects: ['my-1'], addedAt: 1 }); } });
  fireEvent.click(button('Remove this subject', await edit('Photoshop')));
  expect(await store.subjects()).toHaveLength(1);
  fireEvent.click(button('Delete it for good', await screen.findByRole('dialog')));
  await waitFor(async () => expect(await store.subjects()).toEqual([]));
  expect((await saved(store)).subjects).toEqual(['ai']);
  await waitFor(async () => { const v = await store.videos(); expect(v.some((x) => x.id === gone.id)).toBe(false); expect(v.find((x) => x.id === kept.id)).toMatchObject({ subject: 'ai', found: true }); });
  expect((await store.paths()).flatMap((p) => p.done)).toContain('finished001');
  expect((await store.paths()).some((p) => p.subject === 'my-1')).toBe(false);
  expect(await store.topics()).toEqual([]);
});
test('an own subject that is removed waits under Add a subject', async () => {
  const { store } = await mine();
  await remove(await edit('Photoshop'));
  expect(await store.subjects()).toHaveLength(1);
  fireEvent.click(button('Add a subject', screen.getByRole('region', { name: 'Your subjects' })));
  fireEvent.click(await screen.findByRole('button', { name: 'Add Photoshop' }));
  await waitFor(async () => expect((await saved(store)).subjects).toEqual(['ai', 'my-1']));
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
