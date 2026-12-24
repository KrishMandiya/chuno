import '@fontsource-variable/figtree/wght.css';
import '@fontsource/mukta/devanagari-400.css';
import '@fontsource/mukta/devanagari-700.css';
import { render } from 'preact';
import { App } from './app';
import { mountPlayer } from './player/player';
import { openStore } from './store/db';
import './ui/style.css';
import { createClient } from './youtube/client';

const root = document.getElementById('app')!;
openStore().then(
  (store) => render(<App store={store} makeClient={(key) => createClient({ key, store })} mountPlayer={mountPlayer} quick={localStorage} now={Date.now} />, root),
  () => { root.textContent = 'This browser does not let the app save anything. Open it in a normal window, not a private one.'; },
);
