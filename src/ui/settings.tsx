import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { Store } from '../store/db';
import type { Problem } from '../youtube/client';
import { channelCount } from './channels';
import { LANGS } from './choices';
import type { AppData } from './data';
import { KEY_PROBLEMS, type Part } from './parts-of-settings';
import { Icon } from './parts';

/** Opens a screen. What is chosen now stands at the right. */
function Row({ name, value, note, onOpen }: { name: string; value?: string; /** Something to look at now. */ note?: boolean; onOpen: () => void }) {
  return <li><button onClick={onOpen}><b>{name}</b>{value && <span class={`value${note ? ' note' : ''}`}>{value}</span>}<Icon name="on" /></button></li>;
}
function Switch({ name, text, on, onChange }: { name: string; text: string; on: boolean; onChange: (on: boolean) => void }) {
  return <li><label><span><b>{name}</b><span class="quiet">{text}</span></span><input type="checkbox" role="switch" checked={on} onChange={() => onChange(!on)} /></label></li>;
}
const Group = ({ name, children }: { name: string; children: ComponentChildren }) => <><h2>{name}</h2><ul>{children}</ul></>;

interface SettingsProps {
  app: AppData; store: Store; covered: boolean; problem: Problem | null; newVersion: boolean;
  onPart: (p: Part) => void; onSubjects: () => void; onChannels: () => void; onBack: () => void;
}
/** One short list. Every row says how it is now, and opens a screen of its own. */
export function SettingsScreen({ app, store, covered, problem, newVersion, onPart, onSubjects, onChannels, onBack }: SettingsProps) {
  const settings = app.data.settings!, badKey = problem !== null && KEY_PROBLEMS.includes(problem);
  const [backup, setBackup] = useState<number | null>(null);
  useEffect(() => { void store.backupAt().then(setBackup); }, [covered]); // it can have changed on the screen above
  const set = (name: 'shorts' | 'remind' | 'revise') => (on: boolean) => void app.saveSettings({ ...app.current().settings!, [name]: on });

  return (
    <section class="screen" aria-label="Settings" aria-hidden={covered || undefined} inert={covered}>
      <div class="inner">
        <div class="bar"><button class="back" onClick={onBack}><Icon name="back" />Back to feed</button></div>
        <div class="body settings">
          <h1>Settings</h1>
          <Group name="Learning">
            <Row name="Subjects" value={String(settings.subjects.length || 'None')} onOpen={onSubjects} />
            <Row name="Language" value={LANGS.filter((l) => settings.langs.includes(l.id)).map((l) => l.name).join(', ')} onOpen={() => onPart('language')} />
            <Row name="Channels" value={String(channelCount(app.data))} onOpen={onChannels} />
            <Switch name="Revise" text="Asks what you learned, and again later" on={settings.revise !== false} onChange={set('revise')} />
          </Group>
          <Group name="Scrolling">
            <Switch name="Shorts" text="A tab with short videos" on={settings.shorts !== false} onChange={set('shorts')} />
            <Switch name="Scroll reminder" text="After 20 minutes without a video" on={settings.remind !== false} onChange={set('remind')} />
          </Group>
          <Group name="Your data">
            <Row name="Backup" value={backup ? new Date(backup).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'None yet'} onOpen={() => onPart('backup')} />
            <Row name="YouTube key" value={badKey ? 'Does not work' : 'Works'} note={badKey} onOpen={() => onPart('key')} />
            <Row name="Delete my data" onOpen={() => onPart('delete')} />
          </Group>
          <Group name="Help">
            <Row name="Status" value={newVersion ? 'New version' : problem === 'offline' ? 'Offline' : problem ? 'Needs a look' : 'Everything works'} note={newVersion || (problem !== null && problem !== 'offline')} onOpen={() => onPart('status')} />
            <Row name="Limit Instagram and YouTube" onOpen={() => onPart('limits')} />
            <Row name="Help someone start" onOpen={() => onPart('friend')} />
            <Row name="Privacy" onOpen={() => onPart('privacy')} />
          </Group>
        </div>
      </div>
    </section>
  );
}
