import { subject } from '../catalog/subjects';
import { canFocus, focusOf, MAX_FOCUS, MAX_FOLLOWED, setFocus } from '../subjects/followed';
import type { Settings, SubjectId } from '../types';
import type { AppData } from './data';
import { listed } from './format';
import { Icon } from './parts';

const nameOf = (id: SubjectId) => subject(id).name;

function aboutFocus(s: Settings): string {
  const focus = focusOf(s);
  return focus.length ? `About 6 of every 10 videos in All are about ${listed(focus.map(nameOf))}.` : 'All your subjects get the same number of videos.';
}

interface Props { app: AppData; covered: boolean; fromSettings: boolean; onBack: () => void; onNew: () => void; onEdit: (id: SubjectId) => void }

/** The subjects on Home. A tap opens one to change it or to remove it. */
export function SubjectsScreen({ app, covered, fromSettings, onBack, onNew, onEdit }: Props) {
  const settings = app.data.settings!, { subjects } = settings, focus = focusOf(settings);
  const full = subjects.length >= MAX_FOLLOWED;
  return (
    <section class="screen" aria-label="Your subjects" aria-hidden={covered || undefined} inert={covered}>
      <div class="inner">
        <div class="bar"><button class="back" onClick={onBack}><Icon name="back" />{fromSettings ? 'Back to Settings' : 'Back to feed'}</button></div>
        <div class="body">
          <h1>Your subjects</h1>
          <p class="quiet">{!subjects.length ? 'None yet. Add a ready-made subject, or make your own.' : full ? `You follow ${MAX_FOLLOWED} subjects, which is the most. Remove one to add another.` : `Tap one to change its steps, lessons or teachers. You can follow up to ${MAX_FOLLOWED}.`}</p>
          {subjects.length > 0 && (
            <ul class="subject-list">
              {subjects.map((id) => {
                const { name, steps } = subject(id);
                return <li key={id}><button class="open" aria-label={`Edit ${name}`} onClick={() => onEdit(id)}><span><b>{name}</b><span class="quiet">{`${steps.length} ${steps.length === 1 ? 'step' : 'steps'}`}</span></span><Icon name="on" /></button></li>;
              })}
            </ul>
          )}
          <button class={subjects.length ? 'button wide' : 'button main wide'} onClick={onNew}><Icon name="plus" />Add a subject</button>
          {canFocus(subjects) && (
            <>
              <h2 id="focus">Focus</h2>
              <p class="quiet">{aboutFocus(settings)}{` Choose up to ${MAX_FOCUS}.`}</p>
              <div class="ideas" role="group" aria-labelledby="focus">
                {subjects.map((id) => { const on = focus.includes(id); return <button key={id} class="chip" aria-pressed={on} onClick={() => void app.saveSettings(setFocus(app.current().settings!, id, !on))}>{on && <Icon name="tick" />}{nameOf(id)}</button>; })}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
