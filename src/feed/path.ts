import { isReady, subject, VIDEO_LANG } from '../catalog/subjects';
import type { Lang, PathState, Step, SubjectId } from '../types';

/** Finished videos that open the next step of an own subject, because nobody chose main lessons for it. */
export const NEED = 5;
const none = new Set<string>();

export const newPath = (id: SubjectId): PathState => ({ subject: id, stepId: subject(id).steps[0]!.id, done: [], easy: false });

/** The place of the current step. Equal to the number of steps when the path is finished. */
export function stepIndex(p: PathState): number {
  const { steps } = subject(p.subject);
  if (p.stepId === 'end') return steps.length;
  return Math.max(0, steps.findIndex((s) => s.id === p.stepId)); // a step removed in a later version: start again
}
export const currentStep = (p: PathState): Step | undefined => subject(p.subject).steps[stepIndex(p)];

/** The main lessons this person needs. `gone` are lessons that YouTube no longer has, or of a hidden teacher. */
export function mainsFor(step: Step, langs: Lang[], gone: Set<string>): string[] {
  const only = langs.flatMap((lang) => (step.only?.[lang] ? [step.only[lang]] : [])), inLang = step.main.filter((id) => langs.includes(VIDEO_LANG[id]!));
  const main = inLang.length ? inLang : step.main, series = langs.length === 1 ? [...only, main, step.main] : [main, ...only];
  return series.map((ids) => ids.filter((id) => !gone.has(id))).find((ids) => ids.length) ?? [];
}

/** Main lessons still to do in the current step. */
export function remaining(p: PathState, removed: Set<string>, langs: Lang[], gone: Set<string>): string[] {
  const step = currentStep(p);
  return step ? mainsFor(step, langs, gone).filter((id) => !p.done.includes(id) && !removed.has(id)) : [];
}

export function goTo(p: PathState, stepId: string): PathState {
  const { count: _, ...rest } = p;
  return { ...rest, stepId, easy: false };
}
export const nextStepId = (p: PathState): string => subject(p.subject).steps[stepIndex(p) + 1]?.id ?? 'end';

/**
 * Marks a video as finished. The last main lesson opens the next step.
 * In an own subject it is the 5th video that `fits` the step, and the last step stays open.
 */
export function finish(p: PathState, id: string, removed: Set<string>, langs: Lang[], gone: Set<string>, fits = false): { path: PathState; opened: boolean } {
  if (p.done.includes(id)) return { path: p, opened: false };
  const path = { ...p, done: [...p.done, id] }, step = currentStep(p), next = nextStepId(p);
  if (!isReady(p.subject)) {
    if (!fits) return { path, opened: false };
    const count = (p.count ?? 0) + 1;
    return count >= NEED && next !== 'end' ? { path: goTo(path, next), opened: true } : { path: { ...path, count }, opened: false };
  }
  const isMain = step !== undefined && mainsFor(step, langs, none).includes(id);
  if (!isMain || remaining(path, removed, langs, gone).length) return { path, opened: false };
  return { path: goTo(path, next), opened: true };
}
