import { SUBJECTS, subject } from '../catalog/subjects';
import { EASY, HARD, HYPE, OTHER_APP, SKIP } from '../catalog/words';
import type { Video } from '../types';

const chosen = new Map(SUBJECTS.flatMap((s) => s.steps.flatMap((x, k) => [...x.main, ...x.more].map((id) => [id, k] as const))));

/** The step this video belongs to, or -1: then it stays out of the feed. */
export function placeVideo(v: Video): number {
  const byHand = chosen.get(v.id);
  if (byHand !== undefined) return byHand;
  const { steps, oldest } = subject(v.subject);
  if (HYPE.test(v.title) || SKIP.test(v.title)) return -1;
  if (v.subject === 'content' && OTHER_APP.test(v.title)) return -1;
  if (oldest && v.published < oldest) return -1;
  return steps.findIndex((x) => x.has.test(v.title) && !x.not?.test(v.title));
}

/** 0 easy, 1 normal, 2 hard. A guess from the title and length. */
export function level(v: Video): 0 | 1 | 2 {
  if (HARD.test(v.title) || v.seconds > 5400) return 2;
  return EASY.test(v.title) || v.seconds < 720 ? 0 : 1;
}
