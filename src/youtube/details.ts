import { CHANNELS } from '../catalog/channels';
import { LESSONS } from '../catalog/subjects';
import type { Lang, SubjectId, Video } from '../types';
import { readChapters } from './chapters';

const channels = new Map<string, Teaches>(CHANNELS.map((c) => [c.id, c]));
interface Teaches { subjects: SubjectId[]; lang: Lang }

/** PT1H2M3S as seconds. */
export function seconds(iso: string | undefined): number {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(iso ?? '');
  return m ? Number(m[1] ?? 0) * 86_400 + Number(m[2] ?? 0) * 3600 + Number(m[3] ?? 0) * 60 + Number(m[4] ?? 0) : 0;
}

/** One video in an answer from `videos.list`. */
export interface Details {
  id: string;
  snippet: { title: string; description?: string; tags?: string[]; channelId: string; channelTitle: string; publishedAt: string; liveBroadcastContent?: string; defaultAudioLanguage?: string };
  contentDetails?: { duration?: string };
  status?: { privacyStatus?: string; embeddable?: boolean; madeForKids?: boolean };
}

/** Hindi letters, "in Hindi", or Hindi words in English letters. */
const HINGLISH = /\p{Script=Devanagari}|\bin hindi\b|[([|]\s*hindi\b|\bhinglish\b|\bkaise\b|\bkya (?:hai|hain|hota)\b|\bsikh(?:e|en|o|iye)\b|\bseekh\w*|\bkarein\b/iu;
/** YouTube's own language for the video when it has one, and otherwise the title. */
export const langOf = (d: Details): Lang => (/^hi\b/i.test(d.snippet.defaultAudioLanguage ?? '') || HINGLISH.test(d.snippet.title) ? 'hinglish' : 'english');

/**
 * Null when the video cannot be used in the app. `found` is what is known about a video
 * from a search; chosen lessons, our own channels and trusted ones go before it. A teacher can have more
 * subjects: `withChannels` finds the right one when the video is shown.
 */
export function toVideo(d: Details, now: number, found?: { subject: SubjectId; lang: Lang }, teachers?: Map<string, Teaches>): Video | null {
  const length = seconds(d.contentDetails?.duration);
  const live = d.snippet.liveBroadcastContent;
  if (!length || d.status?.privacyStatus !== 'public' || d.status.embeddable === false || (live && live !== 'none')) return null;
  const byHand = LESSONS.get(d.id);
  const teacher = teachers?.get(d.snippet.channelId) ?? channels.get(d.snippet.channelId);
  const ours: { subject: SubjectId; lang: Lang } | undefined = byHand ?? (teacher && { subject: teacher.subjects[0]!, lang: teacher.lang });
  const about = ours ?? found;
  if (!about) return null;
  return {
    id: d.id, title: d.snippet.title, tags: (d.snippet.tags ?? []).slice(0, 12), channelId: d.snippet.channelId, channelTitle: d.snippet.channelTitle,
    seconds: length, published: d.snippet.publishedAt.slice(0, 10), subject: about.subject, lang: about.lang, picked: byHand !== undefined, fetchedAt: now,
    chapters: readChapters(d.snippet.description, length), ...(ours ? {} : { found: true }), ...(d.status.madeForKids ? { kids: true } : {}),
  };
}
