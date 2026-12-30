import { useState } from 'preact/hooks';
import { subject } from '../catalog/subjects';
import { stepIndex } from '../feed/path';
import type { Step, SubjectId } from '../types';
import { pathOf, practiceOf, type AppData } from './data';
import { NoteForm } from './notes';
import { Icon } from './parts';

function Tick({ app, id, step }: { app: AppData; id: SubjectId; step: Step }) {
  const done = practiceOf(app.data, id, step).doneAt !== undefined;
  return <button class="tick-box" aria-pressed={done} aria-label={`Mark the practice for ${step.name} as ${done ? 'not done' : 'done'}`} onClick={() => app.tickPractice(id, step.id, !done)}><i>{done && <Icon name="tick" />}</i></button>;
}

/** In the panel of a step. It never holds up the next step. */
export function PracticeRow({ app, id, step, onOpen }: { app: AppData; id: SubjectId; step: Step; onOpen: () => void }) {
  return (
    <div class="step-lessons practice-row">
      <Tick app={app} id={id} step={step} />
      <button class="open" onClick={onOpen}><b>Practice</b><span class="task">{practiceOf(app.data, id, step).text}</span></button>
    </div>
  );
}

/** The tasks of this step and of the earlier ones. */
export function PracticeScreen({ app, id, covered, onBack }: { app: AppData; id: SubjectId; covered: boolean; onBack: () => void }) {
  const s = subject(id), k = stepIndex(pathOf(app.data, id)), now = s.steps[k], earlier = s.steps.slice(0, k).reverse();
  const [editing, setEditing] = useState<Step | null>(null);
  const list = (steps: Step[]) => (
    <ul class="step-lessons on-soft">
      {steps.map((step) => (
        <li key={step.id}>
          <Tick app={app} id={id} step={step} />
          <div class="open"><b>{step.name}</b><span class="task">{practiceOf(app.data, id, step).text}</span></div>
          <button class="round" aria-label={`Change the task for ${step.name}`} onClick={() => setEditing(step)}><Icon name="note" /></button>
        </li>
      ))}
    </ul>
  );
  const task = editing && practiceOf(app.data, id, editing);
  return (
    <section class="screen" aria-label="Practice" aria-hidden={covered || undefined} inert={covered}>
      <div class="inner">
        <div class="bar"><button class="back" onClick={onBack}><Icon name="back" />Back to feed</button></div>
        {editing && task ? (
          <NoteForm key={editing.id} label={`Task for ${editing.name}`} text={task.text} save="Save task" remove="Use the original task" onSave={(text) => app.writePractice(id, editing.id, text)} onDelete={task.own ? () => app.writePractice(id, editing.id, undefined) : undefined} onClose={() => setEditing(null)} />
        ) : (
          <div class="body">
            <h1>Practice</h1>
            <p class="quiet">{`${s.name}: one small task for each step. You learn it by doing it.`}</p>
            {now && <><h2>This step</h2>{list([now])}</>}
            {earlier.length > 0 && <><h2>Earlier steps</h2>{list(earlier)}</>}
          </div>
        )}
      </div>
    </section>
  );
}
