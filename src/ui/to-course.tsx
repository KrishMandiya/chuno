import { useState } from 'preact/hooks';
import type { Video } from '../types';
import type { AppData } from './data';

export const MAX_NAME = 60;
export const lessonCount = (n: number) => (n === 0 ? 'No lessons yet' : `${n} ${n === 1 ? 'lesson' : 'lessons'}`);

/** A name and a button. The name cannot be empty. */
export function CourseName({ label, action, example = 'For example, Python', onMake }: { label: string; action: string; example?: string; onMake: (name: string) => void }) {
  const [name, setName] = useState('');
  return (
    <form class="course-name" onSubmit={(e) => { e.preventDefault(); if (name.trim()) { onMake(name); setName(''); } }}>
      <label class="field">{label}
        <input type="text" maxLength={MAX_NAME} autocomplete="off" enterkeyhint="done" placeholder={example} value={name} onInput={(e) => setName(e.currentTarget.value)} />
      </label>
      <button class="button main wide" disabled={!name.trim()}>{action}</button>
    </form>
  );
}

/** Opens under the buttons of a video, so the player stays free. A tick puts the video in a course. */
export function ToCourse({ app, video }: { app: AppData; video: Video }) {
  const { courses } = app.data;
  const [making, setMaking] = useState(courses.length === 0);
  return (
    <div class="panel large to-course" role="group" aria-label="Your courses">
      <h3>{courses.length ? 'Add to your courses' : 'Make your first course'}</h3>
      {courses.length > 0 && (
        <div class="choices">
          {courses.map((c) => {
            const on = c.ids.includes(video.id);
            return (
              <label key={c.id}>
                <input type="checkbox" checked={on} onChange={() => (on ? app.removeLesson(c.id, video.id) : app.addLessons(c.id, [video]))} />
                <span><b>{c.name}</b> <span class="quiet">{lessonCount(c.ids.length)}</span></span>
              </label>
            );
          })}
        </div>
      )}
      {making ? <CourseName label="Name of the new course" action="Create and add" onMake={(name) => { app.makeCourse(name, [video]); setMaking(false); }} />
        : <button class="link" onClick={() => setMaking(true)}>New course</button>}
    </div>
  );
}
