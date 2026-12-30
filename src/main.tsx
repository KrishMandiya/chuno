import '@fontsource-variable/figtree/wght.css';
import '@fontsource/mukta/devanagari-400.css';
import '@fontsource/mukta/devanagari-700.css';
import { render } from 'preact';
import { App } from './app';
import { downloadBackup } from './backup/download';
import { mountPlayer } from './player/player';
import { openStore } from './store/db';
import { createSystem } from './system';
import { Safe } from './ui/safe';
import './ui/style.css';
import { createClient } from './youtube/client';

const root = document.getElementById('app')!, system = createSystem();
Promise.resolve().then(() => openStore('focus-feed', localStorage)).then(
  (store) => render(
    <Safe onBackup={() => downloadBackup(store, Date.now())} onReload={() => location.reload()}>
      <App store={store} makeClient={(key) => createClient({ key, store })} mountPlayer={mountPlayer} quick={localStorage} now={Date.now} system={system} />
    </Safe>, root),
  (e: unknown) => { root.textContent = e instanceof DOMException && e.name === 'VersionError' ? 'Chuno has a newer version. Close every window of it, then open it again.' : 'This browser does not let the app save anything. Open it in a normal window, not a private one.'; },
);
