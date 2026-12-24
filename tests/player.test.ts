// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

beforeEach(() => { vi.useFakeTimers(); vi.resetModules(); document.head.replaceChildren(); delete window.YT; });
afterEach(() => vi.useRealTimers());
const options = { id: 'a', start: 0, onState: () => {}, onError: vi.fn() };

test('when the player never gets ready, the app says so, and the next video tries again', async () => {
  const { mountPlayer, NOT_LOADED } = await import('../src/player/player');
  const onError = vi.fn(), el = document.createElement('div');
  mountPlayer(el, { ...options, onError });
  expect(document.querySelectorAll('script')).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(19_000);
  expect(onError).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(2000);
  expect(onError).toHaveBeenCalledWith(NOT_LOADED);
  mountPlayer(el, options);
  expect(document.querySelectorAll('script')).toHaveLength(1); // a new one
  const Player = vi.fn();
  window.YT = { Player } as never;
  window.onYouTubeIframeAPIReady!();
  await vi.advanceTimersByTimeAsync(1);
  expect(Player).toHaveBeenCalledTimes(1);
});
