import { subject, VIDEO_LANG } from '../catalog/subjects';
import type { Lang, PathState, Step, SubjectId } from '../types';

export const newPath = (id: SubjectId): PathState => ({ subject: id, stepId: subject(id).steps[0]!.id, done: [], easy: false });

/** The place of the current step. Equal to the number of steps when the path is finished. */
export function stepIndex(p: PathState): number {
  const { steps } = subject(p.subject);
  if (p.stepId === 'end') return steps.length;
  return Math.max(0, steps.findIndex((s) => s.id === p.stepId)); // a step removed in a later version: start again
}
export const currentStep = (p: PathState): Step | undefined => subject(p.subject).steps[stepIndex(p)];

/** The main lessons this person needs. `gone` are IDs YouTube no longer gives us. */
export function mainsFor(step: Step, langs: Lang[], gone: Set<string>): string[] {
  const inLang = step.main.filter((id) => langs.includes(VIDEO_LANG[id]!));
  return (inLang.length ? inLang : step.main).filter((id) => !gone.has(id));
}

/** Main lessons still to do in the current step. */
export function remaining(p: PathState, removed: Set<string>, langs: Lang[], gone: Set<string>): string[] {
  const step = currentStep(p);
  return step ? mainsFor(step, langs, gone).filter((id) => !p.done.includes(id) && !removed.has(id)) : [];
}

export const goTo = (p: PathState, stepId: string): PathState => ({ ...p, stepId, easy: false });
export const nextStepId = (p: PathState): string => subject(p.subject).steps[stepIndex(p) + 1]?.id ?? 'end';

/** Marks a video as finished. The last main lesson opens the next step. */
export function finish(p: PathState, id: string, removed: Set<string>, langs: Lang[], gone: Set<string>): { path: PathState; opened: boolean } {
  if (p.done.includes(id)) return { path: p, opened: false };
  const path = { ...p, done: [...p.done, id] };
  const isMain = currentStep(p)?.main.includes(id) ?? false;
  if (!isMain || remaining(path, removed, langs, gone).length) return { path, opened: false };
  return { path: goTo(path, nextStepId(p)), opened: true };
}
