import { subject } from '../catalog/subjects';
import type { SubjectId, Video } from '../types';
import { currentStep } from '../feed/path';
import { isDone, lessonsShown, pathOf, type AppData, type Data, type Opened } from './data';
import { minutes } from './format';
import { Icon, Sheet } from './parts';

/** The main lessons of the step a person is on. The tick can be set and taken off, the name opens the lesson. */
export function StepLessons({ app, id, onOpen, onDone, onNotDone }: { app: AppData; id: SubjectId; onOpen: (v: Video) => void; onDone: (v: Video) => void; onNotDone: (v: Video) => void }) {
  const { data } = app, path = pathOf(data, id), step = currentStep(path);
  if (!step) return null;
  return (
    <ul class="step-lessons" aria-label="Main lessons">
      {lessonsShown(data, step).map((x) => {
        const v = data.videos.get(x), done = isDone(data, x), by = path.covered?.[x];
        if (!v) return <li key={x}><span class="tick-box" /><span class="open quiet">Not loaded yet</span></li>;
        return (
          <li key={x}>
            <button class="tick-box" aria-pressed={done} aria-label={`Mark ${v.title} as ${done ? 'not done' : 'done'}`} onClick={() => (done ? onNotDone(v) : onDone(v))}><i>{done && <Icon name="tick" />}</i></button>
            <button class="open" data-open={x} onClick={() => onOpen(v)}><b>{v.title}</b><span class="quiet">{by ? `Covered by “${data.videos.get(by)?.title ?? 'another video'}”` : `${v.channelTitle}, ${minutes(v.seconds)}`}</span></button>
          </li>
        );
      })}
    </ul>
  );
}

/** Which main lesson does this video cover? A tap decides. */
export function CoverSheet({ data, video, lessons, onCover, onClose }: { data: Data; video: Video; lessons: string[]; onCover: (lesson: string) => void; onClose: () => void }) {
  return (
    <Sheet onClose={onClose}>
      <h2 tabIndex={-1} autofocus>Which lesson does it cover?</h2>
      <p class="quiet">{`Choose the main lesson that you learned from “${video.title}”. It then counts as done.`}</p>
      <ul class="subject-list cover-list">
        {lessons.flatMap((x) => data.videos.get(x) ?? []).map((v) => <li key={v.id}><button class="open" data-cover={v.id} onClick={() => onCover(v.id)}><span><b>{v.title}</b><span class="quiet">{`${v.channelTitle}, ${minutes(v.seconds)}`}</span></span><Icon name="on" /></button></li>)}
      </ul>
      <div class="buttons"><button class="button wide" onClick={onClose}>Cancel</button></div>
    </Sheet>
  );
}

/** A lesson of a step that is over is not done any more. */
export function GoBackSheet({ to, now, onGo, onStay }: { to: string; now: string; onGo: () => void; onStay: () => void }) {
  return (
    <Sheet onClose={onStay}>
      <h2 tabIndex={-1} autofocus>{`Go back to ${to}?`}</h2>
      <p class="quiet">This video is not done any more. It is a main lesson of that step.</p>
      <div class="buttons">
        <button class="button main wide" onClick={onGo}>{`Go back to ${to}`}</button>
        <button class="button wide" onClick={onStay}>{`Stay on ${now}`}</button>
      </div>
    </Sheet>
  );
}
export const stepNow = (d: Data, { subject: id }: Pick<Opened, 'subject'>): string => currentStep(pathOf(d, id))?.name ?? subject(id).name;
