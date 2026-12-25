import { useEffect, useRef, useState } from 'preact/hooks';
import { isReady, subject } from '../catalog/subjects';
import { currentStep, NEED } from '../feed/path';
import { maxSteps, originalName, removedSteps } from '../subjects/edit';
import type { OwnId, ReadyId, Step, SubjectId } from '../types';
import { lessonsShown, pathOf, type AppData } from './data';
import { EditLessons } from './edit-lessons';
import { Icon, Sheet } from './parts';
import { CourseName, MAX_NAME } from './to-course';

/** A name that is saved when the person leaves the field, also with the phone's Back. */
function NameField({ label, value, onSave }: { label: string; value: string; /** False: this name cannot be used. */ onSave: (name: string, leaving: boolean) => boolean }) {
  const [text, setText] = useState(value);
  const [taken, setTaken] = useState(false);
  useEffect(() => { setText(value); setTaken(false); }, [value]);
  const save = (leaving: boolean) => {
    const name = text.trim().replace(/\s+/g, ' ');
    if (!name) { if (!leaving) setText(value); return; }
    if (name !== value && !onSave(name, leaving) && !leaving) setTaken(true);
  };
  const last = useRef(save);
  last.current = save;
  useEffect(() => () => last.current(true), []);
  return (
    <>
      <label class="field">{label}
        <input
          type="text" maxLength={MAX_NAME} autocomplete="off" enterkeyhint="done" value={text} onInput={(e) => { setText(e.currentTarget.value); setTaken(false); }}
          onBlur={() => save(false)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
        />
      </label>
      {taken && <p class="trouble" role="alert">Another one has this name already. Choose a different name.</p>}
    </>
  );
}

const lessons = (n: number) => `${n} main ${n === 1 ? 'lesson' : 'lessons'}`;
const sameName = (steps: Step[], name: string, except?: string) => steps.some((s) => s.id !== except && s.name.toLowerCase() === name.trim().replace(/\s+/g, ' ').toLowerCase());

interface EditProps { app: AppData; id: SubjectId; covered: boolean; back: string; onBack: () => void; onStep: (step: string) => void; onTeachers: () => void; teachers: number; onRemoved: (forGood: boolean) => void; say: (text: string, undo?: boolean) => void }

/** Everything about one subject. Each change is saved at once. */
export function EditSubject({ app, id, covered, back, onBack, onStep, onTeachers, teachers, onRemoved, say }: EditProps) {
  const { data } = app, s = subject(id), ready = isReady(id), edit = data.edits.find((e) => e.id === id), own = data.mine.find((x) => x.id === id);
  const [asking, setAsking] = useState<'step' | 'remove' | 'reset' | null>(null);
  const here = currentStep(pathOf(data, id))?.id, byLevel = own !== undefined && !own.steps.length, out = removedSteps(edit), full = !byLevel && s.steps.length >= maxSteps(id);
  const items = s.steps.map((x) => { const n = lessonsShown(data, x).length; return { id: x.id, title: x.name, detail: `${x.id === here ? 'You are here. ' : ''}${n ? lessons(n) : `${NEED} videos to finish`}` }; });
  const addStep = (name: string) => {
    if (!byLevel && sameName(s.steps, name)) return say('This subject has a step with that name already.', false);
    setAsking(null);
    app.changeSteps(id, { add: name });
  };
  return (
    <section class="screen" aria-label="Edit subject" aria-hidden={covered || undefined} inert={covered}>
      <div class="inner">
        <div class="bar"><button class="back" onClick={onBack}><Icon name="back" />{back}</button></div>
        <div class="body subject-form">
          <h1>{`Edit ${s.name}`}</h1>
          <NameField label="Name of the subject" value={s.name} onSave={(name) => { app.renameSubject(id, name); return true; }} />
          <h2>Steps</h2>
          <p class="quiet">{byLevel ? 'The app sorts the videos from easy to hard. Or add your own steps.' : `Tap a step to change it.${s.steps.length > 1 ? ' Hold the lines and drag it to its new place.' : ''}`}</p>
          <EditLessons lessons={items} fixed={byLevel || s.steps.length < 2} onMove={(step, to) => { app.changeSteps(id, { move: step, to }); }} onOpen={onStep} />
          {!full && <button class="button wide" onClick={() => setAsking('step')}><Icon name="plus" />{byLevel ? 'Make my own steps' : 'Add a step'}</button>}
          {full && <p class="quiet">{`${maxSteps(id)} steps is the most.`}</p>}
          {own && !byLevel && <button class="link" onClick={() => app.sortByLevel(id as OwnId)}>Sort from easy to hard instead</button>}
          {out.length > 0 && (
            <>
              <h2>Steps you removed</h2>
              <ul class="channel-list">{out.map((x) => <li key={x.id}><span><b>{x.name}</b></span><button aria-label={`Add back: ${x.name}`} disabled={full} onClick={() => { app.changeSteps(id, { back: x.id }); }}>Add back</button></li>)}</ul>
            </>
          )}
          <h2>Teachers</h2>
          <p class="quiet">{`${teachers} ${teachers === 1 ? 'teacher brings' : 'teachers bring'} videos into ${s.name}.`}</p>
          <button class="button wide" onClick={onTeachers}>Change teachers</button>
          <div class="edit-end">
            {edit && <button class="button wide" onClick={() => setAsking('reset')}>Go back to the original</button>}
            <button class="button wide delete-text" onClick={() => setAsking('remove')}>Remove this subject</button>
          </div>
        </div>
      </div>
      {asking === 'step' && (
        <Sheet onClose={() => setAsking(null)}>
          <h2>Add a step</h2>
          <p class="quiet">Write it as you would say it. Names work well too. The app looks for videos on YouTube.</p>
          <CourseName label="Name of the step" action="Add step" example={ready ? 'For example, Cursor' : 'For example, Layers'} onMake={addStep} />
          <div class="buttons"><button class="button wide" onClick={() => setAsking(null)}>Cancel</button></div>
        </Sheet>
      )}
      {asking === 'reset' && (
        <Sheet onClose={() => setAsking(null)}>
          <h2>{`Go back to the original ${originalName(id)}?`}</h2>
          <p class="quiet">Your changes to its name, steps, lessons and teachers will be gone. What you finished stays finished.</p>
          <div class="buttons">
            <button class="button" onClick={() => setAsking(null)}>Keep mine</button>
            <button class="button main" onClick={() => { setAsking(null); app.resetSubject(id as ReadyId); say(`${originalName(id)} is the original again.`, false); }}>Go back</button>
          </div>
        </Sheet>
      )}
      {asking === 'remove' && (
        <Sheet onClose={() => setAsking(null)}>
          <h2>{`Remove ${s.name}?`}</h2>
          <p class="quiet">It leaves your Home. Your progress and your changes are kept, so you can add it again at any time.</p>
          <div class="buttons">
            <button class="button" onClick={() => setAsking(null)}>Keep it</button>
            <button class="button delete" onClick={() => { setAsking(null); onRemoved(false); }}>Remove</button>
            {!ready && <button class="button wide delete-text" onClick={() => { setAsking(null); onRemoved(true); }}>Delete it for good</button>}
          </div>
        </Sheet>
      )}
    </section>
  );
}

/** One step: its name, and the lessons that open the next one. */
export function EditStep({ app, id, step, covered, onBack, onAdd, onRemoved, onRenamed }: { app: AppData; id: SubjectId; step: Step; covered: boolean; onBack: () => void; onAdd: () => void; onRemoved: () => void; onRenamed: (to: string) => void }) {
  const { data } = app, s = subject(id), main = lessonsShown(data, step);
  const changed = isReady(id) && !step.own && step.chosen, byLevel = data.mine.some((x) => x.id === id && !x.steps.length);
  const set = (next: string[] | undefined) => app.setLessons(id, step.id, next);
  return (
    <section class="screen" aria-label="Edit step" aria-hidden={covered || undefined} inert={covered}>
      <div class="inner">
        <div class="bar"><button class="back" onClick={onBack}><Icon name="back" />{`Back to ${s.name}`}</button></div>
        <div class="body subject-form">
          <h1>{`Edit ${step.name}`}</h1>
          {!byLevel && (
            <NameField
              label="Name of the step" value={step.name}
              onSave={(name, leaving) => { if (sameName(s.steps, name, step.id)) return false; const to = app.changeSteps(id, { rename: step.id, name }); if (to && !leaving) onRenamed(to); return true; }}
            />
          )}
          {step.own && !byLevel && <p class="quiet">Videos about this come into the step. When there are too few, the app searches YouTube for this name.</p>}
          <h2>Main lessons</h2>
          <p class="quiet">{main.length ? `Finish these to open the next step.${main.length > 1 ? ' Hold the lines and drag to change the order.' : ''}` : `None chosen. Any ${NEED} finished videos open the next step.`}</p>
          {main.length > 0 && <EditLessons lessons={main.map((x) => ({ id: x, title: data.videos.get(x)?.title ?? 'Not loaded yet' }))} fixed={main.length < 2} onMove={(x, to) => set(main.toSpliced(main.indexOf(x), 1).toSpliced(to, 0, x))} onRemove={(x) => set(main.filter((y) => y !== x))} />}
          <button class="button wide" onClick={onAdd}><Icon name="plus" />Add lessons</button>
          {changed && <button class="link" onClick={() => set(undefined)}>Use the original lessons again</button>}
          {!byLevel && (
            <div class="edit-end">
              <button class="button wide delete-text" disabled={isReady(id) && s.steps.length < 2} onClick={onRemoved}>Remove this step</button>
              {isReady(id) && s.steps.length < 2 && <p class="quiet">Add another step before you remove this one.</p>}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
