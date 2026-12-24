import { subject } from '../catalog/subjects';
import { judge } from '../feed/judge';
import { stepIndex } from '../feed/path';
import { isUnwanted, placeVideo } from '../feed/place';
import { partOf } from '../feed/series';
import { steady } from '../feed/steady';
import type { FeedItem, Lang, PathState, Topic, Video } from '../types';

export const EXPLORE_SIZE = 30;
/** Of every 5 places, 3 are for topics and 2 for our channels. */
const PATTERN = ['topic', 'channel', 'topic', 'channel', 'topic'] as const;
const CHANNEL_GAP = 3;
const DAY = 86_400_000;

export interface ExploreInput {
  videos: Iterable<Video>;
  topics: { topic: Topic; videos: Video[] }[];
  /** One for each subject that is shown. */
  paths: PathState[];
  removed: Set<string>;
  langs: Lang[];
  /** YYYY-MM-DD. The choice stays the same for the whole day. */
  today: string;
  /** Lessons of the suggested courses. */
  inCourse?: Set<string>;
}

/** Newer videos come first more often. */
function age(published: string, today: string): number {
  const days = (Date.parse(today) - Date.parse(published)) / DAY;
  return days < 90 ? 0 : days < 400 ? 0.35 : 0.7;
}

/** The day's mixed feed. */
export function buildExplore({ videos, topics, paths, removed, langs, today, inCourse }: ExploreInput): FeedItem[] {
  const path = new Map(paths.map((p) => [p.subject, p]));
  const sorted = (list: { item: FeedItem; order: number }[]) => list.sort((a, b) => a.order - b.order || (a.item.video.id < b.item.video.id ? -1 : 1)).map((x) => x.item);

  const channel: { item: FeedItem; order: number }[] = [];
  for (const v of videos) {
    const p = path.get(v.subject);
    if (!p || v.found || !langs.includes(v.lang) || !judge(v).ok || (!v.picked && isUnwanted(v))) continue;
    const step = placeVideo(v);
    // Lessons that need the ones before them stay in My steps and Courses, where the order is kept.
    const later = !v.picked && subject(p.subject).lessonsOnly && (inCourse?.has(v.id) || (partOf(v)?.n ?? 0) > 1);
    if (step === stepIndex(p) || later) continue;
    channel.push({ item: { video: v, why: 'channel', stepName: '' }, order: steady(v.id + today) + age(v.published, today) + (step < 0 ? 0.4 : 0) }); // lessons before news and talk
  }
  const fromChannels = sorted(channel);
  const fromTopics = topics.filter(({ topic }) => topic.subjects.some((s) => path.has(s))).map(({ topic, videos: list }) =>
    sorted(list.filter((v) => langs.includes(v.lang)).map((video, i) => ({
      item: { video, why: 'topic', stepName: topic.text },
      order: steady(video.id + today) + i / list.length, // the newest answers of YouTube are at the front
    }))));

  const day: FeedItem[] = [], used = new Set<string>();
  const takeFrom = (queue: FeedItem[]): boolean => {
    const recent = day.slice(-CHANNEL_GAP).map((x) => x.video.channelId);
    for (let i = queue.length - 1; i >= 0; i--) if (used.has(queue[i]!.video.id)) queue.splice(i, 1);
    if (!queue.length) return false;
    const item = queue.splice(Math.max(0, queue.findIndex((x) => !recent.includes(x.video.channelId))), 1)[0]!;
    used.add(item.video.id);
    day.push(item);
    return true;
  };
  let turn = 0;
  const takeTopic = () => {
    for (let i = 0; i < fromTopics.length; i++) {
      const at = (turn + i) % fromTopics.length;
      if (takeFrom(fromTopics[at]!)) { turn = (at + 1) % fromTopics.length; return true; }
    }
    return false;
  };
  const takeChannel = () => takeFrom(fromChannels);
  while (day.length < EXPLORE_SIZE) {
    const first = PATTERN[day.length % PATTERN.length] === 'topic';
    if (!(first ? takeTopic() || takeChannel() : takeChannel() || takeTopic())) break;
  }
  // The day is chosen first. A finished or removed video leaves an empty place, so the feed really ends.
  const done = new Set(paths.flatMap((p) => p.done));
  return day.filter((x) => !done.has(x.video.id) && !removed.has(x.video.id));
}
