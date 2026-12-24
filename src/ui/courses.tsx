import { useMemo, useState } from 'preact/hooks';
import { COURSES, type Course } from '../catalog/playlists';
import { subject } from '../catalog/subjects';
import { courseProgress, fullCourses, lessonsOf, sortCourses } from '../courses/build';
import { currentStep } from '../feed/path';
import type { SubjectId, Video } from '../types';
import { pathOf, type AppData, type Data } from './data';
import { minutes } from './format';
import { Icon, Picture, Row } from './parts';

const FIRST = 8;
const LANG = { hinglish: 'Hinglish', english: 'English' } as const;

/** The lessons of a course on this phone, and how far a person is. */
export function courseState(data: Data, course: Course) {
  const lessons = lessonsOf(course, data.playlists.get(course.id), data.videos, data.removed);
  return { course, lessons, ...courseProgress(lessons, data.paths) };
}
/** Courses that have lessons, for these subjects and the chosen languages. */
function coursesFor(data: Data, shown: SubjectId[]) {
  const langs = data.settings!.langs;
  return sortCourses(COURSES.filter((c) => shown.includes(c.subject) && langs.includes(c.lang)).map((c) => courseState(data, c)).filter((s) => s.lessons.length > 0), shown.map((id) => pathOf(data, id)));
}
/** The course for a step, if there is one that is not finished. */
export function courseForStep(data: Data, id: SubjectId, step: string | undefined) {
  return coursesFor(data, [id]).find((s) => s.course.step === step && s.done < s.lessons.length);
}

function CourseRow({ data, state, onOpen }: { data: Data; state: ReturnType<typeof courseState>; onOpen: () => void }) {
  const { course, lessons, done, next } = state;
  const now = currentStep(pathOf(data, course.subject))?.id === course.step;
  return (
    <button class="row" onClick={onOpen}>
      <Picture video={next ?? lessons[0]!} />
      <span>
        {now && done < lessons.length && <span class="tag">For your step</span>}
        <span class="title">{course.name}</span>
        <span class="quiet">{`${course.by}, ${LANG[course.lang]}`}</span>
        <span class="quiet">{`${done} of ${lessons.length} lessons done`}</span>
        <Line done={done} all={lessons.length} />
      </span>
    </button>
  );
}
const Line = ({ done, all }: { done: number; all: number }) => <span class="course-bar"><i style={{ width: `${(done / all) * 100}%` }} /></span>;

/** The Courses feed: playlists to follow in order, and whole courses in one video. */
export function Courses({ app, shown, onCourse, onOpen }: { app: AppData; shown: SubjectId[]; onCourse: (id: string) => void; onOpen: (v: Video) => void }) {
  const { data } = app;
  const [all, setAll] = useState(false);
  const list = coursesFor(data, shown);
  const full = useMemo(() => fullCourses({ videos: data.videos.values(), paths: shown.map((id) => pathOf(data, id)), removed: data.removed, langs: data.settings!.langs }), [data.videos, data.paths, data.removed, data.settings, shown.join()]);
  return (
    <div class="courses">
      <h2>Lesson by lesson</h2>
      {list.length ? <div class="feed">{list.map((s) => <CourseRow key={s.course.id} data={data} state={s} onOpen={() => onCourse(s.course.id)} />)}</div>
        : <p class="quiet">Courses appear here after the next update.</p>}
      {full.length > 0 && (
        <>
          <h2>In one long video</h2>
          <div class="feed">
            {full.slice(0, all ? undefined : FIRST).map((v) => <Row key={v.id} video={v} place={data.places.get(v.id)} detail={`${v.channelTitle}, ${minutes(v.seconds)}`} onOpen={() => onOpen(v)} />)}
          </div>
          {!all && full.length > FIRST && <button class="link" onClick={() => setAll(true)}>Show all {full.length} long courses</button>}
        </>
      )}
      <footer><p class="quiet">Videos and pictures from YouTube</p></footer>
    </div>
  );
}

/** One course with all its lessons. */
export function CourseScreen({ app, course, covered, onBack, onOpen }: { app: AppData; course: Course; covered: boolean; onBack: () => void; onOpen: (v: Video) => void }) {
  const { data } = app, { lessons, done, next } = courseState(data, course);
  const isDone = (v: Video) => pathOf(data, v.subject).done.includes(v.id);
  return (
    <section class="screen" aria-label="Course" aria-hidden={covered || undefined} inert={covered}>
      <div class="inner">
        <div class="bar"><button class="back" onClick={onBack}><Icon name="back" />Back to courses</button></div>
        <div class="body">
          <h1>{course.name}</h1>
          <p class="quiet">{`${course.by}, ${LANG[course.lang]}. ${subject(course.subject).name}.`}</p>
          {course.note && <p>{course.note}</p>}
          <Line done={done} all={lessons.length || 1} />
          <p class="quiet">{`${done} of ${lessons.length} lessons done`}</p>
          {next ? <button class="button main wide" onClick={() => onOpen(next)}>{`${done ? 'Continue with' : 'Start'} lesson ${lessons.indexOf(next) + 1}`}</button> : <p><b>You finished this course.</b></p>}
          <ol class="lessons">
            {lessons.map((v, i) => (
              <li key={v.id}>
                <button class={`step ${isDone(v) ? 'past' : v === next ? 'now' : ''}`} onClick={() => onOpen(v)}>
                  <span class="number">{isDone(v) ? <Icon name="tick" /> : i + 1}</span>
                  <span><b>{v.title}</b><span class="quiet">{`${minutes(v.seconds)}${isDone(v) ? ', done' : data.places.has(v.id) ? ', started' : ''}`}</span></span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
