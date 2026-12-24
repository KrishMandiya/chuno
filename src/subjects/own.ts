import { subject } from '../catalog/subjects';
import { ADVERT, OWN_JUNK, SKIP } from '../catalog/words';
import { SHORT_SECONDS } from '../feed/judge';
import { searchWords, type SearchOptions } from '../search/youtube';
import { isAbout, mentions } from '../search/words';
import type { Lang, OwnId, OwnSubject, PathState, Step, Subject, Video } from '../types';

export const MAX_STEPS = 8;
export const MAX_TEACHERS = 8;
const SHOWN_TEACHERS = 10;

const stepOf = (id: string, name: string, o: OwnSubject, test: (title: string) => boolean): Step => ({ id, name, main: [], more: o.more?.[id] ?? [], has: { test } });

const EASY = /beginner|\bbasics?\b|fundamentals|introduction|getting started|explained|for everyone|from (?:zero|scratch)|step.by.step|\bkaise\b|what (?:is|are)\b|\beasy\b|\bsimple\b|\bfirst\b/i;
const HARD = /\badvanced?\b|master ?class|\bmastery?\b|\bexperts?\b|deep dive|\bpro (?:level|tips?)\b|\bprofessional\b/i;
const levelOf = (title: string) => (EASY.test(title) ? 0 : HARD.test(title) ? 2 : 1);
/** The steps of a person who did not name any. The name of the subject goes in the place of the star. */
const LEVELS = [{ id: 'easy', name: 'Basics', words: '* for beginners' }, { id: 'more', name: 'Go further', words: '* techniques' }, { id: 'hard', name: 'Advanced', words: 'advanced *' }];

/** An own subject as the rest of the app knows subjects: with steps that can say if a title fits. */
export function toSubject(o: OwnSubject): Subject {
  const steps = o.steps.length ? o.steps.map((name) => stepOf(name.toLowerCase(), name, o, (title) => mentions(title, name)))
    : LEVELS.map(({ id, name }, level) => stepOf(id, name, o, (title) => levelOf(title) === level));
  return { id: o.id, name: o.name, steps };
}

/** One step on each line. */
export function cleanSteps(text: string): string[] {
  const names = new Map<string, string>();
  for (const line of text.split('\n')) { const name = line.trim().replace(/\s+/g, ' ').slice(0, 60), key = name.toLowerCase(); if (name && !names.has(key)) names.set(key, name); }
  return [...names.values()].slice(0, MAX_STEPS);
}

/** Keeps the person at their step after the steps were changed. */
export function movedStep(p: PathState, before: OwnSubject, after: OwnSubject): PathState {
  const steps = toSubject(after).steps;
  if (p.stepId === 'end' || steps.some((s) => s.id === p.stepId)) return p;
  const at = toSubject(before).steps.findIndex((s) => s.id === p.stepId);
  return { ...p, stepId: steps[Math.min(Math.max(0, at), steps.length - 1)]!.id };
}

/** Clear clickbait, adverts, and languages the person did not ask for. */
const isPoor = (v: Video, name: string) => [OWN_JUNK, ADVERT, SKIP].some((words) => words.test(v.title) && !words.test(name)) || (SKIP.test(v.channelTitle) && !SKIP.test(name));

export interface FoundTeacher { id: string; /** From YouTube: shown, but never saved. */ name: string; lang: Lang; lessons: number; examples: string[] }

/** Searches YouTube twice for people who teach this. Those with the most fitting lessons come first; views do not matter. `more` uses other words. */
export async function findTeachers(o: SearchOptions, name: string, langs: Lang[], hidden: string[], more = false): Promise<FoundTeacher[]> {
  const [first, second] = more ? ['lessons', 'step by step'] : ['tutorial', 'full course'];
  const ask = (lang: Lang, words: string): [Lang, string] => [lang, `${name} ${words}${lang === 'hinglish' ? ' in Hindi' : ''}`];
  const asks = langs.length > 1 ? langs.map((lang) => ask(lang, first!)) : [ask(langs[0]!, first!), ask(langs[0]!, second!)];
  const answers = await Promise.allSettled(asks.map(([lang, words]) => searchWords(o, words, 'my-0', [lang])));
  const videos = answers.flatMap((a) => (a.status === 'fulfilled' ? a.value : []));
  const failed = answers.find((a) => a.status === 'rejected');
  if (failed && !videos.length) throw failed.reason;

  const byChannel = new Map<string, Video[]>();
  for (const v of new Map(videos.map((x) => [x.id, x])).values()) {
    if (v.seconds <= SHORT_SECONDS || hidden.includes(v.channelId) || isPoor(v, name) || !isAbout(v, name)) continue;
    byChannel.set(v.channelId, [...(byChannel.get(v.channelId) ?? []), v]);
  }
  const all = [...byChannel].map(([id, list]): FoundTeacher => {
    const hinglish = list.filter((v) => v.lang === 'hinglish').length * 2 >= list.length;
    return { id, name: list[0]!.channelTitle, lang: hinglish ? 'hinglish' : 'english', lessons: list.length, examples: list.slice(0, 3).map((v) => v.title) };
  }).filter((t) => langs.includes(t.lang)).sort((a, b) => b.lessons - a.lessons); // equal ones stay in YouTube's order
  if (langs.length < 2) return all.slice(0, SHOWN_TEACHERS);
  const some = new Set(langs.flatMap((lang) => all.filter((t) => t.lang === lang).slice(0, SHOWN_TEACHERS / 2)));
  for (const t of all) if (some.size < SHOWN_TEACHERS) some.add(t);
  return all.filter((t) => some.has(t));
}

/** Searches YouTube once for a step that needs more videos. */
export async function readMore(o: SearchOptions, id: OwnId, step: Step, langs: Lang[]): Promise<Video[]> {
  const { name } = subject(id), level = LEVELS.find((l) => l.id === step.id && l.name === step.name);
  const words = level ? level.words.replace('*', name) : mentions(step.name, name) ? step.name : `${step.name} ${name}`;
  const videos = await searchWords(o, words[0]!.toUpperCase() + words.slice(1), id, langs);
  return videos.filter((v) => !isPoor(v, `${name} ${step.name}`) && step.has.test(v.title) && (!level || isAbout(v, name)));
}
