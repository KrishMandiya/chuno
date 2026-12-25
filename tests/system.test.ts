// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createSystem } from '../src/system';

class Worker extends EventTarget { state = 'installed'; postMessage = vi.fn(); to(state: string) { this.state = state; this.dispatchEvent(new Event('statechange')); } }
let waiting: Worker | null, container: EventTarget & { getRegistration: () => Promise<unknown> }, reload: ReturnType<typeof vi.fn<() => void>>;
beforeEach(() => {
  vi.useFakeTimers();
  waiting = new Worker();
  reload = vi.fn<() => void>();
  container = Object.assign(new EventTarget(), { getRegistration: async () => ({ waiting, installing: null, update: async () => {} }) });
  Object.defineProperty(navigator, 'serviceWorker', { value: container, configurable: true });
});
afterEach(() => { vi.useRealTimers(); Reflect.deleteProperty(navigator, 'serviceWorker'); });
const start = async () => { createSystem(reload).startNewVersion(); await vi.advanceTimersByTimeAsync(1); };

test('the new version is asked to start, and the app opens again when it has', async () => {
  await start();
  expect(waiting!.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
  expect(reload).not.toHaveBeenCalled();
  container.dispatchEvent(new Event('controllerchange'));
  waiting!.to('activated'); // the second sign must not open it twice
  await vi.advanceTimersByTimeAsync(20_000);
  expect(reload).toHaveBeenCalledTimes(1);
});
test('either sign is enough', async () => {
  await start();
  waiting!.to('activating');
  expect(reload).not.toHaveBeenCalled();
  waiting!.to('activated');
  expect(reload).toHaveBeenCalledTimes(1);
});
test('without any sign the app opens again after a few seconds', async () => {
  await start();
  await vi.advanceTimersByTimeAsync(5000);
  expect(reload).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1500);
  expect(reload).toHaveBeenCalledTimes(1);
});
test('when nothing waits any more, it opens again at once', async () => {
  waiting = null;
  await start();
  expect(reload).toHaveBeenCalledTimes(1);
  expect(await createSystem(reload).newVersion()).toBe(false);
});
