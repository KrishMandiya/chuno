import { SUBJECTS, subject } from '../catalog/subjects';
import { EASY, HARD, HYPE, OTHER_APP, SKIP } from '../catalog/words';
import type { Video } from '../types';

const chosen = new Map(SUBJECTS.flatMap((s) => s.steps.flatMap((x, k) => [...x.main, ...x.more].map((id) => [id, k] as const))));

/** Money promises, adverts, other languages, other editing apps, and AI news that is too old. */
export function isUnwanted(v: Video): boolean {
  const { oldest } = subject(v.subject);
  return HYPE.test(v.title) || SKIP.test(v.title) || (v.subject === 'content' && OTHER_APP.test(v.title)) || (oldest !== undefined && v.published < oldest);
}

/** The step this video belongs to, or -1: then it stays out of the feed. */
export function placeVideo(v: Video): number {
  const byHand = chosen.get(v.id);
  if (byHand !== undefined) return byHand;
  if (isUnwanted(v)) return -1;
  return subject(v.subject).steps.findIndex((x) => x.has.test(v.title) && !x.not?.test(v.title));
}

/** 0 easy, 1 normal, 2 hard. A guess from the title and length. */
export function level(v: Video): 0 | 1 | 2 {
  if (HARD.test(v.title) || v.seconds > 5400) return 2;
  return EASY.test(v.title) || v.seconds < 720 ? 0 : 1;
}
