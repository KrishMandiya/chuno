import { CHANNELS } from '../catalog/channels';
import { ADVERT, GADGET, JUNK, NOT_TOPIC, TOPIC } from '../catalog/words';
import type { Video } from '../types';

export type Verdict = { ok: true } | { ok: false; why: string };

const whole = new Set(CHANNELS.filter((c) => c.whole).map((c) => c.id));
const no = (why: string): Verdict => ({ ok: false, why });

export const SHORT_SECONDS = 180;

/** Decides if a video may enter the feed at all. */
export const judge = (v: Video): Verdict => (v.seconds <= SHORT_SECONDS ? no('short') : judgeWords(v));

/** The same check without the length, for Shorts. */
export function judgeWords(v: Video): Verdict {
  if (v.picked) return { ok: true };
  if (JUNK.test(v.title)) return no('clickbait');
  if (ADVERT.test(v.title)) return no('advert');
  if (v.subject === 'content' && GADGET.test(v.title)) return no('gadget');
  if (NOT_TOPIC[v.subject].test(v.title)) return no('different meaning');
  const topic = TOPIC[v.subject];
  if (!whole.has(v.channelId) && !topic.test(v.title) && !topic.test(v.tags.join(' , '))) return no('off-topic');
  return { ok: true };
}
