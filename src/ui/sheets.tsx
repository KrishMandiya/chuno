import { subject } from '../catalog/subjects';
import { currentStep, isPast, stepIndex } from '../feed/path';
import { buildFeed } from '../feed/build';
import { focusOf } from '../subjects/followed';
import type { Place, SubjectId, Video } from '../types';
import { lessonsShown, pathOf, practiceOf, progress, unfinished, type AppData, type Data, type Opened } from './data';
import { minutes } from './format';
import { Icon, Row, Sheet } from './parts';

/** All steps of a subject. Tapping one moves there. */
export function StepsSheet({ app, id, onClose, onEdit, onToast }: { app: AppData; id: SubjectId; onClose: () => void; onEdit: () => void; onToast: (text: string) => void }) {
  const s = subject(id), path = pathOf(app.data, id), at = stepIndex(path);
  return (
    <Sheet onClose={onClose}>
      <h2>{s.name} steps</h2>
      <p class="quiet">Tap a step to move there.</p>
      {s.steps.map((step, k) => {
        const mains = lessonsShown(app.data, step), past = isPast(path, step.id);
        const done = mains.filter((x) => path.done.includes(x)).length, here = progress(app.data, id);
        const count = step.main.length ? `${done} of ${mains.length} main lessons done` : k === at ? `${here.done} of ${here.all} videos finished` : '';
        return (
          <button key={step.id} class={`step ${k === at ? 'now' : past ? 'past' : ''}`} onClick={() => { app.jump(id, step.id); onClose(); onToast(`You are now on ${step.name}.`); }}>
            <span class="number">{past ? <Icon name="tick" /> : k + 1}</span>
            <span><b>{step.name}</b><span class="quiet">{`${k === at ? 'You are here, ' : ''}${count}`}</span></span>
          </button>
        );
      })}
      <div class="buttons"><button class="button" onClick={onEdit}>Edit steps</button><button class="button" onClick={onClose}>Close</button></div>
    </Sheet>
  );
}

/** What a person could start with now: the unfinished video, or else the first one of the feed. */
export function pickOne(data: Data, day: string): { video: Video; at?: Place } | null {
  const { subjects, langs } = data.settings!, before = unfinished(data, subjects);
  if (before) return { video: before.v, at: before.p };
  const first = buildFeed({ videos: [...data.videos.values()], paths: subjects.map((id) => pathOf(data, id)), removed: data.removed, langs, gone: data.gone, day, focus: focusOf(data.settings!) })[0];
  return first ? { video: first.video } : null;
}

/** After 20 minutes of scrolling. It asks, it does not block. */
export function RemindSheet({ pick, onOpen, onClose }: { pick: ReturnType<typeof pickOne>; onOpen: (v: Video) => void; onClose: () => void }) {
  return (
    <Sheet onClose={onClose}>
      <h2>Pick one and start?</h2>
      <p class="quiet">{`You have been scrolling for 20 minutes. ${!pick ? 'A good moment for a break.' : pick.at ? 'You did not finish this one:' : 'This one is next for you:'}`}</p>
      {pick && <div class="pick"><Row video={pick.video} place={pick.at} detail={`${subject(pick.video.subject).name}, ${minutes(pick.at ? pick.video.seconds - pick.at.at : pick.video.seconds)}${pick.at ? ' left' : ''}`} onOpen={() => onOpen(pick.video)} /></div>}
      <div class="buttons">
        {pick && <button class="button main wide" onClick={() => onOpen(pick.video)}>{pick.at ? 'Continue watching' : 'Start this lesson'}</button>}
        <button class="button wide" onClick={onClose}>Keep scrolling</button>
      </div>
    </Sheet>
  );
}

/** Shown when the last main lesson of a step is done. */
export function OpenedSheet({ app, opened, onShow, onUndo, onPractise, onClose }: { app: AppData; opened: Opened; onShow: () => void; onPractise: () => void; onUndo: () => void; onClose: () => void }) {
  const step = currentStep(pathOf(app.data, opened.subject)), name = subject(opened.subject).name;
  const before = subject(opened.subject).steps.find((x) => x.name === opened.from), task = before && practiceOf(app.data, opened.subject, before), isOpen = task && task.doneAt === undefined;
  return (
    <Sheet onClose={onClose}>
      <h2>{opened.from} is finished</h2>
      <p class="quiet">{step ? `${step.name} is now open. Your ${name} videos have changed to match it.${step.note ? ` ${step.note}` : ''}` : `You finished every ${name} step.`}</p>
      {isOpen && <div class="panel task-panel"><span class="quiet">Practice for this step</span><p>{task.text}</p></div>}
      <div class="buttons">
        <button class="button main wide" onClick={onShow}>{step ? `Show ${step.name}` : 'Close'}</button>
        {isOpen && <button class="button" onClick={onPractise}>Practise first</button>}
        <button class={isOpen ? 'button' : 'button wide'} onClick={onUndo}>Undo</button>
      </div>
    </Sheet>
  );
}
