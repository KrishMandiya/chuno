import { expect, test } from 'vitest';
import { COURSES, type Course } from '../src/catalog/playlists';
import { courseProgress, fullCourses, lessonsOf, sortCourses } from '../src/courses/build';
import { newPath } from '../src/feed/path';
import type { PathState, Video } from '../src/types';
import { video } from './helpers';

const course = (o: Partial<Course> = {}): Course => ({ id: 'PLtest', name: 'Test', by: 'A', subject: 'ai', step: 'prompting', lang: 'english', ...o });
const [a, b, c] = ['lessona0001', 'lessonb0002', 'lessonc0003'].map((id) => video({ id, found: true })) as [Video, Video, Video];
const known = new Map([a, b, c].map((v) => [v.id, v]));
const list = { id: 'PLtest', ids: [a.id, b.id, 'missing0004', c.id], fetchedAt: 0 };
const path = (o: Partial<PathState> = {}): PathState => ({ ...newPath('ai'), ...o });
const ids = (v: Video[]) => v.map((x) => x.id);

test('lessons are in the order of the teacher, without missing ones', () => expect(ids(lessonsOf(course(), list, known, new Set()))).toEqual([a.id, b.id, c.id]));
test('a list with the newest first is turned around', () => expect(ids(lessonsOf(course({ newestFirst: true }), list, known, new Set()))).toEqual([c.id, b.id, a.id]));
test('skipped and removed lessons are left out', () => {
  expect(ids(lessonsOf(course({ skip: [b.id] }), list, known, new Set()))).toEqual([a.id, c.id]);
  expect(ids(lessonsOf(course(), list, known, new Set([a.id])))).toEqual([b.id, c.id]);
});
test('not loaded yet', () => expect(lessonsOf(course(), undefined, known, new Set())).toEqual([]));
test('progress, and the first lesson that is not done', () => {
  const lessons = [a, b, c];
  expect(courseProgress(lessons, [path()])).toMatchObject({ done: 0, next: a });
  expect(courseProgress(lessons, [path({ done: [a.id, c.id] })])).toMatchObject({ done: 2, next: b });
  expect(courseProgress(lessons, [path({ done: [a.id, b.id, c.id] })])).toEqual({ done: 3, next: undefined });
});
test('order: started, current step, later steps, earlier steps, finished', () => {
  const make = (id: string, step: string, done: number) => ({ course: course({ id, step }), lessons: [a, b, c], done });
  const all = [make('finished', 'prompting', 3), make('earlier', 'understand', 0), make('later', 'claude-code', 0), make('now', 'prompting', 0), make('started', 'code-agents', 1), make('next', 'tools', 0)];
  expect(sortCourses(all, [path({ stepId: 'prompting' })]).map((x) => x.course.id)).toEqual(['started', 'now', 'next', 'later', 'earlier', 'finished']);
});
test('every real course can be sorted', () => expect(sortCourses(COURSES.map((x) => ({ course: x, lessons: [a], done: 0 })), [newPath('ai'), newPath('content')])).toHaveLength(COURSES.length));

const long = (title: string, o: Partial<Video> = {}) => video({ title, seconds: 7200, ...o });
const full = (videos: Video[], o: Partial<Parameters<typeof fullCourses>[0]> = {}) => fullCourses({ videos, paths: [path()], removed: new Set(), langs: ['hinglish', 'english'], ...o }).map((v) => v.title);
test('courses in one video: an hour or more, and really a course', () => {
  expect(full([long('Claude Code full course'), long('LangGraph crash course'), long('Prompting masterclass for beginners'), long('Claude Code full course, short', { seconds: 3599 })]).sort()).toEqual(['Claude Code full course', 'LangGraph crash course', 'Prompting masterclass for beginners']);
});
test.each(['LangChain Models | Tutorial | Video 3', 'Python full course Day 12', 'Claude Code tutorial Part 2', 'Premiere Pro course Class 7', 'AI agents tutorial Lecture 4', 'LangGraph course EP 5'])('one lesson of a series is not a full course: %s', (t) => expect(full([long(t)])).toEqual([]));
test.each(['AI news podcast: the full story', 'AI interview with a founder, complete', 'Claude Code live session full course'])('talks are not courses: %s', (t) => expect(full([long(t)])).toEqual([]));
test('left out: finished, removed, other languages, videos from a search', () => {
  const [x, y, z, w] = [long('AI agents full course A'), long('AI agents full course B'), long('AI agents full course C', { lang: 'english' }), long('AI agents full course D', { found: true })];
  expect(full([x!, y!, z!, w!], { paths: [path({ done: [x!.id] })], removed: new Set([y!.id]), langs: ['hinglish'] })).toEqual([]);
});
test('courses for the current step come first', () => {
  expect(full([long('LangGraph full course'), long('Prompt engineering full course'), long('n8n full course')], { paths: [path({ stepId: 'prompting' })] })).toEqual(['Prompt engineering full course', 'n8n full course', 'LangGraph full course']);
});
