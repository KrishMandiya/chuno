import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { YouTubeError, type Problem } from '../youtube/client';
import { PROBLEMS, siteAddress } from './message';

/** Asks for a YouTube key and checks it. The key is only passed on when it works. */
export function KeyField({ label, action, testKey, onGood, children }: { label: string; action: string; testKey: (key: string) => Promise<void>; onGood: (key: string) => void | Promise<void>; children?: ComponentChildren }) {
  const [text, setText] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | 'empty' | null>(null);

  async function check(e: Event) {
    e.preventDefault();
    const key = text.replace(/\s+/g, ''); // a copied key often brings a space or a line break
    if (!key) return setProblem('empty');
    setBusy(true);
    setProblem(null);
    try {
      await testKey(key);
      setText('');
      await onGood(key);
    } catch (x) {
      setProblem(x instanceof YouTubeError ? x.problem : 'other');
    } finally {
      setBusy(false);
    }
  }
  const said = problem && problem !== 'empty' ? PROBLEMS[problem] : null;
  return (
    <form onSubmit={check}>
      {children}
      <div class="secret">
        <label class="field">
          <span>{label}</span>
          <input {...(show ? { type: 'text' as const } : { type: 'password' as const })} value={text} onInput={(e) => setText(e.currentTarget.value)} autocomplete="off" autocapitalize="off" spellcheck={false} />
        </label>
        <button type="button" aria-label={show ? 'Hide the key' : 'Show the key'} onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button>
      </div>
      {problem === 'empty' && <p class="trouble" role="alert">Paste your key first.</p>}
      {said && (
        <div class="trouble" role="alert">
          <b>{problem === 'offline' ? 'You are offline' : said.title}</b>
          <p>{problem === 'offline' ? 'Connect to the internet and try again.' : problem === 'bad-key' ? 'Copy the whole key again.' : said.text}</p>
        </div>
      )}
      <details class="help" open={problem === 'blocked-site'}>
        <summary>How do I get a key?</summary>
        <ol>
          <li>Create a project in <a href="https://console.cloud.google.com/projectcreate" target="_blank" rel="noopener">Google Cloud</a>. It is free.</li>
          <li>Turn on <a href="https://console.cloud.google.com/apis/library/youtube.googleapis.com" target="_blank" rel="noopener">YouTube Data API v3</a>.</li>
          <li>Create an API key on the <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noopener">Credentials page</a>.</li>
          <li>Limit it to YouTube Data API v3 and to this website:<br /><code>{siteAddress()}</code></li>
        </ol>
      </details>
      <button class="button main wide" disabled={busy}>{busy ? 'Checking' : action}</button>
    </form>
  );
}
