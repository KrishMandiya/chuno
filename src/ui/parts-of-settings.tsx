import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { APP } from '../../app.config';
import { downloadBackup } from '../backup/download';
import type { Store, UpdateNote, Usage } from '../store/db';
import type { System } from '../system';
import { YouTubeError, type Problem } from '../youtube/client';
import { DAILY_SEARCHES, DAILY_UNITS, nextReset, pacificDate } from '../youtube/usage';
import { BackupPart } from './backup';
import { Choices, LANGS } from './choices';
import type { AppData } from './data';
import { KeyField } from './key-field';
import { PROBLEMS, siteAddress } from './message';
import { Icon, Sheet } from './parts';
import { PrivacyText } from './privacy';
import { searchesLeft } from './search';

/** The screens that open from Settings. */
const PARTS = {
  language: 'Language', backup: 'Backup', key: 'YouTube key', delete: 'Delete my data',
  status: 'Status', limits: 'Limit Instagram and YouTube', friend: 'Help someone start', privacy: 'Privacy',
};
export type Part = keyof typeof PARTS;
export const isPart = (x: unknown): x is Part => typeof x === 'string' && Object.hasOwn(PARTS, x);
export const KEY_PROBLEMS: Problem[] = ['bad-key', 'blocked-site', 'api-off'];

export interface PartProps {
  app: AppData; store: Store; system: System; now: () => number; testKey: (key: string) => Promise<void>;
  problem: Problem | null; updating: boolean; newVersion: boolean; onUpdate: () => Promise<void>; onRestored: () => Promise<void>; onDelete: () => Promise<void>; onBack: () => void;
}
export function SettingsPart({ part, ...props }: PartProps & { part: Part }) {
  const name = PARTS[part];
  return (
    <section class="screen" aria-label={name}>
      <div class="inner">
        <div class="bar"><button class="back" onClick={props.onBack}><Icon name="back" />Back to Settings</button></div>
        <div class="body guide">
          <h1>{name}</h1>
          {part === 'language' ? <Language {...props} /> : part === 'backup' ? <BackupPart {...props} /> : part === 'key' ? <Key {...props} /> : part === 'delete' ? <DeleteAll {...props} />
            : part === 'status' ? <Status {...props} /> : part === 'limits' ? <Limits /> : part === 'friend' ? <Friend {...props} /> : <PrivacyText />}
        </div>
      </div>
    </section>
  );
}

function Language({ app }: PartProps) {
  const settings = app.data.settings!;
  return (
    <>
      <p class="quiet">The app shows videos in the languages you tick.</p>
      <Choices keepOne options={LANGS} chosen={settings.langs} onChange={(langs) => void app.saveSettings({ ...settings, langs })} />
    </>
  );
}

function Key({ app, testKey }: PartProps) {
  const [saved, setSaved] = useState(false);
  return (
    <KeyField label="New YouTube key" action="Check and save" testKey={testKey} onGood={async (key) => { await app.saveSettings({ ...app.current().settings!, key }); setSaved(true); }}>
      <p class="quiet">{saved ? 'Your new key works and is saved.' : 'A key is saved on this device. Paste a new one only to replace it.'}</p>
    </KeyField>
  );
}

