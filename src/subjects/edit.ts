import { isReady, lessonsOfStep, setOwnSubjects, SUBJECTS } from '../catalog/subjects';
import { titlesFor } from '../search/words';
import type { OwnSubject, Step, StepEdit, Subject, SubjectEdit, SubjectId } from '../types';
import { MAX_STEPS as MAX_OWN, toSubject } from './own';

export const MAX_STEPS = 12;
const original = (id: SubjectId): Subject => SUBJECTS.find((s) => s.id === id)!;
const isNew = (id: string) => id.startsWith('new-');

function toStep(e: StepEdit, base: Subject): Step[] {
  if (isNew(e.id)) return [{ id: e.id, name: e.name!, main: e.main ?? [], more: e.more ?? [], own: true, ...(e.main ? { chosen: true } : {}), has: titlesFor(e.name!) }];
  const rank = base.steps.findIndex((s) => s.id === e.id), old = base.steps[rank];
  if (!old) return []; // a later version has no such step
  const named = { ...old, rank, name: e.name ?? old.name };
  if (!e.main) return [named];
  const { only: _, ...rest } = named;
  return [{ ...rest, main: e.main, chosen: true, more: lessonsOfStep(old).filter((id) => !e.main!.includes(id)) }]; // ours stay as extra videos
}

/** A ready-made subject as the person changed it. */
export function applyEdit(e: SubjectEdit): Subject {
  const base = original(e.id), steps = e.steps?.flatMap((s) => toStep(s, base)) ?? [];
  if (!steps.length) return { ...base, name: e.name ?? base.name };
  const off = base.steps.filter((s) => !steps.some((x) => x.id === s.id));
  return { ...base, name: e.name ?? base.name, steps, ...(off.length ? { off } : {}) };
}

export const allChanged = (mine: OwnSubject[], edits: SubjectEdit[]): Subject[] => [...mine.map(toSubject), ...edits.map(applyEdit)];
/** Tells the catalog about everything the person made or changed. Only the screens and a restored backup do this. */
export const knowSubjects = (mine: OwnSubject[], edits: SubjectEdit[]): void => setOwnSubjects(allChanged(mine, edits));

/** Nothing is different from the original any more. */
export const isOriginal = (e: SubjectEdit): boolean => !e.name && !e.steps && !e.without?.length;

/* Changing the steps. Own and ready-made subjects are changed in the same way; only how it is kept differs. */

export const maxSteps = (id: SubjectId): number => (isReady(id) ? MAX_STEPS : MAX_OWN);

/** What the person has now. Exactly one of the two. */
export interface Shape { own?: OwnSubject; edit?: SubjectEdit }
export type StepChange =
  | { move: string; to: number }
  | { add: string }
  | { remove: string }
  | { back: string } // a ready-made step that was taken out
  | { rename: string; name: string }
  | { lessons: string; main: string[] | undefined } // undefined: the original ones
  | { more: string; ids: string[] };

const moved = <T,>(list: T[], from: number, to: number): T[] => (from < 0 || to < 0 || to >= list.length ? list : list.toSpliced(from, 1).toSpliced(to, 0, list[from]!));
const cleanName = (name: string) => name.trim().replace(/\s+/g, ' ').slice(0, 60);

/** The ID a step gets in this subject, so that its place can follow a new name. */
export function changeSteps(shape: Shape, change: StepChange, newId: string): { shape: Shape; renamed?: { from: string; to: string } } {
  return shape.own ? changeOwn(shape.own, change) : { shape: { edit: changeEdit(shape.edit!, change, newId) } };
}

