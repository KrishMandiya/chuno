import { useState } from 'preact/hooks';
import { MAX_FOLLOWED } from '../subjects/followed';
import type { Lang, ReadyId, Settings } from '../types';
import { Choices, LANGS, SUBJECT_CHOICES } from './choices';
import { KeyField } from './key-field';
import { PrivacyText } from './privacy';

/** Stands for a subject the person makes right after setup. */
const OWN = 'own';
const OWN_CHOICE = { id: OWN, name: 'Something else', text: 'Make your own subject about anything, right after setup' } as const;

/** First-time setup: privacy, key, subjects, language. Nothing is chosen for the person. */
export function Setup({ testKey, now, onFinish }: { testKey: (key: string) => Promise<void>; now: () => number; onFinish: (s: Settings, makeOwn: boolean) => void }) {
  const [part, setPart] = useState(1);
  const [agreed, setAgreed] = useState(false);
  const [privacyAt, setPrivacyAt] = useState(0);
  const [key, setKey] = useState('');
  const [subjects, setSubjects] = useState<(ReadyId | typeof OWN)[]>([]);
  const [langs, setLangs] = useState<Lang[]>(LANGS.map((l) => l.id));
  const next = (e: Event, then: () => void) => { e.preventDefault(); then(); };

  return (
    <div class="setup">
      <p class="quiet">Setup, part {part} of 4</p>
      {part === 1 && (
        <form onSubmit={(e) => next(e, () => { setPrivacyAt(now()); setPart(2); })}>
          <h1>Before you start</h1>
          <PrivacyText />
          <div class="choices"><label><input type="checkbox" checked={agreed} onChange={() => setAgreed(!agreed)} /><span>I agree to this privacy page and the YouTube Terms</span></label></div>
          <button class="button main wide" disabled={!agreed}>Continue</button>
        </form>
      )}
      {part === 2 && (
        <KeyField label="Your YouTube key" action="Check my key" testKey={testKey} onGood={(k) => { setKey(k); setPart(3); }}>
          <h1>Add your YouTube key</h1>
          <p class="quiet">The key lets the app get videos for you. It is free, and it stays on this device.</p>
        </KeyField>
      )}
      {part === 3 && (
        <form onSubmit={(e) => next(e, () => setPart(4))}>
          <h1>Choose your subjects</h1>
          <p class="quiet">Choose up to {MAX_FOLLOWED}. Later you can change everything in them, or remove them.</p>
          <Choices options={[...SUBJECT_CHOICES, OWN_CHOICE]} chosen={subjects} onChange={setSubjects} max={MAX_FOLLOWED} />
          <button class="button main wide" disabled={!subjects.length}>Continue</button>
        </form>
      )}
      {part === 4 && (
        <form onSubmit={(e) => next(e, () => onFinish({ key, privacyAt, subjects: subjects.filter((s) => s !== OWN), focus: [], langs }, subjects.includes(OWN)))}>
          <h1>Choose your language</h1>
          <Choices options={LANGS} chosen={langs} onChange={setLangs} />
          <button class="button main wide" disabled={!langs.length}>Start</button>
        </form>
      )}
    </div>
  );
}
