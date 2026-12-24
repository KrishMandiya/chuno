import { useMemo, useState } from 'preact/hooks';
import { COURSES, type Course } from '../catalog/playlists';
import { subject } from '../catalog/subjects';
import { ownLessons } from '../courses/own';
import { courseProgress, fullCourses, lessonsOf, sortCourses } from '../courses/build';
import { currentStep } from '../feed/path';
import type { OwnCourse, SubjectId, Video } from '../types';
import { pathOf, type AppData, type Data } from './data';
import { minutes } from './format';
import { Icon, Picture, Row, Sheet } from './parts';
import { CourseName, lessonCount, MAX_NAME } from './to-course';

const FIRST = 8;
const LANG = { hinglish: 'Hinglish', english: 'English' } as const;

/** The lessons of a course on this phone, and how far a person is. */
export function courseState(data: Data, course: Course) {
  const lessons = lessonsOf(course, data.playlists.get(course.id), data.videos, data.removed);
  return { course, lessons, ...courseProgress(lessons, data.paths) };
}
/** The same for a course the person made. */
export function ownState(data: Data, course: OwnCourse) {
  const { lessons, missing } = ownLessons(course, data.videos);
  return { course, lessons, missing, ...courseProgress(lessons, data.paths) };
}
/** Courses that have lessons, for these subjects and the chosen languages. */
function coursesFor(data: Data, shown: SubjectId[]) {
  const { langs, hidden = [] } = data.settings!;
  return sortCourses(COURSES.filter((c) => !hidden.includes(c.id) && shown.includes(c.subject) && langs.includes(c.lang)).map((c) => courseState(data, c)).filter((s) => s.lessons.length > 0), shown.map((id) => pathOf(data, id)));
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
function OwnRow({ data, course, onOpen }: { data: Data; course: OwnCourse; onOpen: () => void }) {
  const { lessons, done, next } = ownState(data, course);
  const first = next ?? lessons[0];
  return (
    <button class="row" onClick={onOpen}>
      {first ? <Picture video={first} /> : <span class="picture empty"><Icon name="course" /></span>}
      <span>
        <span class="title">{course.name}</span>
        <span class="quiet">{lessons.length ? `${done} of ${lessons.length} lessons done` : lessonCount(course.ids.length)}</span>
        {lessons.length > 0 && <Line done={done} all={lessons.length} />}
      </span>
    </button>
  );
}
/** Courses the person made. Shown for every subject, because they can be about anything. */
function MyCourses({ app, onCourse }: { app: AppData; onCourse: (id: string) => void }) {
  const { data } = app;
  const [making, setMaking] = useState(false);
  return (
    <section class="my-courses" aria-label="My courses">
      <div class="head"><h2>My courses</h2>{data.courses.length > 0 && <button class="tick" onClick={() => setMaking(true)}><Icon name="plus" />New course</button>}</div>
      {data.courses.length ? <div class="feed">{data.courses.map((c) => <OwnRow key={c.id} data={data} course={c} onOpen={() => onCourse(c.id)} />)}</div> : (
        <div class="panel large ask">
          <h3>Make your own course</h3>
          <p class="quiet">Choose the videos and playlists you want to learn from, and put them in your order.</p>
          <button class="button main wide" onClick={() => setMaking(true)}><Icon name="plus" />New course</button>
        </div>
      )}
      {making && (
        <Sheet onClose={() => setMaking(false)}>
          <h2>New course</h2>
          <CourseName label="Name of the course" action="Create course" onMake={(name) => { setMaking(false); onCourse(app.makeCourse(name).id); }} />
          <div class="buttons"><button class="button wide" onClick={() => setMaking(false)}>Cancel</button></div>
        </Sheet>
      )}
    </section>
  );
}
const Line = ({ done, all }: { done: number; all: number }) => <span class="course-bar"><i style={{ width: `${(done / all) * 100}%` }} /></span>;

/** The Courses feed: playlists to follow in order, and whole courses in one video. */
export function Courses({ app, shown, onCourse, onOpen }: { app: AppData; shown: SubjectId[]; onCourse: (id: string) => void; onOpen: (v: Video) => void }) {
  const { data } = app;
  const [all, setAll] = useState(false);
  const list = coursesFor(data, shown);
  const hidden = COURSES.filter((c) => data.settings!.hidden?.includes(c.id) && shown.includes(c.subject)).length;
  const full = useMemo(() => fullCourses({ videos: data.videos.values(), paths: shown.map((id) => pathOf(data, id)), removed: data.removed, langs: data.settings!.langs }), [data.videos, data.paths, data.removed, data.settings, shown.join()]);
  return (
    <div class="courses">
      <MyCourses app={app} onCourse={onCourse} />
      <h2>Suggested courses</h2>
      {list.length ? <div class="feed">{list.map((s) => <CourseRow key={s.course.id} data={data} state={s} onOpen={() => onCourse(s.course.id)} />)}</div>
        : <p class="quiet">{hidden ? 'You have hidden these courses.' : 'Courses appear here after the next update.'}</p>}
      {hidden > 0 && <button class="link" onClick={app.showHidden}>{`Show ${hidden} hidden ${hidden === 1 ? 'course' : 'courses'}`}</button>}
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

interface ScreenProps { app: AppData; covered: boolean; onBack: () => void; onOpen: (v: Video) => void }

const isDone = (data: Data, v: Video) => data.paths.some((p) => p.done.includes(v.id));
function Progress({ done, lessons }: { done: number; lessons: Video[] }) {
  return <><Line done={done} all={lessons.length || 1} /><p class="quiet">{`${done} of ${lessons.length} lessons done`}</p></>;
}
function Continue({ done, lessons, next, onOpen }: { done: number; lessons: Video[]; next: Video | undefined; onOpen: (v: Video) => void }) {
  return next ? <button class="button main wide" onClick={() => onOpen(next)}>{`${done ? 'Continue with' : 'Start'} lesson ${lessons.indexOf(next) + 1}`}</button> : <p class="finished"><b>You finished this course.</b></p>;
}
function Lessons({ data, lessons, next, onOpen }: { data: Data; lessons: Video[]; next: Video | undefined; onOpen: (v: Video) => void }) {
  return (
    <ol class="lessons">
      {lessons.map((v, i) => {
        const done = isDone(data, v);
        return (
          <li key={v.id}>
            <button class={`step ${done ? 'past' : v === next ? 'now' : ''}`} onClick={() => onOpen(v)}>
              <span class="number">{done ? <Icon name="tick" /> : i + 1}</span>
              <span><b>{v.title}</b><span class="quiet">{`${minutes(v.seconds)}${done ? ', done' : data.places.has(v.id) ? ', started' : ''}`}</span></span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/** A suggested course with all its lessons. */
export function CourseScreen({ app, course, covered, onBack, onOpen, onHide }: ScreenProps & { course: Course; onHide: () => void }) {
  const { data } = app, { lessons, done, next } = courseState(data, course);
  return (
    <section class="screen" aria-label="Course" aria-hidden={covered || undefined} inert={covered}>
      <div class="inner">
        <div class="bar"><button class="back" onClick={onBack}><Icon name="back" />Back to courses</button></div>
        <div class="body">
          <h1>{course.name}</h1>
          <p class="quiet">{`${course.by}, ${LANG[course.lang]}. ${subject(course.subject).name}.`}</p>
          {course.note && <p>{course.note}</p>}
          <Progress done={done} lessons={lessons} />
          <Continue done={done} lessons={lessons} next={next} onOpen={onOpen} />
          <Lessons data={data} lessons={lessons} next={next} onOpen={onOpen} />
          <button class="link" onClick={onHide}>Hide this course</button>
        </div>
      </div>
    </section>
  );
}

/** A course the person made. Edit changes its name, its lessons and their order. */
export function OwnCourseScreen({ app, course, covered, onBack, onOpen, onAdd, onRemove, onDelete }: ScreenProps & { course: OwnCourse; onAdd: () => void; onRemove: (id: string) => void; onDelete: () => void }) {
  const { data } = app, { lessons, missing, done, next } = ownState(data, course);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(course.name);
  const [asking, setAsking] = useState(false);
  const saveName = () => { app.renameCourse(course.id, name); if (!name.trim()) setName(course.name); };
  return (
    <section class="screen" aria-label="Course" aria-hidden={covered || undefined} inert={covered}>
      <div class="inner">
        <div class="bar">
          <button class="back" onClick={onBack}><Icon name="back" />Back to courses</button>
          <button class="back" onClick={() => { if (editing) saveName(); else setName(course.name); setEditing(!editing); }}>{editing ? 'Finish editing' : 'Edit'}</button>
        </div>
        {editing ? (
          <div class="body">
            <label class="field">Name of the course
              <input type="text" maxLength={MAX_NAME} autocomplete="off" enterkeyhint="done" value={name} onInput={(e) => setName(e.currentTarget.value)} onBlur={saveName} />
            </label>
            <ol class="lessons edit">
              {course.ids.map((id, i) => {
                const title = data.videos.get(id)?.title ?? 'Video not available';
                return (
                  <li key={id}>
                    <b>{title}</b>
                    <button aria-label={`Move up: ${title}`} disabled={i === 0} onClick={() => app.moveLesson(course.id, id, -1)}><Icon name="up" /></button>
                    <button aria-label={`Move down: ${title}`} disabled={i === course.ids.length - 1} onClick={() => app.moveLesson(course.id, id, 1)}><Icon name="down" /></button>
                    <button aria-label={`Remove: ${title}`} onClick={() => onRemove(id)}><Icon name="cross" /></button>
                  </li>
                );
              })}
            </ol>
            <div class="edit-end">
              {course.ids.length > 1 && <button class="button wide" onClick={() => app.reverseCourse(course.id)}>Turn the order around</button>}
              <button class="button wide delete-text" onClick={() => setAsking(true)}>Delete this course</button>
            </div>
          </div>
        ) : (
          <div class="body">
            <h1>{course.name}</h1>
            {course.ids.length === 0 ? <p class="quiet">No lessons yet. Search for videos, or paste a link to a video or a playlist.</p> : <Progress done={done} lessons={lessons} />}
            {missing.length > 0 && <p class="quiet">{`${missing.length} ${missing.length === 1 ? 'video is' : 'videos are'} not available now.`}</p>}
            {lessons.length > 0 && <Continue done={done} lessons={lessons} next={next} onOpen={onOpen} />}
            <button class={lessons.length ? 'button wide' : 'button main wide'} onClick={onAdd}><Icon name="plus" />Add lessons</button>
            <Lessons data={data} lessons={lessons} next={next} onOpen={onOpen} />
          </div>
        )}
      </div>
      {asking && (
        <Sheet onClose={() => setAsking(false)}>
          <h2>{`Delete ${course.name}?`}</h2>
          <p class="quiet">{`${course.ids.length ? `Its list of ${lessonCount(course.ids.length)} will be gone. ` : ''}Videos you finished stay finished.`}</p>
          <div class="buttons">
            <button class="button" onClick={() => setAsking(false)}>Keep it</button>
            <button class="button delete" onClick={() => { setAsking(false); onDelete(); }}>Delete</button>
          </div>
        </Sheet>
      )}
    </section>
  );
}