function changeOwn(o: OwnSubject, c: StepChange): { shape: Shape; renamed?: { from: string; to: string } } {
  const steps = [...o.steps], at = (id: string) => steps.findIndex((s) => s.toLowerCase() === id);
  const same = { shape: { own: o } }, put = (next: Partial<OwnSubject>) => ({ shape: { own: { ...o, ...next } } });
  const without = (rec: Record<string, string[]> | undefined, id: string) => Object.fromEntries(Object.entries(rec ?? {}).filter(([k]) => k !== id));
  if ('move' in c) return put({ steps: moved(steps, at(c.move), c.to) });
  if ('add' in c) { const name = cleanName(c.add); return !name || at(name.toLowerCase()) >= 0 || steps.length >= MAX_OWN ? same : put({ steps: [...steps, name] }); }
  if ('remove' in c) return at(c.remove) < 0 ? same : put({ steps: steps.toSpliced(at(c.remove), 1), mains: without(o.mains, c.remove), more: without(o.more, c.remove) });
  if ('rename' in c) {
    const name = cleanName(c.name), to = name.toLowerCase(), k = at(c.rename);
    if (!name || k < 0 || (to !== c.rename && at(to) >= 0)) return same;
    const carry = (rec: Record<string, string[]> | undefined) => (rec ? Object.fromEntries(Object.entries(rec).map(([id, ids]) => [id === c.rename ? to : id, ids])) : undefined);
    // What was searched for the old name does not belong to a new one.
    const mains = carry(o.mains), more = to === c.rename ? o.more : o.more && without(o.more, c.rename);
    return { ...put({ steps: steps.with(k, name), ...(mains ? { mains } : {}), ...(more ? { more } : {}) }), renamed: { from: c.rename, to } };
  }
  if ('lessons' in c) return put({ mains: c.main?.length ? { ...o.mains, [c.lessons]: c.main } : without(o.mains, c.lessons) });
  if ('more' in c) return put({ more: { ...o.more, [c.more]: c.ids } });
  return same;
}

function changeEdit(e: SubjectEdit, c: StepChange, newId: string): SubjectEdit {
  const base = original(e.id), steps = e.steps ?? base.steps.map((s): StepEdit => ({ id: s.id })), at = (id: string) => steps.findIndex((s) => s.id === id);
  const put = (next: StepEdit[]): SubjectEdit => {
    const { steps: _, ...rest } = e;
    const plain = next.length === base.steps.length && next.every((s, k) => s.id === base.steps[k]!.id && !s.name && !s.main);
    return plain ? rest : { ...rest, steps: next }; // the same as the original again
  };
  const set = (id: string, more: Partial<StepEdit>) => put(steps.map((s) => {
    if (s.id !== id) return s;
    return Object.fromEntries(Object.entries({ ...s, ...more }).filter(([, v]) => v !== undefined)) as unknown as StepEdit;
  }));
  const nameOf = (s: StepEdit) => (s.name ?? base.steps.find((x) => x.id === s.id)?.name ?? '').toLowerCase();
  if ('move' in c) return put(moved(steps, at(c.move), c.to));
  if ('add' in c) { const name = cleanName(c.add); return !name || steps.length >= MAX_STEPS || steps.some((s) => nameOf(s) === name.toLowerCase()) ? e : put([...steps, { id: newId, name }]); }
  if ('remove' in c) return steps.length < 2 ? e : put(steps.filter((s) => s.id !== c.remove));
  if ('back' in c) {
    if (at(c.back) >= 0 || !base.steps.some((s) => s.id === c.back)) return e;
    // Behind the last of the steps that came before it.
    const before = base.steps.slice(0, base.steps.findIndex((s) => s.id === c.back)).map((s) => s.id);
    return put(steps.toSpliced(Math.max(-1, ...before.map(at)) + 1, 0, { id: c.back }));
  }
  if ('rename' in c) {
    const name = cleanName(c.name), ours = base.steps.find((s) => s.id === c.rename)?.name;
    const step = steps[at(c.rename)], other = step !== undefined && nameOf(step) !== name.toLowerCase();
    return !name || steps.some((s) => s.id !== c.rename && nameOf(s) === name.toLowerCase()) ? e : set(c.rename, { name: name === ours ? undefined : name, ...(other ? { more: undefined } : {}) });
  }
  if ('lessons' in c) return set(c.lessons, { main: isNew(c.lessons) && !c.main?.length ? undefined : c.main });
  return set(c.more, { more: c.ids });
}

/** The ready-made steps that are not in the person's list. */
export const removedSteps = (e: SubjectEdit | undefined): Step[] => (e?.steps && isReady(e.id) ? original(e.id).steps.filter((s) => !e.steps!.some((x) => x.id === s.id)) : []);
export const originalName = (id: SubjectId): string => original(id).name;
