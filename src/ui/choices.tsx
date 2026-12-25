import { SUBJECTS } from '../catalog/subjects';
import type { Lang, ReadyId } from '../types';

export const LANGS: { id: Lang; name: string; text: string }[] = [
  { id: 'hinglish', name: 'Hinglish', text: 'Indian creators mixing Hindi and English' },
  { id: 'english', name: 'English', text: 'Creators speaking English' },
];
const ABOUT: Record<ReadyId, string> = {
  ai: 'Using AI, prompting, tools and agents',
  content: 'Editing, hooks, scripts, stories and getting seen',
  programming: 'Python from zero, projects and problem solving',
  aiml: 'Building AI: maths, data, machine learning and neural networks',
  business: 'Ideas, offers, selling and marketing',
  communication: 'English, confidence, conversations and public speaking',
};
export const SUBJECT_CHOICES = SUBJECTS.map((s) => ({ id: s.id as ReadyId, name: s.name, text: ABOUT[s.id as ReadyId] }));

export const SCROLL_CHOICES = [
  { id: 'shorts' as const, name: 'Shorts', text: 'A tab with videos of 3 minutes or less from your subjects' },
  { id: 'remind' as const, name: 'Scroll reminder', text: 'After 20 minutes of scrolling without opening a video, the app asks you to pick one' },
];

/** A list of tick boxes. With `keepOne`, the last ticked box cannot be turned off. With `max`, no more than that many can be ticked. */
export function Choices<T extends string>({ options, chosen, onChange, keepOne, max = Infinity }: { options: { id: T; name: string; text: string }[]; chosen: T[]; onChange: (c: T[]) => void; keepOne?: boolean; max?: number }) {
  return (
    <div class="choices">
      {options.map((o) => {
        const on = chosen.includes(o.id);
        return (
          <label key={o.id}>
            <input
              type="checkbox" checked={on} disabled={on ? keepOne && chosen.length === 1 : chosen.length >= max}
              onChange={() => onChange(options.map((x) => x.id).filter((id) => (id === o.id ? !on : chosen.includes(id))))}
            />
            <span><b>{o.name}</b> <span class="quiet">{o.text}</span></span>
          </label>
        );
      })}
    </div>
  );
}
