import type { ComponentChildren } from 'preact';
import type { Problem } from '../youtube/client';

export type Fix = 'settings' | 'address' | 'again' | null;
export const PROBLEMS: Record<Problem, { title: string; text: string; fix: Fix }> = {
  // The line above a saved feed adds that the feed still works.
  offline: { title: 'You are offline', text: 'You can scroll the feed. Videos need internet.', fix: null },
  'bad-key': { title: 'Your YouTube key does not work', text: 'Check it in Settings or paste a new one.', fix: 'settings' },
  'blocked-site': { title: 'Your key does not allow this website', text: 'Add this address to the key in Google Cloud, then try again.', fix: 'address' },
  'api-off': { title: 'YouTube is not turned on for your key', text: 'Turn on YouTube Data API v3 in Google Cloud.', fix: 'settings' },
  limit: { title: "Today's YouTube limit is used up", text: 'New videos will load tomorrow.', fix: null },
  server: { title: 'YouTube did not answer', text: 'The app will try again later.', fix: 'again' },
  other: { title: 'YouTube did not answer', text: 'The app will try again later.', fix: 'again' },
};
export const siteAddress = () => `${location.origin}/*`;

/** A message in place of the feed. */
export function Message({ title, text, children }: { title: string; text: string; children?: ComponentChildren }) {
  return (
    <div class="message" role="status">
      <h2>{title}</h2>
      <p class="quiet">{text}</p>
      {children}
    </div>
  );
}
/** A slim line above the feed. */
export function Line({ title, text, children }: { title: string; text: string; children?: ComponentChildren }) {
  return (
    <div class="line" role="status">
      <p><b>{title}</b> <span>{text}</span></p>
      {children}
    </div>
  );
}
