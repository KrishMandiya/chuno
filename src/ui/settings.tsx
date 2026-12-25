import { useEffect, useState } from 'preact/hooks';
import { subject } from '../catalog/subjects';
import type { Store, UpdateNote, Usage } from '../store/db';
import type { Problem } from '../youtube/client';
import { DAILY_SEARCHES, DAILY_UNITS, pacificDate } from '../youtube/usage';
import { BackupPart } from './backup';
import { ChannelSummary } from './channels';
import { Choices, LANGS, SHORTS_CHOICE } from './choices';
import type { AppData } from './data';
import { listed } from './format';
import { KeyField } from './key-field';
import { PROBLEMS } from './message';
import { Icon } from './parts';
import { PrivacyText } from './privacy';
import { searchesLeft } from './search';

export function SettingsScreen({ app, store, testKey, now, covered, onSubjects, onChannels, onRestored, onBack }: { app: AppData; covered: boolean; onSubjects: () => void; onChannels: () => void; onRestored: () => Promise<void>; store: Store; testKey: (key: string) => Promise<void>; now: () => number; onBack: () => void }) {
  const settings = app.data.settings!;
  const [status, setStatus] = useState<{ usage: Usage; note: UpdateNote } | null>(null);
  const [saved, setSaved] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  useEffect(() => { void Promise.all([store.usage(pacificDate(now())), store.note()]).then(([usage, note]) => setStatus({ usage, note })); }, [app.data.videos]);

  return (
    <section class="screen" aria-label="Settings" aria-hidden={covered || undefined} inert={covered}>
      <div class="inner">
        <div class="bar"><button class="back" onClick={onBack}><Icon name="back" />Back to feed</button></div>
        <div class="body">
          <h1>Settings</h1>
          <h2>Subjects</h2>
          <p class="quiet">{settings.subjects.length ? `You follow ${listed(settings.subjects.map((id) => subject(id).name))}.` : 'You follow no subject yet.'}</p>
          <button class="button wide" onClick={onSubjects}>Change subjects</button>
          <h2>Language</h2>
          <Choices keepOne options={LANGS} chosen={settings.langs} onChange={(langs) => void app.saveSettings({ ...settings, langs })} />
          <h2>Your channels</h2>
          <ChannelSummary app={app} onOpen={onChannels} />
          <h2>Menu</h2>
          <Choices options={SHORTS_CHOICE} chosen={settings.shorts === false ? [] : ['on']} onChange={(c) => void app.saveSettings({ ...settings, shorts: c.length > 0 })} />
          <h2>Backup</h2>
          <BackupPart store={store} now={now} onRestored={onRestored} />
          <h2>YouTube key</h2>
          <KeyField label="New YouTube key" action="Check and save" testKey={testKey} onGood={async (key) => { await app.saveSettings({ ...settings, key }); setSaved(true); }}>
            <p class="quiet">{saved ? 'Your new key works and is saved.' : 'A key is saved on this device. Paste a new one to replace it.'}</p>
          </KeyField>
          <h2>Status</h2>
          {status && <ul class="status">
            <li>{`Last update: ${status.note.at ? new Date(status.note.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : 'not yet'}`}</li>
            <li>{`${status.usage.units.toLocaleString('en-US')} of ${DAILY_UNITS.toLocaleString('en-US')} units used today`}</li>
            <li>{`${searchesLeft(status.usage)} of ${DAILY_SEARCHES} searches left today`}</li>
            <li>{`Last problem: ${status.note.error ? PROBLEMS[status.note.error as Problem]?.title ?? status.note.error : 'none'}`}</li>
          </ul>}
          <h2>About</h2>
          <button class="button wide" aria-expanded={privacy} onClick={() => setPrivacy(!privacy)}>Privacy</button>
          {privacy && <PrivacyText />}
        </div>
      </div>
    </section>
  );
}
