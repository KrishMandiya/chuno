import { COURSES, LISTS, type Course, type List } from '../catalog/playlists';
import { subject } from '../catalog/subjects';
import { judge } from '../feed/judge';
import { stepIndex } from '../feed/path';
import { isUnwanted, placeVideo } from '../feed/place';
import type { Playlist } from '../store/db';
import type { Lang, PathState, SubjectId, Video } from '../types';

/** The lessons of a course, first to last. Lessons that YouTube no longer has are left out. */
export function lessonsOf(course: List & Partial<Course>, list: Playlist | undefined, videos: Map<string, Video>, removed: Set<string>): Video[] {
  const lessons = (list?.ids ?? []).flatMap((id) => videos.get(id) ?? []).filter((v) => !removed.has(v.id) && !course.skip?.includes(v.id));
  if (course.numbered) return lessons.sort((a, b) => numberIn(a.title) - numberIn(b.title));
  return course.newestFirst ? lessons.reverse() : lessons;
}
/** The number of a lesson in its title. Titles without one come last. */
const numberIn = (title: string): number => Number(/\d+/.exec(title)?.[0] ?? Infinity);

/** Where a course belongs in one of these subjects. */
export const courseIn = (c: Course, shown: SubjectId[]) => [c, ...(c.also ?? [])].find((x) => shown.includes(x.subject));

/** The lessons of every playlist we read, first to last. */
export const coursesInOrder = (lists: Map<string, Playlist>, videos: Map<string, Video>): string[][] => [...LISTS, ...COURSES].map((c) => lessonsOf(c, lists.get(c.id), videos, new Set()).map((v) => v.id));

/** How many lessons are done, and the first one that is not. */
export function courseProgress(lessons: Video[], paths: PathState[]): { done: number; next: Video | undefined } {
  const done = new Set(paths.flatMap((p) => p.done));
  const left = lessons.filter((v) => !done.has(v.id));
  return { done: lessons.length - left.length, next: left[0] };
}

export interface CourseState { course: Course; lessons: Video[]; done: number }

/** The number of steps from the current one: 0 is now, higher is later. Earlier steps come after all later ones. */
function distance(step: number, path: PathState | undefined): number {
  if (!path) return 99;
  const away = step - stepIndex(path);
  return away >= 0 ? away : 20 - away;
}

/** Courses in progress first, then the current step, later steps, earlier steps, and finished courses. */
export function sortCourses<T extends CourseState>(list: T[], paths: PathState[]): T[] {
  const rank = ({ course, lessons, done }: T) => {
    if (lessons.length && done >= lessons.length) return 1000;
    if (done) return -1;
    const at = courseIn(course, paths.map((p) => p.subject)) ?? course;
    return distance(subject(at.subject).steps.findIndex((s) => s.id === at.step), paths.find((p) => p.subject === at.subject));
  };
  return [...list].sort((a, b) => rank(a) - rank(b));
}

const HOUR = 3600;
const COURSE = /course|tutorial|master ?class|one ?shot|roadmap|for beginners|beginner to|bootcamp|complete guide/i;
/** One lesson of a series, or a talk. */
const NOT_COURSE = /\b(?:video|part|day|class|lecture|lesson|ep|episode|chapter|phase|module)\s*[-#:]?\s*\d|podcast|interview|\blive\b|q\s?&\s?a|webinar|news/i;

export interface FullCoursesInput { videos: Iterable<Video>; paths: PathState[]; removed: Set<string>; langs: Lang[] }

/** Whole courses in one long video from our channels. */
export function fullCourses({ videos, paths, removed, langs }: FullCoursesInput): Video[] {
  const path = new Map(paths.map((p) => [p.subject, p]));
  const found: { v: Video; order: number }[] = [];
  for (const v of videos) {
    const p = path.get(v.subject);
    if (!p || v.seconds < HOUR || v.found || removed.has(v.id) || p.done.includes(v.id) || !langs.includes(v.lang)) continue;
    if (!COURSE.test(v.title) || NOT_COURSE.test(v.title) || !judge(v).ok || (!v.picked && isUnwanted(v))) continue;
    const step = placeVideo(v);
    if (step >= 0) found.push({ v, order: distance(step, p) });
  }
  return found.sort((a, b) => a.order - b.order || (a.v.published < b.v.published ? 1 : -1)).map((x) => x.v);
}
