import { isReady, subject } from '../catalog/subjects';
import { currentStep, mainsFor, stepIndex } from '../feed/path';
import type { SubjectId } from '../types';
import { pathOf, progress, unit, type AppData, type Opened } from './data';
import { Icon, Sheet } from './parts';

/** All steps of a subject. Tapping one moves there. */
export function StepsSheet({ app, id, onClose, onToast }: { app: AppData; id: SubjectId; onClose: () => void; onToast: (text: string) => void }) {
  const s = subject(id), path = pathOf(app.data, id), at = stepIndex(path);
  return (
    <Sheet onClose={onClose}>
      <h2>{s.name} steps</h2>
      <p class="quiet">Tap a step to move there.</p>
      {s.steps.map((step, k) => {
        const mains = mainsFor(step, app.data.settings!.langs, app.data.gone);
        const done = mains.filter((x) => path.done.includes(x)).length, here = progress(app.data, id);
        const count = isReady(id) ? `${done} of ${mains.length} ${unit(id)} done` : k === at ? `${here.done} of ${here.all} ${unit(id)} finished` : '';
        return (
          <button key={step.id} class={`step ${k === at ? 'now' : k < at ? 'past' : ''}`} onClick={() => { app.jump(id, step.id); onClose(); onToast(`You are now on ${step.name}.`); }}>
            <span class="number">{k < at ? <Icon name="tick" /> : k + 1}</span>
            <span><b>{step.name}</b><span class="quiet">{`${k === at ? 'You are here, ' : ''}${count}`}</span></span>
          </button>
        );
      })}
      <div class="buttons"><button class="button wide" onClick={onClose}>Close</button></div>
    </Sheet>
  );
}

/** Shown when the last main lesson of a step is done. */
export function OpenedSheet({ app, opened, onShow, onUndo, onClose }: { app: AppData; opened: Opened; onShow: () => void; onUndo: () => void; onClose: () => void }) {
  const step = currentStep(pathOf(app.data, opened.subject)), name = subject(opened.subject).name;
  return (
    <Sheet onClose={onClose}>
      <h2>{opened.from} is finished</h2>
      <p class="quiet">{step ? `${step.name} is now open. Your ${name} videos have changed to match it.${step.note ? ` ${step.note}` : ''}` : `You finished every ${name} step.`}</p>
      <div class="buttons">
        <button class="button main wide" onClick={onShow}>{step ? `Show ${step.name}` : 'Close'}</button>
        <button class="button wide" onClick={onUndo}>Undo</button>
      </div>
    </Sheet>
  );
}
