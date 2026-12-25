/** What the app asks of the browser itself. Tests give a pretend one. */
export interface System {
  /** Opens the app again from the start. */
  restart: () => void;
  /** Is a newer version of the app here, waiting until every window is closed? Looks for one first. */
  newVersion: () => Promise<boolean>;
  /** Starts that version now. */
  startNewVersion: () => void;
  /** Gives the address to another app, or copies it. */
  share: (url: string) => Promise<'shared' | 'copied' | 'no'>;
  /** Did the browser promise not to clean this app's storage by itself? */
  isProtected: () => Promise<boolean>;
}

const WAIT = 15_000;
const registration = async () => (await navigator.serviceWorker?.getRegistration().catch(() => undefined)) ?? null;
/** A new version arrives in the background. */
const arrived = (worker: ServiceWorker) => new Promise<void>((done) => {
  setTimeout(done, WAIT);
  worker.addEventListener('statechange', () => { if (worker.state !== 'installing') done(); });
});

export const createSystem = (reload = () => location.reload()): System => ({
  restart: reload,
  async newVersion() {
    const r = await registration();
    if (!r) return false;
    if (!r.waiting) await r.update().catch(() => {}); // no internet: nothing to find
    if (!r.waiting && r.installing) await arrived(r.installing);
    return r.waiting !== null;
  },
  startNewVersion() {
    void registration().then((r) => {
      const next = r?.waiting;
      if (!next) return reload();
      let done = false;
      const again = () => { if (!done) { done = true; reload(); } };
      // Two signs that it has started. Now and then a browser gives neither, so the app does not wait for long.
      navigator.serviceWorker.addEventListener('controllerchange', again);
      next.addEventListener('statechange', () => { if (next.state === 'activated') again(); });
      setTimeout(again, 6000);
      next.postMessage({ type: 'SKIP_WAITING' });
    });
  },
  async share(url) {
    try {
      if (navigator.share) { await navigator.share({ url }); return 'shared'; }
      await navigator.clipboard.writeText(url);
      return 'copied';
    } catch (e) {
      return e instanceof DOMException && e.name === 'AbortError' ? 'shared' : 'no'; // the person closed the list of apps
    }
  },
  isProtected: async () => (await navigator.storage?.persisted?.()) ?? false,
});
