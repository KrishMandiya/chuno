import type { Settings, SubjectId } from '../types';

export const MAX_FOLLOWED = 5;
export const MAX_FOCUS = 2;
const FIRST_FOCUS: SubjectId[] = ['ai', 'content'];

/** The subjects that get more places in All. AI and Content, until the person chooses. */
export const focusOf = ({ subjects, focus = FIRST_FOCUS }: Pick<Settings, 'subjects' | 'focus'>): SubjectId[] => focus.filter((s) => subjects.includes(s)).slice(0, MAX_FOCUS);

/** Turns a subject on or off. Its place in focus goes with it. */
export function follow(s: Settings, id: SubjectId, on: boolean): Settings {
  const subjects = on ? [...s.subjects.filter((x) => x !== id), id] : s.subjects.filter((x) => x !== id);
  if (subjects.length > MAX_FOLLOWED || !subjects.length) return s;
  return { ...s, subjects, ...(s.focus ? { focus: s.focus.filter((x) => subjects.includes(x)) } : {}) };
}
/** With two in focus already, the one that was chosen first makes room. */
export function setFocus(s: Settings, id: SubjectId, on: boolean): Settings {
  const others = focusOf(s).filter((x) => x !== id);
  return { ...s, focus: on ? [...others.slice(1 - MAX_FOCUS), id] : others };
}
