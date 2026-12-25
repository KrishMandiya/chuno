import { CHANNELS } from '../catalog/channels';
import { subject } from '../catalog/subjects';
import { ADVERT, GADGET, JUNK, NOT_TOPIC, OWN_JUNK, TOPIC } from '../catalog/words';
import type { ReadyId, Video } from '../types';
import { has, isLesson, isSearched } from './place';

export type Verdict = { ok: true } | { ok: false; why: string };

const whole = new Map(CHANNELS.filter((c) => c.whole).map((c) => [c.id, c.subjects[0]]));
const no = (why: string): Verdict => ({ ok: false, why });

export const SHORT_SECONDS = 180;

/** Decides if a video may enter the feed at all. */
export const judge = (v: Video): Verdict => (v.seconds <= SHORT_SECONDS ? no('short') : judgeWords(v));

/** The same check without the length, for Shorts. */
export function judgeWords(v: Video): Verdict {
  if (v.picked) return isLesson(v) ? { ok: true } : no('not a lesson');
  const { near, steps } = subject(v.subject);
  if (near) return has(v, OWN_JUNK) ? no('clickbait') : near.test(v.title) || steps.some((x) => isSearched(v, x)) ? { ok: true } : no('off-topic');
  if (JUNK.test(v.title)) return no('clickbait');
  if (ADVERT.test(v.title)) return no('advert');
  if (steps.some((x) => isSearched(v, x))) return { ok: true };
  if (v.subject === 'content' && GADGET.test(v.title)) return no('gadget');
  if (NOT_TOPIC[v.subject as ReadyId]?.test(v.title)) return no('different meaning');
  if (!isLesson(v)) return no('not a lesson');
  const topic = TOPIC[v.subject as ReadyId];
  if (steps.some((x) => x.own && x.has.test(v.title))) return { ok: true }; // the person asked for exactly these words
  if (whole.get(v.channelId) !== v.subject && !topic.test(v.title) && !topic.test(v.tags.join(' , '))) return no('off-topic');
  return { ok: true };
}
