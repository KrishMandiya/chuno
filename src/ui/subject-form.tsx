import { useEffect, useState } from 'preact/hooks';
import { CHANNELS } from '../catalog/channels';
import { isReady, subject, SUBJECTS } from '../catalog/subjects';
import { judgeWords } from '../feed/judge';
import type { Store } from '../store/db';
import { cleanSteps, findTeachers, MAX_STEPS, MAX_TEACHERS } from '../subjects/own';
import { MAX_FOLLOWED } from '../subjects/followed';
import type { Lang, OwnId, ReadyId, SubjectId } from '../types';
import { YouTubeError, type Client, type Problem } from '../youtube/client';
import { nextReset, pacificDate } from '../youtube/usage';
import type { AppData } from './data';
import { useChannelNames } from './channels';
import { videoCount } from './format';
import { PROBLEMS } from './message';
import { Icon } from './parts';
import { SUBJECT_CHOICES } from './choices';
import { searchesLeft } from './search';
import { MAX_NAME } from './to-course';

const LANG: Record<Lang, string> = { hinglish: 'Hinglish', english: 'English' };
const SEARCHES = 2;
interface Teacher { id: string; name: string; lang: Lang; /** How much this person teaches it, and an example. */ about: string[]; on: boolean }
interface FormProps { app: AppData; store: Store; makeClient: () => Client; now: () => number; online: boolean; onBack: () => void }

/** In words, because YouTube does not want apps to make numbers out of its data. */
const howOften = ({ about, of }: { about: number; of: number }) => `${about / of >= 0.6 ? 'Most' : about / of >= 0.25 ? 'Many' : 'Some'} of their new videos fit`;

/** Asks YouTube for teachers, and says in plain words when that does not work. */
function useSearch({ app, store, makeClient, now, online }: Omit<FormProps, 'onBack'>) {
  const [busy, setBusy] = useState(false);
  const [trouble, setTrouble] = useState<string | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const count = async () => { const n = searchesLeft(await store.usage(pacificDate(now()))); setLeft(n); return n; };
  useEffect(() => { void count(); }, []);
  const time = () => new Date(nextReset(now())).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  const say = (p: Problem, n: number) => (p === 'offline' ? 'You are offline. Connect to the internet and try again.' : p === 'limit' && n < SEARCHES ? `Today's searches are used up. New searches start at ${time()}.` : `${PROBLEMS[p].title}. ${PROBLEMS[p].text}`);

  async function find(name: string, more = false): Promise<Teacher[]> {
    setTrouble(null);
    if (!online) { setTrouble(say('offline', 0)); return []; }
    setBusy(true);
    try {
      const { channels, settings } = app.data;
      const found = await findTeachers({ store, client: makeClient(), now }, name, settings!.langs, channels.filter((c) => c.choice === 'hidden').map((c) => c.id), more);
      await count();
      if (!found.length) setTrouble(`No teachers found for “${name}”. Try a shorter or more common name.`);
      return found.map(({ id, name: by, lang, examples, newest }) => ({ id, name: by, lang, on: false, about: newest ? [howOften(newest), examples[0]!] : examples.slice(0, 2) }));
    } catch (e) {
      const n = await count();
      setTrouble(say(e instanceof YouTubeError ? e.problem : 'other', n));
      return [];
    } finally {
      setBusy(false);
    }
  }
  return { busy, trouble, left, find, setTrouble };
}

/** The new ones go to the end of the list. */
const joined = (now: Teacher[], found: Teacher[]) => [...now, ...found.filter((t) => !now.some((x) => x.id === t.id))];

function FindMore({ search, onClick }: { search: ReturnType<typeof useSearch>; onClick: () => void }) {
  return (
    <>
      {search.trouble && <p class="trouble" role="alert">{search.trouble}</p>}
      <button class="button wide" disabled={search.busy} onClick={onClick}>{search.busy ? 'Searching' : 'Find more teachers'}</button>
    </>
  );
}

function TeacherList({ list, withLang, max = MAX_TEACHERS, onChange }: { list: Teacher[]; withLang: boolean; max?: number; onChange: (list: Teacher[]) => void }) {
  const full = list.filter((t) => t.on).length >= max;
  const set = (id: string, more: Partial<Teacher>) => onChange(list.map((t) => (t.id === id ? { ...t, ...more } : t)));
  return (
    <ul class="subject-list teachers">
      {list.map((t) => (
        <li key={t.id}>
          <label>
            <input type="checkbox" checked={t.on} disabled={!t.on && full} onChange={() => set(t.id, { on: !t.on })} />
            <span><b>{t.name}</b> {t.about.map((e) => <span key={e} class="quiet">{e}</span>)}</span>
          </label>
          {withLang && <button aria-label={`Language of ${t.name}: ${LANG[t.lang]}. Change`} onClick={() => set(t.id, { lang: t.lang === 'hinglish' ? 'english' : 'hinglish' })}>{LANG[t.lang]}</button>}
        </li>
      ))}
    </ul>
  );
}

