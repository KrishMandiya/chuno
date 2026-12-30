import type { Store } from '../store/db';
import type { Place } from '../types';

const QUICK_KEY = 'focus-feed.place';
const FORGOTTEN = 0;
/** Less than this is only a look. */
export const MIN_SECONDS = 10;

export interface PlacesOptions {
  store: Pick<Store, 'places' | 'savePlace' | 'forgetPlace' | 'wasDeleted'>;
  /** localStorage: it saves at once, even while the phone is closing the app. */
  quick: Storage;
  now: () => number;
}
export type Places = ReturnType<typeof createPlaces>;

/** Remembers where each video stopped. */
export function createPlaces({ store, quick, now }: PlacesOptions) {
  function save(p: Place, inStore: () => Promise<void>) {
    if (store.wasDeleted()) return; // the person deleted everything, maybe in another window
    void inStore();
    try { quick.setItem(QUICK_KEY, JSON.stringify(p)); } catch { /* the database copy is enough */ }
  }
  function readQuick(): Place | null {
    try {
      const p = JSON.parse(quick.getItem(QUICK_KEY) ?? 'null');
      return p && typeof p.id === 'string' && Number.isFinite(p.at) && Number.isFinite(p.when) ? p : null;
    } catch { return null; }
  }
  function forget(id: string): null {
    save({ id, at: FORGOTTEN, when: now() }, () => store.forgetPlace(id));
    return null;
  }
  return {
    async load(): Promise<Map<string, Place>> {
      const places = new Map((await store.places()).map((p) => [p.id, p]));
      const last = readQuick();
      if (last && last.when >= (places.get(last.id)?.when ?? 0)) {
        if (last.at === FORGOTTEN) { places.delete(last.id); void store.forgetPlace(last.id); }
        else { places.set(last.id, last); void store.savePlace(last); }
      }
      return places;
    },
    /** The first and last 10 seconds are not worth remembering. */
    remember(id: string, at: number, seconds: number): Place | null {
      if (at < MIN_SECONDS || at > seconds - MIN_SECONDS) return forget(id);
      const place = { id, at: Math.floor(at), when: now() };
      save(place, () => store.savePlace(place));
      return place;
    },
    forget,
    /** Nothing may be left when a person deletes everything. */
    clear() { try { quick.removeItem(QUICK_KEY); } catch { /* it was never allowed to save */ } },
    /** Brings back a place that was forgotten a moment ago. */
    restore(place: Place) { save(place, () => store.savePlace(place)); },
  };
}
