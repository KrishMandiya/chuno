import { isReady } from '../catalog/subjects';
import { ADVERT, JUNK, OWN_JUNK, PROMISES, SKIP } from '../catalog/words';
import { isAbout, repeatsItself } from '../search/words';
import { searchWords, type SearchOptions } from '../search/youtube';
import type { Store } from '../store/db';
import type { Lang, SubjectId, Topic, Video } from '../types';
import { YouTubeError, type Problem } from '../youtube/client';
import { pacificDate } from '../youtube/usage';

export const MAX_TOPICS = 10; // each uses 1 search a day
const MAX_VIDEOS = 150;
const DAY = 86_400_000;
const KEEP = 25 * DAY;
/** The search looks at another period each day, so that it brings different videos: all time, a month, a year. */
const PERIODS = [undefined, 30, 365];

const tidy = (text: string) => text.trim().replace(/\s+/g, ' ');
export const topicId = (words: string) => tidy(words).toLowerCase();
export const makeTopic = (text: string, words: string, subjects: SubjectId[], now: number): Topic => ({ id: topicId(words), text: tidy(text), words: tidy(words), subjects, addedAt: now });

/** YouTube's answers are wide. Only videos that really are about the topic may enter Explore. */
function fits(v: Video, topic: Topic): boolean {
  const { title } = v, about = topic.subjects[0]!;
  const bad = isReady(about) ? [JUNK, ADVERT, PROMISES[about], SKIP] : [OWN_JUNK, SKIP];
  if (bad.some((words) => words.test(title) && !words.test(topic.text))) return false; // someone who wants to learn "how to roast" gets it
  if ((title.match(/#/g) ?? []).length > 3) return false;
  return isAbout(v, topic.text) && !repeatsItself(v);
}

export const isDue = (topics: Topic[], have: { id: string; date: string }[], today: string) => topics.filter((t) => have.find((h) => h.id === t.id)?.date !== today);

/** Searches once a day for every topic. Returns the first problem, or null. The other topics still get their videos. */
export async function updateTopics(o: SearchOptions & { store: Pick<Store, 'topics' | 'topicVideos' | 'saveTopicVideos'> }, langs: Lang[]): Promise<Problem | null> {
  const now = o.now(), today = pacificDate(now);
  const before = await o.store.topicVideos();
  const problems = await Promise.all(isDue(await o.store.topics(), before, today).map(async (topic): Promise<Problem | null> => {
    const old = before.find((b) => b.id === topic.id);
    const days = old && PERIODS[Math.floor(Date.parse(today) / DAY) % PERIODS.length];
    try {
      const fresh = (await searchWords(o, topic.words, topic.subjects[0]!, langs, days)).filter((v) => fits(v, topic));
      const has = new Set(fresh.map((v) => v.id));
      const kept = (old?.videos ?? []).filter((v) => !has.has(v.id) && now - v.fetchedAt < KEEP);
      await o.store.saveTopicVideos({ id: topic.id, date: today, videos: [...fresh, ...kept].slice(0, MAX_VIDEOS) });
      return null;
    } catch (e) {
      if (e instanceof YouTubeError) return e.problem;
      throw e;
    }
  }));
  return problems.find((p) => p !== null) ?? null;
}
