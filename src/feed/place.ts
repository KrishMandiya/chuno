import { isReady, LESSONS, subject } from '../catalog/subjects';
import { EASY, HARD, OTHER_APP, PROMISES, SKIP } from '../catalog/words';
import type { Step, Video } from '../types';

/** A pattern does not count when the person's own subject is about those words, such as learning Tamil. */
export function has(v: Video, words: RegExp): boolean {
  if (!words.test(v.title)) return false;
  const s = subject(v.subject);
  return isReady(s.id) || ![s, ...s.steps].some((x) => words.test(x.name));
}

/** Money promises, adverts, other languages, other editing apps, and AI news that is too old. */
export function isUnwanted(v: Video): boolean {
  const { id, oldest } = subject(v.subject);
  return has(v, SKIP) || (isReady(id) && PROMISES[id].test(v.title)) || (id === 'content' && OTHER_APP.test(v.title)) || (oldest !== undefined && v.published < oldest);
}

const wordCount = (text: string) => text.split(' ').length;

/** The step this video belongs to, or -1: then it stays out of the feed. */
export function placeVideo(v: Video): number {
  const byHand = LESSONS.get(v.id);
  if (byHand?.subject === v.subject) return byHand.step;
  const { id, steps, near } = subject(v.subject);
  const searched = isReady(id) ? -1 : steps.findIndex((x) => x.more.includes(v.id));
  if (searched >= 0) return searched;
  if (isUnwanted(v) || (near && !near.test(v.title))) return -1;
  const fits = steps.flatMap((x, k) => (x.has.test(v.title) && !x.not?.test(v.title) ? [k] : []));
  if (near) fits.sort((a, b) => wordCount(steps[b]!.name) - wordCount(steps[a]!.name) || a - b); // "Layer masks" is more exact than "Layers"
  return fits[0] ?? -1;
}

/** Videos of strangers stay out of the steps, unless they were searched for this one. */
export const mayEnter = (v: Video, step: Step): boolean => !v.found || step.more.includes(v.id);

/** Some subjects only show videos that fit a step. */
export const isLesson = (v: Video): boolean => v.picked || !subject(v.subject).lessonsOnly || placeVideo(v) >= 0;

/** 0 easy, 1 normal, 2 hard. A guess from the title and length. */
export function level(v: Video): 0 | 1 | 2 {
  if (HARD.test(v.title) || v.seconds > 5400) return 2;
  return EASY.test(v.title) || v.seconds < 720 ? 0 : 1;
}
