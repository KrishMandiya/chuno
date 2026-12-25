import { isReady, lessonsOfStep, placeByHand, subject } from '../catalog/subjects';
import { EASY, HARD, OTHER_APP, PROMISES, SKIP } from '../catalog/words';
import type { Step, Subject, Video } from '../types';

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

/** The step this video belongs to, or -1: then it stays out of the feed. */
export function placeVideo(v: Video): number {
  const byHand = placeByHand(v.id), { steps, near } = subject(v.subject);
  const put = byHand?.subject === v.subject ? steps.findIndex((x) => x.id === byHand.step) : -1;
  if (put >= 0) return put;
  const searched = steps.findIndex((x) => isSearched(v, x));
  if (searched >= 0) return searched;
  if (isUnwanted(v) || (near && !near.test(v.title))) return -1;
  const fits = steps.flatMap((x, k) => (fitsStep(x, v.title) ? [{ x, k }] : []));
  if (fits.length > 1) fits.sort((a, b) => first(a.x, b.x, v.title) || a.k - b.k);
  return fits[0]?.k ?? -1;
}
/** The person searched for this step, and YouTube answered with this video. */
export const isSearched = (v: Video, x: Step): boolean => x.own === true && x.more.includes(v.id);
const fitsStep = (x: Step, title: string) => x.has.test(title) && !x.not?.test(title);
/** Steps of the person come before ours, and "Layer masks" is more exact than "Layers". Ours keep the order they were made for. */
function first(a: Step, b: Step, title: string): number {
  if (a.own !== b.own) return a.own ? -1 : 1;
  return a.own ? (b.has.score?.(title) ?? 0) - (a.has.score?.(title) ?? 0) : (a.rank ?? 0) - (b.rank ?? 0);
}

/** A video of a step that the person took out, and that fits no other step. */
function isOff(v: Video, { off }: Subject): boolean {
  return off !== undefined && off.some((x) => lessonsOfStep(x).includes(v.id) || fitsStep(x, v.title)) && placeVideo(v) < 0;
}

/** Videos of strangers stay out of the steps, unless they were searched for this one. */
export const mayEnter = (v: Video, step: Step): boolean => !v.found || step.more.includes(v.id);

/** Is this something to learn here? Some subjects only show videos that fit a step. */
export function isLesson(v: Video): boolean {
  const s = subject(v.subject);
  if (isOff(v, s)) return false;
  return v.picked || !s.lessonsOnly || placeVideo(v) >= 0;
}

/** 0 easy, 1 normal, 2 hard. A guess from the title and length. */
export function level(v: Video): 0 | 1 | 2 {
  if (HARD.test(v.title) || v.seconds > 5400) return 2;
  return EASY.test(v.title) || v.seconds < 720 ? 0 : 1;
}
