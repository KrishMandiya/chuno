import type { ComponentChildren } from 'preact';
import { useErrorBoundary, useState } from 'preact/hooks';

/** Takes the place of the app when a mistake in it stops a screen. What was saved is still there. */
export function Safe({ children, onBackup, onReload }: { children: ComponentChildren; onBackup: () => Promise<void>; onReload: () => void }) {
  const [error] = useErrorBoundary((e) => console.error(e));
  const [said, setSaid] = useState('');
  if (!error) return <>{children}</>;
  const save = () => void onBackup().then(() => setSaid('The file goes to Downloads.'), () => setSaid('The backup could not be made.'));
  return (
    <main><div class="message" role="alert">
      <h2>Something went wrong</h2>
      <p class="quiet">Your lessons and progress are still on this device.</p>
      <button class="button main" onClick={onReload}>Open Chuno again</button>
      <button class="button" onClick={save}>Save a backup</button>
      {said && <p role="status">{said}</p>}
    </div></main>
  );
}
