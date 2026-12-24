import { subject } from '../catalog/subjects';
import { focusOf, follow, MAX_FOCUS, MAX_FOLLOWED, setFocus } from '../subjects/followed';
import type { OwnId, Settings, SubjectId } from '../types';
import { SUBJECT_CHOICES } from './choices';
import type { AppData } from './data';
import { listed } from './format';
import { Icon } from './parts';

const nameOf = (id: SubjectId) => subject(id).name;

function aboutFocus(s: Settings): string {
  const focus = focusOf(s);
  return focus.length && focus.length < s.subjects.length ? `About 6 of every 10 videos in All are about ${listed(focus.map(nameOf))}.` : 'All your subjects get the same number of videos.';
}

interface Props { app: AppData; covered: boolean; fromSettings: boolean; onBack: () => void; onNew: () => void; onEdit: (id: OwnId) => void; onFollowed: () => void }

/** Which subjects to follow, which are in focus, and the way to an own subject. */
export function SubjectsScreen({ app, covered, fromSettings, onBack, onNew, onEdit, onFollowed }: Props) {
  const settings = app.data.settings!, { subjects } = settings, focus = focusOf(settings);
  const full = subjects.length >= MAX_FOLLOWED;
  const row = (id: SubjectId, name: string, text: string, onChange?: () => void) => {
    const on = subjects.includes(id);
    return (
      <li key={id}>
        <label>
          <input type="checkbox" checked={on} disabled={on ? subjects.length === 1 : full} onChange={() => { void app.saveSettings(follow(app.current().settings!, id, !on)); if (!on) onFollowed(); }} />
          <span><b>{name}</b> <span class="quiet">{text}</span></span>
        </label>
        {onChange && <button aria-label={`Edit ${name}`} onClick={onChange}>Edit</button>}
      </li>
    );
  };
  return (
    <section class="screen" aria-label="Your subjects" aria-hidden={covered || undefined} inert={covered}>
      <div class="inner">
        <div class="bar"><button class="back" onClick={onBack}><Icon name="back" />{fromSettings ? 'Back to Settings' : 'Back to feed'}</button></div>
        <div class="body">
          <h1>Your subjects</h1>
          <p class="quiet">{full ? `You follow ${MAX_FOLLOWED} subjects, which is the most. Turn one off to choose another.` : `Choose up to ${MAX_FOLLOWED}. Your progress stays when you turn one off.`}</p>
          <ul class="subject-list">
            {SUBJECT_CHOICES.map((s) => row(s.id, s.name, s.text))}
            {app.data.mine.map((s) => row(s.id, s.name, `Your own subject, ${s.teachers.length} ${s.teachers.length === 1 ? 'teacher' : 'teachers'}`, () => onEdit(s.id)))}
          </ul>
          <button class="button wide" onClick={onNew}><Icon name="plus" />Add your own subject</button>
          {subjects.length > 1 && (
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
