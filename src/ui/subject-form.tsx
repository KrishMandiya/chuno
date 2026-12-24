import { useEffect, useState } from 'preact/hooks';
import { SUBJECTS } from '../catalog/subjects';
import { judgeWords } from '../feed/judge';
import type { Store } from '../store/db';
import { cleanSteps, findTeachers, MAX_STEPS, MAX_TEACHERS } from '../subjects/own';
import type { Lang, OwnId, OwnSubject } from '../types';
import { YouTubeError, type Client, type Problem } from '../youtube/client';
import { nextReset, pacificDate } from '../youtube/usage';
import type { AppData } from './data';
import { useChannelNames } from './channels';
import { videoCount } from './format';
import { PROBLEMS } from './message';
import { Icon, Sheet } from './parts';
import { searchesLeft } from './search';
import { MAX_NAME } from './to-course';

const LANG: Record<Lang, string> = { hinglish: 'Hinglish', english: 'English' };
const SEARCHES = 2;
interface Teacher { id: string; name: string; lang: Lang; /** How much this person teaches it, and an example. */ about: string[]; on: boolean }
interface FormProps { app: AppData; store: Store; makeClient: () => Client; now: () => number; online: boolean; onBack: () => void }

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
      return found.map(({ id, name: by, lang, examples, newest }) => ({ id, name: by, lang, on: false, about: newest ? [`${newest.about} of ${newest.of} videos fit`, examples[0]!] : examples.slice(0, 2) }));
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

function TeacherList({ list, withLang, onChange }: { list: Teacher[]; withLang: boolean; onChange: (list: Teacher[]) => void }) {
  const full = list.filter((t) => t.on).length >= MAX_TEACHERS;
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
          <p class="quiet">{`Up to ${MAX_STEPS} steps. Use words that teachers write in their titles, because a video goes to the step with the same words.`}</p>
        </div>
      )}
    </>
  );
}
const chosen = (list: Teacher[]) => list.filter((t) => t.on).map(({ id, lang }) => ({ id, lang }));

/** A new subject in three parts: its name, its teachers and its steps. */
export function NewSubject({ part: asked, onPart, onAdded, ...rest }: FormProps & { part: 1 | 2 | 3; onPart: (p: 2 | 3) => void; onAdded: (s: { id: OwnId; followed: boolean }, name: string) => void }) {
  const { app, onBack } = rest, { langs } = app.data.settings!;
  const [name, setName] = useState('');
  const [list, setList] = useState<Teacher[]>([]);
  const [steps, setSteps] = useState<Steps>({ own: false, text: '' });
  const search = useSearch(rest), called = name.trim().replace(/\s+/g, ' ');
  const part = list.length ? asked : 1; // the phone's Forward can lead here without a name

  async function find(e: Event) {
    e.preventDefault();
    const same = [...SUBJECTS, ...app.data.mine].find((s) => s.name.toLowerCase() === called.toLowerCase());
    if (same) return search.setTrouble(`${same.name} is in your list already.`);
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
            <form onSubmit={(e) => void find(e)}>
              <h1>Add your own subject</h1>
              <label class="field">What do you want to get better at?
                <input type="text" maxLength={MAX_NAME} autocomplete="off" enterkeyhint="search" placeholder="For example, Photoshop" value={name} onInput={(e) => { setName(e.currentTarget.value); search.setTrouble(null); }} />
              </label>
              {search.trouble && <p class="trouble" role="alert">{search.trouble}</p>}
              <button class="button main wide" disabled={!called || search.busy}>{search.busy ? 'Searching' : 'Find teachers'}</button>
              <p class="quiet">{`The app searches YouTube for people who teach this.${search.left === null ? '' : ` It uses ${SEARCHES} of your ${search.left} searches left today.`}`}</p>
            </form>
          )}
          {part === 2 && (
            <>
              <h1>Choose your teachers</h1>
              <p class="quiet">{`Tick three to five people. The number shows how many of their newest videos are about ${called}.${langs.length > 1 ? ' Tap a language if it is wrong.' : ''}`}</p>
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

/** Changes an own subject, or deletes it. */
export function EditSubject({ own, onSaved, onDelete, ...rest }: FormProps & { own: OwnSubject; onSaved: () => void; onDelete: () => void }) {
  const { app, onBack } = rest, { settings, videos } = app.data, { langs, subjects } = settings!;
  const nameOf = useChannelNames(app.data);
  const [name, setName] = useState(own.name);
  const [steps, setSteps] = useState<Steps>({ own: own.steps.length > 0, text: own.steps.join('\n') });
  const [asking, setAsking] = useState(false);
  const [list, setList] = useState<Teacher[]>(() => own.teachers.map((t) => {
    const lessons = [...videos.values()].filter((v) => v.channelId === t.id && v.subject === own.id && judgeWords(v).ok);
    return { ...t, name: nameOf(t.id), on: true, about: [`${videoCount(lessons.length)} about ${own.name}`, ...lessons.slice(0, 1).map((v) => v.title)] };
  }));
  const search = useSearch(rest), called = name.trim().replace(/\s+/g, ' '), only = subjects.length === 1 && subjects[0] === own.id;

  const save = () => { app.changeSubject({ ...own, name: called, teachers: chosen(list), steps: stepsOf(steps) }); onSaved(); };
  return (
    <section class="screen" aria-label="Edit subject">
      <div class="inner">
        <div class="bar"><button class="back" onClick={onBack}><Icon name="back" />Back to subjects</button></div>
        <div class="body subject-form">
          <h1>{`Edit ${own.name}`}</h1>
          <label class="field">Name of the subject
            <input type="text" maxLength={MAX_NAME} autocomplete="off" enterkeyhint="done" value={name} onInput={(e) => setName(e.currentTarget.value)} />
          </label>
          <h2>Teachers</h2>
          <TeacherList list={list} withLang={langs.length > 1} onChange={setList} />
          <FindMore search={search} onClick={() => void search.find(called || own.name).then((found) => setList((now) => joined(now, found)))} />
          <h2>Steps</h2>
          <StepChoice steps={steps} onChange={setSteps} />
          <button class="button main wide" disabled={!called || !chosen(list).length || (steps.own && !stepsOf(steps).length)} onClick={save}>Save changes</button>
          <button class="button wide delete-text" disabled={only} onClick={() => setAsking(true)}>Delete this subject</button>
          {only && <p class="quiet">Turn on another subject before you delete this one.</p>}
        </div>
      </div>
      {asking && (
        <Sheet onClose={() => setAsking(false)}>
          <h2>{`Delete ${own.name}?`}</h2>
          <p class="quiet">Its teachers and steps will be gone. Videos you finished or saved stay.</p>
          <div class="buttons">
            <button class="button" onClick={() => setAsking(false)}>Keep it</button>
            <button class="button delete" onClick={() => { setAsking(false); onDelete(); }}>Delete</button>
          </div>
        </Sheet>
      )}
    </section>
  );
}
