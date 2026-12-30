import { fireEvent } from '@testing-library/preact';
import { expect, test } from 'vitest';
import { PRACTICE } from '../src/catalog/practice';
import { subject } from '../src/catalog/subjects';
import type { Store } from '../src/store/db';
import { button, NOW, screen, settings, start, waitFor, within } from './app-helpers';

const [one, two] = subject('ai').steps as [ReturnType<typeof subject>['steps'][0], ReturnType<typeof subject>['steps'][0]];
const ai = () => fireEvent.click(button('AI', screen.getByRole('navigation', { name: 'Subjects' })));
const onTwo = (s: Store) => s.savePath({ subject: 'ai', stepId: two.id, done: [...one.main], easy: false });
const openPractice = async () => { fireEvent.click(button(/^Practice/)); return screen.findByRole('region', { name: 'Practice' }); };

test('the panel of a step has its task, and a tick keeps the day', async () => {
  const { store } = await start();
  ai();
  expect(screen.getByText(PRACTICE.understand!)).toBeTruthy();
  const tick = () => button(/^Mark the practice/);
  fireEvent.click(tick());
  expect(tick().getAttribute('aria-pressed')).toBe('true');
  await waitFor(async () => expect(await store.practice()).toEqual([{ id: 'ai|understand', doneAt: NOW, when: NOW }]));
  expect((await store.paths()).flatMap((p) => p.done)).toEqual([]); // it does not count for the step
  fireEvent.click(tick());
  await waitFor(async () => expect(await store.practice()).toEqual([{ id: 'ai|understand', when: NOW }]));
});
test('Practice shows this step and the earlier ones', async () => {
  await start({ prepare: onTwo });
  ai();
  const page = await openPractice();
  expect(within(page).getAllByRole('heading').map((h) => h.textContent)).toEqual(['Practice', 'This step', 'Earlier steps']);
  expect([...page.querySelectorAll('li b')].map((b) => b.textContent)).toEqual([two.name, one.name]);
  fireEvent.click(button('Back to feed', page));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Practice' })).toBeNull());
});
test('a task can be written anew, and ours can come back', async () => {
  const { store } = await start();
  ai();
  const page = await openPractice();
  fireEvent.click(button(`Change the task for ${one.name}`, page));
  const field = within(page).getByLabelText(`Task for ${one.name}`) as HTMLTextAreaElement;
  expect(field.value).toBe(PRACTICE.understand);
  fireEvent.input(field, { target: { value: 'Teach my sister' } });
  fireEvent.click(button('Save task', page));
  expect(within(page).getByText('Teach my sister')).toBeTruthy();
  await waitFor(async () => expect((await store.practice())[0]).toMatchObject({ text: 'Teach my sister' }));
  fireEvent.click(button(`Change the task for ${one.name}`, page));
  fireEvent.click(button('Use the original task', page));
  expect(within(page).getByText(PRACTICE.understand!)).toBeTruthy();
});
test('when a step is finished, its open task is named', async () => {
  await start({ prepare: (s) => s.savePath({ subject: 'ai', stepId: one.id, done: one.main.slice(1), easy: false }) });
  fireEvent.click(button('Done', document.querySelector<HTMLElement>(`[data-card="${one.main[0]}"]`)!));
  const sheet = await screen.findByRole('dialog');
  expect(within(sheet).getByText(PRACTICE.understand!)).toBeTruthy();
  fireEvent.click(button('Practise first', sheet));
  expect(await screen.findByRole('region', { name: 'Practice' })).toBeTruthy();
  expect(screen.queryByRole('dialog')).toBeNull();
});
test('a step of an own subject has a general task, which follows a new name of the step', async () => {
  const { store } = await start({ settings: { ...settings, subjects: ['ai', 'my-1'] }, prepare: async (s) => { await s.saveSubject({ id: 'my-1', name: 'Cooking', teachers: [], steps: ['Knife skills'], madeAt: 1 }); await s.savePractice({ id: 'my-1|knife skills', text: 'Cut an onion', when: 1 }); } });
  fireEvent.click(button('Cooking', screen.getByRole('navigation', { name: 'Subjects' })));
  expect(screen.getByText('Cut an onion')).toBeTruthy();
  fireEvent.click(button('See all steps'));
  fireEvent.click(button('Edit steps', await screen.findByRole('dialog')));
  fireEvent.click(await screen.findByRole('button', { name: /Knife skills/ }));
  const field = await screen.findByLabelText('Name of the step');
  fireEvent.input(field, { target: { value: 'Knives' } });
  fireEvent.blur(field);
  await waitFor(async () => expect(await store.practice()).toEqual([{ id: 'my-1|knives', text: 'Cut an onion', when: 1 }]));
});
