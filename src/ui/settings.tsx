import { useState } from 'preact/hooks';
import { subject } from '../catalog/subjects';
import type { Store } from '../store/db';
import type { Problem } from '../youtube/client';
import { BackupPart } from './backup';
import { ChannelSummary } from './channels';
import { Choices, LANGS, SCROLL_CHOICES } from './choices';
import type { AppData } from './data';
import { listed } from './format';
import { KeyField } from './key-field';
import { MoreList, type More } from './more';
import { Icon } from './parts';

export function SettingsScreen({ app, store, testKey, now, covered, problem, newVersion, onMore, onSubjects, onChannels, onRestored, onBack }: { app: AppData; covered: boolean; problem: Problem | null; newVersion: boolean; onMore: (m: More) => void; onSubjects: () => void; onChannels: () => void; onRestored: () => Promise<void>; store: Store; testKey: (key: string) => Promise<void>; now: () => number; onBack: () => void }) {
  const settings = app.data.settings!;
  const [saved, setSaved] = useState(false);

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
          <h2>Scrolling</h2>
          <Choices options={SCROLL_CHOICES} chosen={SCROLL_CHOICES.map((c) => c.id).filter((id) => settings[id] !== false)} onChange={(on) => void app.saveSettings({ ...settings, shorts: on.includes('shorts'), remind: on.includes('remind') })} />
          <h2>Backup</h2>
          <BackupPart store={store} now={now} onRestored={onRestored} />
          <h2>YouTube key</h2>
          <KeyField label="New YouTube key" action="Check and save" testKey={testKey} onGood={async (key) => { await app.saveSettings({ ...settings, key }); setSaved(true); }}>
            <p class="quiet">{saved ? 'Your new key works and is saved.' : 'A key is saved on this device. Paste a new one to replace it.'}</p>
          </KeyField>
          <h2>More</h2>
          <MoreList problem={problem} newVersion={newVersion} onOpen={onMore} />
        </div>
      </div>
    </section>
  );
}
