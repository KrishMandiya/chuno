import { subject, VIDEO_LANG } from '../catalog/subjects';
import type { Lang, PathState, Step, SubjectId } from '../types';

/** Finished videos that open the next step when nobody chose main lessons for a step. */
export const NEED = 5;
const none = new Set<string>();

const finished = new WeakMap<PathState[], Set<string>>();
/** Everything that was finished, in every subject. Made once for each change, because long lists are looked at for every video. */
export function allDone(paths: PathState[]): Set<string> {
  let done = finished.get(paths);
  if (!done) finished.set(paths, done = new Set(paths.flatMap((p) => p.done)));
  return done;
}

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
  if (step.chosen) return step.main.filter((id) => !gone.has(id));
  const only = langs.flatMap((lang) => (step.only?.[lang] ? [step.only[lang]] : [])), inLang = step.main.filter((id) => langs.includes(VIDEO_LANG[id]!));
  const main = inLang.length ? inLang : step.main, series = langs.length === 1 ? [...only, main, step.main] : [main, ...only];
  return series.map((ids) => ids.filter((id) => !gone.has(id))).find((ids) => ids.length) ?? [];
}

/** Main lessons still to do in the current step. */
export function remaining(p: PathState, removed: Set<string>, langs: Lang[], gone: Set<string>): string[] {
  const step = currentStep(p);
  return step ? mainsFor(step, langs, gone).filter((id) => !p.done.includes(id) && !removed.has(id)) : [];
}

/** Takes back Done. A lesson that this video covered is not done any more either. `counted`: it was one of the videos that a step without main lessons counts. */
export function notDone(p: PathState, id: string, counted = false): PathState {
  if (!p.done.includes(id)) return p;
  const { covered = {}, count = 0, ...rest } = p, out = new Set([id, ...Object.keys(covered).filter((x) => covered[x] === id)]);
  const still = Object.entries(covered).filter(([x]) => !out.has(x)), n = count - (counted ? 1 : 0);
  return { ...rest, done: p.done.filter((x) => !out.has(x)), ...(still.length ? { covered: Object.fromEntries(still) } : {}), ...(n > 0 ? { count: n } : {}) };
}

export function goTo(p: PathState, stepId: string): PathState {
  const { count: _, ...rest } = p;
  return { ...rest, stepId, easy: false };
}
/** The first later step that was not passed before the order changed. */
export const nextStep = (p: PathState): Step | undefined => subject(p.subject).steps.slice(stepIndex(p) + 1).find((s) => !p.past?.includes(s.id));
export const nextStepId = (p: PathState): string => nextStep(p)?.id ?? 'end';
/** Is this step behind the person? */
export const isPast = (p: PathState, stepId: string): boolean => p.stepId !== stepId && (p.past?.includes(stepId) || subject(p.subject).steps.findIndex((s) => s.id === stepId) < stepIndex(p));
/** The person chose a step. What comes after it is learned again. */
export function jumpTo(p: PathState, stepId: string): PathState {
  const { past: _, ...rest } = goTo(p, stepId);
  return rest;
}

/**
 * Keeps a person's place after the steps were changed. A step that was put before the current one, and was never passed,
 * is learned now: that is why it was put there. When the current step is gone, the one in its place comes next.
 */
export function keepPlace(p: PathState, before: Step[], after: Step[]): PathState {
  if (p.stepId === 'end' && after.every((s) => before.some((x) => x.id === s.id))) return p;
  const at = p.stepId === 'end' ? before.length : Math.max(0, before.findIndex((s) => s.id === p.stepId));
  const passed = [...new Set([...(p.past ?? []), ...before.slice(0, at).map((s) => s.id)])].filter((id) => after.some((s) => s.id === id));
  const now = after.find((s) => !passed.includes(s.id)), stays = now?.id === p.stepId;
  const { past: _, ...rest } = stays ? p : goTo(p, now?.id ?? 'end');
  const k = now ? after.indexOf(now) : after.length, later = passed.filter((id) => after.findIndex((s) => s.id === id) > k); // the others are simply above it
  return later.length ? { ...rest, past: later } : rest;
}

/**
 * Marks a video as finished. The last main lesson opens the next step.
 * In a step without main lessons it is the 5th video that `fits`, and as the last step it stays open.
 */
export function finish(p: PathState, id: string, removed: Set<string>, langs: Lang[], gone: Set<string>, fits = false): { path: PathState; opened: boolean } {
  if (p.done.includes(id)) return { path: p, opened: false };
  const path = { ...p, done: [...p.done, id] }, step = currentStep(p), next = nextStepId(p);
  if (step && !step.main.length) {
    if (!fits) return { path, opened: false };
    const count = (p.count ?? 0) + 1;
    return count >= NEED && next !== 'end' ? { path: goTo(path, next), opened: true } : { path: { ...path, count }, opened: false };
  }
  const isMain = step !== undefined && mainsFor(step, langs, none).includes(id);
  if (!isMain || remaining(path, removed, langs, gone).length) return { path, opened: false };
  return { path: goTo(path, next), opened: true };
}