interface Steps { own: boolean; text: string }
const stepsOf = ({ own, text }: Steps) => (own ? cleanSteps(text) : []);
function StepChoice({ steps, onChange }: { steps: Steps; onChange: (s: Steps) => void }) {
  return (
    <>
      <div class="choices">
        <label><input type="radio" name="steps" checked={!steps.own} onChange={() => onChange({ ...steps, own: false })} /><span><b>From easy to hard</b> <span class="quiet">The app puts videos for beginners first.</span></span></label>
        <label><input type="radio" name="steps" checked={steps.own} onChange={() => onChange({ ...steps, own: true })} /><span><b>My own steps</b> <span class="quiet">You write what to learn first, second and third.</span></span></label>
      </div>
      {steps.own && (
        <div class="own-steps">
          <label class="field">Your steps, one on each line
            <textarea rows={5} autocomplete="off" placeholder={'Tools and layers\nMasks\nText effects'} value={steps.text} onInput={(e) => onChange({ ...steps, text: e.currentTarget.value })} />
          </label>
          <p class="quiet">{`Up to ${MAX_STEPS} steps. Write them as you would say them. Names work well too, such as “Plato, Socrates”. When a step has too few videos, the app searches YouTube for it.`}</p>
        </div>
      )}
    </>
  );
}
const chosen = (list: Teacher[]) => list.filter((t) => t.on).map(({ id, lang }) => ({ id, lang }));

