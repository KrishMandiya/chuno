import { useEffect, useState } from 'preact/hooks';
import { cutLinks, readFiles } from '../youtube/links';
import { Icon } from './parts';

const FIRST = 5;
/** Opens outside the app, and does not tell the website where the person came from. */
const out = { target: '_blank', rel: 'noopener noreferrer' };

/** What the creator wrote under the video: first the files, and all of it after a tap. */
export function About({ id, load }: { id: string; load: (id: string) => Promise<string> }) {
  const [text, setText] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState(false);
  const get = () => { setFailed(false); load(id).then(setText, () => setFailed(true)); };
  useEffect(get, []);

  if (failed) return <p class="quiet topics-note">The description could not be loaded. <button class="link" onClick={get}>Try again</button></p>;
  if (text === null) return <p class="quiet topics-note">Looking for files and links</p>;
  if (!text.trim()) return <p class="quiet topics-note">The creator wrote no description.</p>;
  const files = readFiles(text);
  return (
    <>
      <h2 id="files">Files and links</h2>
      {files.length > 0 ? (
        <>
          <ul class="files" aria-labelledby="files">
            {files.slice(0, all ? undefined : FIRST).map((f) => (
              <li key={f.url}><a href={f.url} {...out}><Icon name="link" /><span><b>{f.name}</b><span class="quiet">{f.site}</span></span></a></li>
            ))}
          </ul>
          {!all && files.length > FIRST && <button class="link" onClick={() => setAll(true)}>Show all {files.length} files</button>}
          <p class="quiet files-note">They open outside Chuno. Open only what you trust.</p>
        </>
      ) : <p class="quiet">No files found for this video.</p>}
      <button class="link" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide the description' : 'Show the full description'}</button>
      {open && <div class="description">{cutLinks(text).map((p, i) => (p.url ? <a key={i} href={p.url} {...out}>{p.text}</a> : p.text))}</div>}
    </>
  );
}