const when = (at: number) => new Date(at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const day = (at: number | string) => new Date(at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

function Status({ app, store, system, now, testKey, problem, updating, newVersion, onUpdate }: PartProps) {
  const { data } = app;
  const [saved, setSaved] = useState<{ usage: Usage; note: UpdateNote; backup: number | null; safe: boolean } | null>(null);
  const [keyTrouble, setKeyTrouble] = useState<Problem | null>(null);
  const [checking, setChecking] = useState(false);
  const [starting, setStarting] = useState(false);
  useEffect(() => {
    void Promise.all([store.usage(pacificDate(now())), store.note(), store.backupAt(), system.isProtected()]).then(([usage, note, backup, safe]) => setSaved({ usage, note, backup, safe }));
  }, [data.videos, checking, updating]);

  async function check() {
    setChecking(true);
    try {
      await testKey(data.settings!.key);
      setKeyTrouble(null);
      await onUpdate();
    } catch (e) {
      setKeyTrouble(e instanceof YouTubeError ? e.problem : 'other');
    } finally {
      setChecking(false);
    }
  }
  const trouble = problem === 'offline' ? problem : keyTrouble ?? problem, busy = checking || updating;
  const facts = saved && [
    ['YouTube key', trouble && KEY_PROBLEMS.includes(trouble) ? 'Does not work' : 'Works'],
    ['Last update', saved.note.at ? when(saved.note.at) : 'Not yet'],
    ['Searches left today', `${searchesLeft(saved.usage)} of ${DAILY_SEARCHES}`],
    ['New searches start', new Date(nextReset(now())).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })],
    ['Daily limit used', `${Math.min(100, Math.round((saved.usage.units / DAILY_UNITS) * 100))}%`],
    ['Videos on this device', data.videos.size.toLocaleString('en-IN')],
    ['Last backup', saved.backup ? day(saved.backup) : 'None yet'],
    ['Safe from automatic cleaning', saved.safe ? 'Yes' : 'No, so make backups'],
    ['Version', __VERSION__.date ? `${day(__VERSION__.date)}, ${__VERSION__.id}` : 'Unknown'],
  ];
  return (
    <>
      {newVersion && (
        <div class="panel large ask">
          <h2>A new version of the app is ready</h2>
          <p class="quiet">It takes a few seconds. Everything you saved stays.</p>
          <button class="button main wide" disabled={starting} onClick={() => { setStarting(true); system.startNewVersion(); }}>{starting ? 'Starting' : 'Start the new version'}</button>
        </div>
      )}
      <div class={`state${busy || trouble ? ' bad' : ''}`} role="status">
        <Icon name={busy ? 'dots' : trouble ? 'no' : 'tick'} />
        <div>
          <h2>{busy ? 'Checking' : trouble ? PROBLEMS[trouble].title : 'Everything works'}</h2>
          <p class="quiet">{busy ? 'Looking for new videos too.' : trouble ? PROBLEMS[trouble].text : 'Your key works, and new videos arrive.'}</p>
          {!busy && trouble === 'blocked-site' && <code>{siteAddress()}</code>}
        </div>
      </div>
      <button class="button wide" disabled={busy || trouble === 'offline'} onClick={() => void check()}>Check now</button>
      {facts && <dl class="facts">{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>}
    </>
  );
}

const Steps = ({ children }: { children: ComponentChildren }) => <ol class="steps-text">{children}</ol>;

/** From the help pages of Google, YouTube and Instagram. Checked on 25 December 2026. */
function Limits() {
  return (
    <>
      <p class="quiet">Chuno cannot block other apps, but your phone can. A limit on the YouTube app does not stop your lessons here.</p>
      <h2>A daily limit that closes the app</h2>
      <Steps>
        <li>Open the <b>Settings</b> of your phone.</li>
        <li>Tap <b>Digital Wellbeing</b>, then <b>App timers</b>. If you don't see it, search in Settings for “wellbeing”.</li>
        <li>Set a time for Instagram, for example 15 minutes. Then do the same for YouTube.</li>
      </Steps>
      <p>When the time is over, the app closes until midnight. You can delete the timer, but that takes a few taps, and those taps make you think.</p>
      <h2>No Shorts in the YouTube app</h2>
      <Steps>
        <li>In the YouTube app, tap <b>You</b>, then <b>Settings</b>.</li>
        <li>Tap <b>Time management</b>, then <b>Shorts feed limit</b>.</li>
        <li>Choose <b>0 minutes</b>.</li>
      </Steps>
      <p>YouTube then shows a message in place of Shorts. It can be tapped away.</p>
      <h2>A reminder in Instagram</h2>
      <Steps>
        <li>Open your profile, and tap the menu at the top right.</li>
        <li>Tap <b>Time management</b>, then <b>Daily limit</b>.</li>
      </Steps>
      <p>This is only a reminder. It works best together with the daily limit of your phone.</p>
      <h2>Make the good choice the easy one</h2>
      <Steps>
        <li>Take Instagram and YouTube off your home screen, and put Chuno there.</li>
        <li>Turn off their notifications: hold the icon, tap <b>App info</b>, then <b>Notifications</b>.</li>
      </Steps>
      <p class="quiet">Names can be a little different on your phone. Checked in December 2026.</p>
    </>
  );
}

function Friend({ system }: PartProps) {
  const address = `${location.origin}${APP.path}`;
  const [said, setSaid] = useState('');
  const share = async () => { const how = await system.share(address); setSaid(how === 'copied' ? 'The address is copied. Paste it in a message.' : how === 'no' ? 'Copy the address above and send it.' : ''); };
  return (
    <>
      <p class="quiet">{`${APP.name} is free for everybody. A new person needs about fifteen minutes to:`}</p>
      <Steps>
        <li>Open this address in Chrome:<br /><code>{address}</code></li>
        <li>Put it on the phone like an app: tap the menu <b>⋮</b>, then <b>Add to Home screen</b>, then <b>Install</b>.</li>
        <li>Get a free YouTube key of their own. That is easiest on a computer. <a href={`${APP.code}/blob/main/docs/youtube-key-guide.md`} target="_blank" rel="noopener">Every step, with links</a></li>
        <li>Choose subjects, or make one about anything.</li>
      </Steps>
      <button class="button main wide" onClick={() => void share()}>{`Share ${APP.name}`}</button>
      {said && <p role="status">{said}</p>}
      <p>Never give your own key away. Others would use up your searches, and YouTube does not allow it.</p>
    </>
  );
}

function DeleteAll({ store, now, onDelete }: PartProps) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState('');
  const backup = () => void downloadBackup(store, now()).then(() => setSaid('The backup is in Downloads.'), () => setSaid('The backup could not be made. Close the app, open it again, and try once more.'));
  async function go() {
    setBusy(true);
    try { await onDelete(); } catch { setSaid('It could not be deleted. Close every other window of this app, and try again.'); setAsking(false); setBusy(false); }
  }
  return (
    <>
      <p>This deletes everything that Chuno keeps on this device:</p>
      <ul class="steps-text">
        <li>your YouTube key</li>
        <li>your subjects, steps, courses and topics</li>
        <li>your progress and saved videos</li>
      </ul>
      <p>This changes nothing at YouTube. What YouTube and Google keep about you is in <a href="https://myactivity.google.com/product/youtube" target="_blank" rel="noopener">your Google account</a>.</p>
      <button class="button wide" onClick={backup}>Save a backup first</button>
      <button class="button wide delete" onClick={() => setAsking(true)}>Delete everything</button>
      {said && <p role="status">{said}</p>}
      {asking && (
        <Sheet onClose={() => setAsking(false)}>
          <h2>Delete everything?</h2>
          <p class="quiet">This cannot be undone. Only a backup file can bring it back, without the key.</p>
          <div class="buttons">
            <button class="button" onClick={() => setAsking(false)}>Keep my data</button>
            <button class="button delete" disabled={busy} onClick={() => void go()}>Delete everything</button>
          </div>
        </Sheet>
      )}
    </>
  );
}
