import { CHANNELS } from '../catalog/channels';
import { isChosen, isKnown, isReady, placeByHand, searchedFor, subject } from '../catalog/subjects';
import { isTopic } from '../search/words';
import type { ChannelChoice, Lang, OwnSubject, SubjectEdit, SubjectId, Video } from '../types';
import { placeVideo } from './place';

/** Each of them is read twice a day. */
export const MAX_TRUSTED = 30;

export interface Teacher {
  id: string;
  /** Ready-made subjects first, in the order of the catalog. */
  subjects: SubjectId[];
  lang: Lang;
  /** Only the courses are read, not the newest videos. */
  lists: boolean;
}

/** Did the person take this teacher out of this subject? */
export const isWithout = (edits: SubjectEdit[], s: SubjectId, channel: string): boolean => edits.some((e) => e.id === s && e.without?.includes(channel));

/** Everybody who brings videos into the feeds of these subjects. Hidden channels do not. */
export function teachersOf(followed: SubjectId[], choices: ChannelChoice[], own: OwnSubject[], edits: SubjectEdit[] = []): Map<string, Teacher> {
  const all = new Map<string, Teacher>();
  const isFollowed = (s: SubjectId) => followed.includes(s);
  const add = (id: string, lang: Lang, subjects: SubjectId[], lists = false) => {
    const before = all.get(id);
    all.set(id, { id, lang: before?.lang ?? lang, subjects: [...new Set([...(before?.subjects ?? []), ...subjects])], lists: lists || (before?.lists === true && !subjects.some(isFollowed)) });
  };
  for (const c of CHANNELS) add(c.id, c.lang, c.subjects.filter((s) => !isWithout(edits, s, c.id)), c.lists);
  for (const s of own) for (const t of s.teachers) add(t.id, t.lang, [s.id]);
  for (const c of choices) if (c.choice === 'trusted') add(c.id, c.lang, c.subjects);
  const hidden = new Set(choices.filter((c) => c.choice === 'hidden').map((c) => c.id));
  return new Map([...all].filter(([id, t]) => !hidden.has(id) && t.subjects.some(isFollowed)));
}

/**
 * The first followed subject of the teacher in which the title is a lesson. A lesson of a subject that is not followed
 * goes there, so it stays out of the others. What fits nothing goes to the main subject of the teacher.
 */
function homeOf(v: Video, subjects: SubjectId[], followed: SubjectId[]): SubjectId {
  const main = subjects.find(isReady), mine = subjects.filter((s) => followed.includes(s));
  if (subjects.length === 1) return subjects[0]!;
  const fits = (s: SubjectId) => placeVideo({ ...v, subject: s }) >= 0;
  return mine.find((s) => (isReady(s) ? fits(s) : subject(s).near!.test(v.title)))
    ?? subjects.find((s) => isReady(s) && !followed.includes(s) && fits(s))
    ?? mine.find((s) => isReady(s) && isTopic(s, v.title))
    ?? main ?? mine[0]!;
}

/** Puts every video in its subject. This is decided again each time, because subjects, teachers and steps can change. */
export function withChannels(videos: Video[], choices: ChannelChoice[], followed: SubjectId[], own: OwnSubject[] = [], edits: SubjectEdit[] = []): Video[] {
  const teachers = teachersOf(followed, choices, own, edits);
  return videos.map((v) => {
    const byHand = placeByHand(v.id), teacher = teachers.get(v.channelId), asked = searchedFor(v.id), wanted = asked && followed.includes(asked) ? asked : undefined;
    const is = byHand ? { subject: byHand.subject, lang: byHand.lang ?? teacher?.lang ?? v.lang, picked: true }
      : teacher ? { subject: wanted ?? homeOf(v, teacher.subjects, followed), lang: teacher.lang, picked: false }
      : { subject: wanted ?? (isKnown(v.subject) ? v.subject : followed[0] ?? 'ai'), lang: v.lang, picked: false };
    const found = !(byHand && !isChosen(v.id)) && !teacher && v.found; // still a stranger when the person takes the lesson out again
    if (v.subject === is.subject && v.lang === is.lang && v.picked === is.picked && Boolean(v.found) === Boolean(found)) return v;
    const { found: _, ...rest } = v;
    return { ...rest, ...is, ...(found ? { found } : {}) };
  });
}

/** Videos that no feed may show: refused one by one, from a hidden channel, or from a teacher who was taken out of their subject. */
export function offFeed(refused: Set<string>, choices: ChannelChoice[], lists: Iterable<Video>[], edits: SubjectEdit[] = []): Set<string> {
  const hidden = new Set(choices.filter((c) => c.choice === 'hidden').map((c) => c.id)), some = edits.filter((e) => e.without?.length);
  if (!hidden.size && !some.length) return refused;
  const off = new Set(refused);
  for (const list of lists) for (const v of list) if (hidden.has(v.channelId) || (isWithout(some, v.subject, v.channelId) && !isChosen(v.id))) off.add(v.id);
  return off;
}