/** A ready-made subject with a tap, or an own one in three parts: its name, its teachers and its steps. */
export function NewSubject({ part: asked, onPart, onAdded, onFollow, ...rest }: FormProps & { onFollow: (id: SubjectId, name: string) => void; part: 1 | 2 | 3; onPart: (p: 2 | 3) => void; onAdded: (s: { id: OwnId; followed: boolean }, name: string) => void }) {
  const { app, onBack } = rest, { langs, subjects } = app.data.settings!, full = subjects.length >= MAX_FOLLOWED;
  const others = [...SUBJECT_CHOICES, ...app.data.mine.map((s) => ({ id: s.id, name: s.name, text: 'Your own subject' }))].filter((s) => !subjects.includes(s.id)).map((s) => ({ ...s, name: subject(s.id).name }));
  const [name, setName] = useState('');
  const [list, setList] = useState<Teacher[]>([]);
  const [steps, setSteps] = useState<Steps>({ own: false, text: '' });
  const search = useSearch(rest), called = name.trim().replace(/\s+/g, ' ');
  const part = list.length ? asked : 1; // the phone's Forward can lead here without a name

  async function find(e: Event) {
    e.preventDefault();
    const same = [...SUBJECTS, ...app.data.mine].find((s) => s.name.toLowerCase() === called.toLowerCase());
    if (same) return search.setTrouble(`${same.name} is there already.${subjects.includes(same.id) ? '' : ' Tap Add next to its name.'}`);
    const found = await search.find(called);
    setList(found);
    if (found.length) onPart(2);
  }
  return (
    <section class="screen" aria-label="Add a subject">
      <div class="inner">
        <div class="bar"><button class="back" onClick={onBack}><Icon name="back" />Back</button></div>
        <div class="body subject-form">
          {part === 1 && (
            <>
              <h1>Add a subject</h1>
              {full && <p class="trouble">{`You follow ${MAX_FOLLOWED} subjects, which is the most. Remove one first, then you can add another.`}</p>}
              {others.length > 0 && (
                <>
                  <h2>Ready to learn</h2>
                  <p class="quiet">With steps, teachers and lessons. You can change all of it later.</p>
                  <ul class="subject-list adding">
                    {others.map((s) => <li key={s.id}><span><b>{s.name}</b><span class="quiet">{s.text}</span></span><button aria-label={`Add ${s.name}`} disabled={full} onClick={() => onFollow(s.id, s.name)}><Icon name="plus" />Add</button></li>)}
                  </ul>
                </>
              )}
              <h2>Make your own</h2>
            <form onSubmit={(e) => void find(e)}>
              <label class="field">What do you want to get better at?
                <input type="text" maxLength={MAX_NAME} autocomplete="off" enterkeyhint="search" placeholder="For example, Photoshop" value={name} onInput={(e) => { setName(e.currentTarget.value); search.setTrouble(null); }} />
              </label>
              {search.trouble && <p class="trouble" role="alert">{search.trouble}</p>}
              <button class="button main wide" disabled={!called || search.busy}>{search.busy ? 'Searching' : 'Find teachers'}</button>
              <p class="quiet">{`The app searches YouTube for people who teach this.${search.left === null ? '' : ` It uses ${SEARCHES} of your ${search.left} searches left today.`}`}</p>
            </form>
            </>
          )}
          {part === 2 && (
            <>
              <h1>Choose your teachers</h1>
              <p class="quiet">{`Tick three to five people. Those who talk most about ${called} come first. This is a guess of Chuno, not of YouTube.${langs.length > 1 ? ' Tap a language if it is wrong.' : ''}`}</p>
              <TeacherList list={list} withLang={langs.length > 1} onChange={setList} />
              <FindMore search={search} onClick={() => void search.find(called, true).then((found) => setList((now) => joined(now, found)))} />
              <button class="button main wide" disabled={!chosen(list).length} onClick={() => onPart(3)}>Continue</button>
            </>
          )}
          {part === 3 && (
            <>
              <h1>Choose the steps</h1>
              <p class="quiet">Your feed shows one step at a time. Five finished videos open the next one.</p>
              <StepChoice steps={steps} onChange={setSteps} />
              <button class="button main wide" disabled={steps.own && !stepsOf(steps).length} onClick={() => onAdded(app.addSubject({ name: called, teachers: chosen(list), steps: stepsOf(steps) }), called)}>{`Add ${called}`}</button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

/** What to search for when a ready-made subject needs more teachers. Its own name can be too short or too wide. */
const SEARCH: Record<ReadyId, string> = { ai: 'AI', content: 'video editing', programming: 'Python', aiml: 'machine learning', business: 'business', communication: 'communication skills' };

/** Who brings videos into this subject. */
export function EditTeachers({ id, onSaved, onBack, ...rest }: FormProps & { id: SubjectId; onSaved: () => void }) {
  const { app } = rest, { data } = app, { name } = subject(id), { langs } = data.settings!, own = data.mine.find((s) => s.id === id);
  const nameOf = useChannelNames(data);
  const [list, setList] = useState<Teacher[]>(() => {
    const hidden = new Set(data.channels.filter((c) => c.choice === 'hidden').map((c) => c.id)), without = data.edits.find((e) => e.id === id)?.without ?? [];
    const ours = isReady(id) ? CHANNELS.filter((c) => c.subjects.includes(id)) : own!.teachers;
    const trusted = data.channels.filter((c) => c.choice === 'trusted' && c.subjects.includes(id) && !ours.some((t) => t.id === c.id));
    const here = [...data.videos.values()].filter((v) => v.subject === id && judgeWords(v).ok);
    return [...ours, ...trusted].filter((t) => !hidden.has(t.id)).map((t) => ({ id: t.id, lang: t.lang, name: nameOf(t.id), on: !without.includes(t.id), about: [`${own ? '' : `${LANG[t.lang]}, `}${videoCount(here.filter((v) => v.channelId === t.id).length)} here`] }));
  });
  const search = useSearch(rest), max = own ? MAX_TEACHERS : Infinity;
  const save = () => { app.setTeachers(id, chosen(list), list.filter((t) => !t.on).map((t) => t.id)); onSaved(); };
  return (
    <section class="screen" aria-label="Edit teachers">
      <div class="inner">
        <div class="bar"><button class="back" onClick={onBack}><Icon name="back" />{`Back to ${name}`}</button></div>
        <div class="body subject-form">
          <h1>{`Teachers of ${name}`}</h1>
          <p class="quiet">{`Only ticked teachers bring videos into ${name}.`}</p>
          <TeacherList list={list} max={max} withLang={own !== undefined && langs.length > 1} onChange={setList} />
          <FindMore search={search} onClick={() => void search.find(isReady(id) ? SEARCH[id] : name).then((found) => setList((now) => joined(now, found)))} />
          <div class="save"><button class="button main wide" disabled={!chosen(list).length} onClick={save}>Save teachers</button></div>
        </div>
      </div>
    </section>
  );
}
