# Phase 4: Basic App Implementation Plan

> The app is now called **Chuno**. "Focus Feed" was its working name, and this document still uses it.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An installable phone app with the approved step-by-step feed for AI and Content creation, playing real YouTube videos, continuing each one where it stopped, and saving videos for later.

**Architecture:** A static website with no server. Screens read only from the phone's IndexedDB; an updater fills it from the YouTube Data API with the user's own key. The feed is made by pure functions that take videos and choices and return a list.

**Tech Stack:** TypeScript 7, Preact 11, Vite 8, vite-plugin-pwa 2, idb 8, Vitest 5 with fake-indexeddb and jsdom, @testing-library/preact, Playwright 1.66, @fontsource-variable/figtree, @fontsource/mukta. Node 24.

**Spec:** [plan](../specs/2026-12-24-focus-feed-design.md), [system design](../specs/2026-12-24-focus-feed-architecture.md), [subjects and channels](../specs/2026-12-24-subjects-and-channels.md), [design rules](../../../DESIGN.md). Working reference (removed when the phase ended, still in the Git history): `spike/phase-3/steps.js`, `filter.js`, `path.js`, `path.html`.

## Global Constraints

- Free only. No server, no accounts, no tracking.
- The YouTube key is stored only in IndexedDB `settings`. It is sent only in the `X-Goog-Api-Key` header to `https://youtube.googleapis.com/youtube/v3/`. Never in a URL, log, error text, test file or commit.
- The code contains YouTube **IDs** but no copied YouTube titles, descriptions or pictures. Tests use invented titles.
- Saved YouTube details are refreshed after 25 days and deleted at 30 days. The user's own data is never deleted by this rule.
- Views and likes are never requested, stored or used.
- YouTube text is rendered as text only. `dangerouslySetInnerHTML` is not used anywhere.
- Nothing covers the YouTube player. Nothing plays by itself.
- Opening a video, or watching part of it, never changes the feed.
- No channel is excluded because of No answers.
- Looks follow `DESIGN.md`: its colours, Figtree + Mukta, every button at least 44px high, light and dark.
- Words in the app are plain, simple English in sentence case. Lesson 3 minutes or shorter = Short; Shorts stay out of this phase's feed.
- `npm test` must pass before every commit. Commits end with the Co-Authored-By line in use for this repository.
- Creating the public repository, pushing and publishing need the user's yes at that moment (Task 11).

**Progress, 24 December 2026:** Tasks 1 to 9 are built, and Task 10 is done except step 3 (the user's real key). Task 11 has not started. Code is on the branch `phase-4`, on this computer only.

## Review Focus

1. **The phone kills the app right after the timeline is moved.** The new place must still be there. IndexedDB may not finish in time. → Task 8
2. **A main lesson is deleted or made private on YouTube.** The step must still be finishable. → Task 3
3. **The first update stops halfway** (train, lift, closed app). It continues with the remaining channels and does not start again. → Task 6
4. **The key is pasted with spaces or a line break.** It must work. → Task 7
5. **The app is opened offline after more than 30 days.** Old details are deleted, progress stays, and the screen says what to do. → Task 6 and Task 7

## File structure

```
index.html               page, referrer rule
vite.config.ts           build, PWA, security rules, tests
src/main.tsx             start
src/app.tsx              which screen is open, loading data, starting updates
src/types.ts             shared types (below)
src/catalog/subjects.ts  subjects, steps, main and extra lesson IDs, words
src/catalog/channels.ts  channels, language, subject; language of single videos
src/catalog/words.ts     topic, junk, advert, gadget, other-app, skip words
src/feed/judge.ts        may this video enter?
src/feed/place.ts        which step?
src/feed/path.ts         finishing, skipping and moving between steps
src/feed/build.ts        the order
src/store/db.ts          IndexedDB
src/youtube/client.ts    requests, errors, retries
src/youtube/usage.ts     daily counter, Pacific date
src/sync/update.ts       what to fetch and when
src/player/player.ts     YouTube player wrapper
src/player/place.ts      remembering the place in a video
src/ui/                  setup, privacy, home, watch, settings, message, steps-sheet, toast, style.css
tests/                   unit tests, same names
e2e/                     phone-size tests with a pretend YouTube
```

## Shared types (`src/types.ts`)

```ts
export type SubjectId = 'ai' | 'content';
export type Lang = 'hinglish' | 'english';
export interface Step { id: string; name: string; note?: string; main: string[]; more: string[]; has: RegExp; not?: RegExp; handOnly?: boolean }
export interface Subject { id: SubjectId; name: string; steps: Step[]; oldest?: string }   // oldest: 'YYYY-MM'
export interface Channel { id: string; name: string; subject: SubjectId; lang: Lang; whole?: boolean }
export interface Video { id: string; title: string; tags: string[]; channelId: string; channelTitle: string; seconds: number; published: string; subject: SubjectId; lang: Lang; picked: boolean; fetchedAt: number }
export interface PathState { subject: SubjectId; stepId: string | 'end'; done: string[]; easy: boolean }
export interface Place { id: string; at: number; when: number }
export type Why = 'main' | 'step' | 'next';
export interface FeedItem { video: Video; why: Why; stepName: string }
export interface Settings { key: string; privacyAt: number; subjects: SubjectId[]; langs: Lang[] }
```

`'new'` (New find) joins `Why` in Phase 7. Until then its place in every 10 goes to the current step.

---

### Task 1: Project and catalog

**Files:** Create `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/types.ts`, `src/catalog/{subjects,channels,words}.ts`; Test `tests/catalog.test.ts`

**Interfaces:** Produces `SUBJECTS: Subject[]`, `CHANNELS: Channel[]`, `VIDEO_LANG: Record<string, Lang>`, `subject(id: SubjectId): Subject`, `pickedIds(): string[]`, and from `words.ts` `TOPIC: Record<SubjectId, RegExp>`, `NOT_TOPIC`, `JUNK`, `ADVERT`, `GADGET`, `HYPE`, `SKIP`, `OTHER_APP`.

- [ ] **Step 1:** Commit the existing documents, design and spike as the first commit on `main`, then create branch `phase-4`.
- [ ] **Step 2:** Create the project with scripts `dev` (port 5173, strict), `build` (`tsc --noEmit && vite build`), `test` (`vitest run`), `test:build` (build, then `vitest run --config vitest.build.ts`), `e2e` (`playwright test`). `strict` and `noUncheckedIndexedAccess` on. No other runtime packages than the Tech Stack line.
- [ ] **Step 3: Write the failing test**

```ts
test('every subject has 6 steps with 3 to 5 main lessons', () => {
  for (const s of SUBJECTS) { expect(s.steps).toHaveLength(6); for (const x of s.steps) { expect(x.main.length).toBeGreaterThanOrEqual(3); expect(x.main.length).toBeLessThanOrEqual(5); } }
});
test('every chosen lesson has a language', () => pickedIds().forEach(i => expect(VIDEO_LANG[i]).toMatch(/^(hinglish|english)$/)));
test('step names are the approved ones', () => {
  expect(subject('ai').steps.map(s => s.name)).toEqual(['Understand AI', 'Prompting', 'Useful AI tools', 'First agent, without code', 'Claude Code', 'Agents with code']);
  expect(subject('content').steps.map(s => s.name)).toEqual(['Start editing', 'Learn Premiere Pro', 'Make edits look better', 'Hooks', 'Scripts', 'Storytelling']);
});
test('no lesson is chosen twice, and IDs look right', () => { const ids = pickedIds(); expect(new Set(ids).size).toBe(ids.length); ids.forEach(i => expect(i).toMatch(/^[\w-]{11}$/)); });
test('channel IDs are unique and look right', () => { expect(new Set(CHANNELS.map(c => c.id)).size).toBe(CHANNELS.length); CHANNELS.forEach(c => expect(c.id).toMatch(/^UC[\w-]{22}$/)); });
test('the three questioned channels are included', () => { for (const n of ['IBM Technology', 'StudioBinder', 'Lessons from the Screenplay']) expect(CHANNELS.some(c => c.name === n)).toBe(true); });
```

- [ ] **Step 4:** Run `npm test`. Expected: FAIL, modules not found.
- [ ] **Step 5:** Copy steps, IDs, `has`, `not`, `handOnly` and notes exactly from `spike/phase-3/steps.js`, and the word lists from `filter.js` and `steps.js`. Channels: the 16 AI and Content channels in the subjects document, plus Krish Naik, Piyush Garg and CodeWithHarry for AI. Real IDs come from the Phase 3 results. `whole: true` for CampusX, Krish Naik Hindi and DecodingYT, as tested. `oldest: '2025-01'` for AI. `VIDEO_LANG` holds the language of every picked video.
- [ ] **Step 6:** Run `npm test` and `npm run build`. Expected: PASS, and `dist/` created.
- [ ] **Step 7:** Commit: `Add project and lesson catalog`.

### Task 2: Filter and step placing

**Files:** Create `src/feed/judge.ts`, `src/feed/place.ts`; Test `tests/judge.test.ts`, `tests/place.test.ts`

**Interfaces:** Consumes Task 1. Produces
`judge(v: Video): { ok: true } | { ok: false; why: string }` and
`placeVideo(v: Video): number` (step index in its subject, or -1), `level(v: Video): 0 | 1 | 2` (easy, normal, hard).

- [ ] **Step 1: Write the failing tests.** Carry over all 29 cases of `spike/phase-3/test-filter.js` with invented titles, and add:

```ts
test('picked lessons skip the word rules', () => expect(judge(video({ title: 'The First 10 Pages', subject: 'content', picked: true })).ok).toBe(true));
test('a Short stays out', () => expect(judge(video({ title: 'AI prompts', seconds: 180 }))).toEqual({ ok: false, why: 'short' }));
test('181 seconds is not a Short', () => expect(judge(video({ title: 'AI prompts', seconds: 181 })).ok).toBe(true));
test('other editing apps stay out', () => expect(placeVideo(video({ subject: 'content', title: 'DaVinci Resolve colour grading' }))).toBe(-1));
test('old AI videos stay out, unless picked', () => { const v = { subject: 'ai', title: 'Prompt engineering basics', published: '2023-05-01' } as const; expect(placeVideo(video(v))).toBe(-1); });
test('a picked lesson goes to its own step', () => expect(placeVideo(video({ id: subject('content').steps[5]!.more[0]!, subject: 'content', title: 'Anything', picked: true }))).toBe(5));
test('AI code review is not "What is AI"', () => expect(placeVideo(video({ subject: 'ai', title: 'What is AI code review?' }))).toBe(-1));
```

`video(partial)` is a helper in `tests/helpers.ts` with defaults: 600 seconds, published `2026-06-01`, English, not picked.

- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Port `judge`, `stepOf` and `level` from the spike with these signatures. "Not public", "cannot play" and "live" checks move to Task 6, because such videos are never saved.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit: `Add video filter and step placing`.

### Task 3: Path and feed order

**Files:** Create `src/feed/path.ts`, `src/feed/build.ts`; Test `tests/path.test.ts`, `tests/build.test.ts`

**Interfaces:** Consumes Tasks 1 and 2. Produces

```ts
newPath(s: SubjectId): PathState
mainsFor(step: Step, langs: Lang[], gone: Set<string>): string[]      // gone: IDs YouTube no longer gives us
remaining(p: PathState, removed: Set<string>, langs: Lang[], gone: Set<string>): string[]
finish(p: PathState, id: string, removed: Set<string>, langs: Lang[], gone: Set<string>): { path: PathState; opened: boolean }   // opened: a new step opened
goTo(p: PathState, stepId: string | 'end'): PathState                         // also turns easy off
buildFeed(i: { videos: Video[]; paths: PathState[]; removed: Set<string>; langs: Lang[]; gone: Set<string>; day: string }): FeedItem[]
```

- [ ] **Step 1: Write the failing tests.** Names and what each asserts:
  - `first items are the main lessons in order`, subjects taking turns when there are two.
  - `in the first 10 items, exactly 1 is from the next step, at place 6`, all others have the current step.
  - `no video appears twice`; `same input gives the same order`; `another day gives another order of extras, same main lessons`.
  - `extras never repeat a channel within the previous 3 items while another channel is available`.
  - `the feed ends when the step has nothing more`.
  - `finish on the last main lesson opens the next step`; on an earlier one, or on an extra, `opened` is false.
  - `finishing the last step gives stepId 'end' and an empty feed`.
  - `easy hides level 2 extras but never main lessons`.
  - `removed videos never appear`; `many removed videos of one channel move it later but its other videos stay`.
  - `Hinglish only: English main lessons are not required`; `if a step has no main lesson in the chosen language, all its main lessons are used`.
  - Review Focus 2:

```ts
test('a main lesson missing from YouTube does not block the step', () => {
  const step = subject('ai').steps[0]!, [lost, ...rest] = step.main, gone = new Set([lost!]);
  expect(mainsFor(step, ['hinglish', 'english'], gone)).not.toContain(lost);
  let p = newPath('ai'); for (const id of rest) p = finish(p, id, new Set(), ['hinglish', 'english'], gone).path;
  expect(p.stepId).toBe(subject('ai').steps[1]!.id);
});
```

- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Port `advance`, `build` and `taste` from the spike. `taste` uses `removed` only. The language of a lesson comes from `VIDEO_LANG`, so these functions do not depend on what has loaded.
- [ ] **Step 4:** Add `a lesson that has not loaded yet still counts`: with no videos and an empty `gone`, `remaining()` returns every main lesson. Add `removing the last main lesson does not open the next step by itself`. Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit: `Add learning path and feed order`.

### Task 4: Database

**Files:** Create `src/store/db.ts`; Test `tests/db.test.ts` (fake-indexeddb)

**Interfaces:** Produces `openStore(name = 'focus-feed'): Promise<Store>`:

```ts
interface Store {
  settings(): Promise<Settings | null>;  saveSettings(s: Settings): Promise<void>;
  videos(): Promise<Video[]>;  putVideos(v: Video[]): Promise<void>;  deleteVideos(ids: string[]): Promise<void>;
  deleteOldVideos(now: number): Promise<number>;          // 30 days or older
  paths(): Promise<PathState[]>;  savePath(p: PathState): Promise<void>;
  places(): Promise<Place[]>;  savePlace(p: Place): Promise<void>;  forgetPlace(id: string): Promise<void>;
  gone(): Promise<Set<string>>;  setGone(id: string, gone: boolean): Promise<void>;
  saved(): Promise<{ id: string; when: number }[]>;  save(id: string, when: number): Promise<void>;  unsave(id: string): Promise<void>;
  removed(): Promise<Set<string>>;  remove(id: string): Promise<void>;  restore(id: string): Promise<void>;
  channelState(): Promise<ChannelState[]>;  saveChannelState(c: ChannelState): Promise<void>;
  usage(date: string): Promise<Usage>;  addUsage(date: string, units: number): Promise<void>;  blockUsage(date: string): Promise<void>;
  note(): Promise<UpdateNote>;  saveNote(n: UpdateNote): Promise<void>;   // last update, last error code
}
interface ChannelState { id: string; pages: number; next: string | null; updatedAt: number }
interface Usage { date: string; units: number; blocked: boolean }
interface UpdateNote { at: number; error: string | null }
```

- [ ] **Step 1: Write the failing tests:** each pair saves and reads back; `addUsage` twice adds up; `deleteOldVideos` removes a video fetched exactly 30 days ago, keeps one from 29 days, and leaves paths, places and removed untouched; opening twice keeps data; `putVideos` with the same ID replaces it.
- [ ] **Step 2:** Run. Expected: FAIL. **Step 3:** Implement with `idb`, database version 1, one object store per table in the system design that this phase uses. **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `Add phone database`.

### Task 5: YouTube client and daily counter

**Files:** Create `src/youtube/usage.ts`, `src/youtube/client.ts`; Test `tests/youtube.test.ts`

**Interfaces:** Produces `pacificDate(now: number): string` (`YYYY-MM-DD`, `America/Los_Angeles`), and

```ts
type Problem = 'offline' | 'bad-key' | 'blocked-site' | 'api-off' | 'limit' | 'server' | 'other';
class YouTubeError extends Error { problem: Problem }
createClient(o: { key: string; store: Pick<Store, 'usage' | 'addUsage' | 'blockUsage'>; fetch?: typeof fetch; now?: () => number; sleep?: (ms: number) => Promise<void> }): {
  get(path: 'channels' | 'playlistItems' | 'videos', params: Record<string, string>): Promise<any>;
  test(): Promise<void>;   // 1 unit: videos.list for one picked ID
}
```

- [ ] **Step 1: Write the failing tests:**
  - `the key is in the header and not in the address`; `error text never contains the key`.
  - Each problem: `API_KEY_INVALID` → `bad-key`; `API_KEY_HTTP_REFERRER_BLOCKED` → `blocked-site`; `SERVICE_DISABLED`, `accessNotConfigured`, `API_KEY_SERVICE_BLOCKED` → `api-off`; `quotaExceeded` → `limit`; fetch rejects → `offline`; 503 → `server`.
  - `server and offline are tried again after 1, 4 and 10 seconds`, checked with a fake `sleep`; other problems are not retried.
  - `every sent request adds 1 unit`; `limit blocks further requests until the next Pacific date without sending them`.
  - `pacificDate`: `2026-12-24T07:59:00Z` → `2026-12-23`; `2026-12-24T08:01:00Z` → `2026-12-24`; `2026-07-01T07:01:00Z` → `2026-07-01`.
- [ ] **Step 2:** Run. Expected: FAIL. **Step 3:** Implement. Reasons are read from both `error.details[].reason` and `error.errors[].reason`, as in `spike/phase-3/app.js`. **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `Add YouTube client and daily counter`.

### Task 6: Updater

**Files:** Create `src/sync/update.ts`; Test `tests/update.test.ts`

**Interfaces:** Consumes Tasks 1, 4, 5. Produces
`runUpdate(o: { store: Store; client: Client; now: () => number; online: () => boolean; onProgress?: (p: { done: number; total: number }) => void }): Promise<'fresh' | 'updated' | Problem>`.

Order of work: (1) delete details 30 days or older; (2) if offline, stop with `'offline'`; (3) picked lessons not saved or older than 25 days, 50 per request, `onProgress` so Home can show them at once; (4) newest 50 of each channel whose state is over 12 hours old; (5) older pages, up to 4 pages (200 videos) per channel; (6) refresh other details older than 25 days, and those of unfinished and saved videos. State is saved after every page.

- [ ] **Step 1: Write the failing tests** with a pretend client that records calls:
  - `picked lessons are fetched before any channel`; `at most 50 IDs per request`.
  - `videos that are private, not embeddable, live, upcoming or without length are not saved`; if one was saved earlier, it is deleted.
  - `a picked lesson that YouTube answers without is marked gone, and unmarked when it returns`; a failed or offline request never marks anything gone.
  - `a second run within 12 hours makes no requests and returns 'fresh'`.
  - Review Focus 3: `after stopping at channel 5 of 19, the next run asks for channel 6 first and does not repeat channels 1 to 5`.
  - `one failing channel is skipped and the others are updated`; `limit stops the run and is saved in note()`.
  - Review Focus 5: `offline after 31 days: videos() is empty, paths and places are unchanged, result is 'offline'`.
  - `the first update with 19 channels uses under 400 units`.
- [ ] **Step 2:** Run. Expected: FAIL. **Step 3:** Implement. `videos.list` uses `part=snippet,contentDetails,status`; never `statistics`. Titles are kept whole, tags cut to 12, descriptions not saved. **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `Add updater`.

### Task 7: First-time setup, messages and Home

**Files:** Create `src/main.tsx`, `src/app.tsx`, `src/ui/{setup,privacy,home,steps-sheet,message,toast}.tsx`, `src/ui/style.css`; Test `tests/setup.test.tsx`, `tests/home.test.tsx`

**Interfaces:** Consumes Tasks 1 to 6. Produces `App({ store, makeClient, now })`; `Home` calls `onOpen(id: string)` (Task 8); `useAppData(store)` returns videos, paths, removed, places, settings and the actions `done(id)`, `tooHard(id)`, `notUseful(id)`, `skip(s)`, `jump(s, stepId)`, `showAll(s)`, `undo()`.

Exact copy for messages (`Message` component, title and button):

| State | Title | Text | Button |
|---|---|---|---|
| loading first videos | Getting your lessons | This takes a few seconds the first time. | none |
| offline, saved feed | You are offline | You can scroll the feed. Videos need internet. | none |
| offline, nothing saved | Connect to the internet | Your lessons need to be loaded again. Your progress is safe. | Try again |
| bad-key | Your YouTube key does not work | Check it in Settings or paste a new one. | Open settings |
| blocked-site | Your key does not allow this website | Add this address to the key in Google Cloud, then try again. | Show the address |
| api-off | YouTube is not turned on for your key | Turn on YouTube Data API v3 in Google Cloud. | Open settings |
| limit | Today's YouTube limit is used up | New videos will load tomorrow. Your feed still works. | none |
| server, other | YouTube did not answer | The app will try again later. Your feed still works. | Try again |

With a saved feed, problems appear as a slim line above the feed, not in place of it.

- [ ] **Step 1: Write the failing tests:**
  - Setup has 4 parts in this order: privacy, key, subjects, language. `Continue` in part 1 stays off until "I agree" is ticked.
  - Review Focus 4: typing `"  AIza-test\n"` calls the client with `"AIza-test"`.
  - A wrong key shows the `bad-key` title and stays on part 2. The key field is `type="password"` with a Show button. The saved key is never shown whole again.
  - At least one subject and one language must be chosen.
  - Home: subject names, step card with `Step 1 of 6`, main lesson progress, then the feed. `Done` on a card removes only that card, adds progress and shows Undo. Finishing a step opens the sheet "… is finished". When all main lessons were removed, the step card shows a button "Open" with the next step's name.
  - `Continue watching` shows the most recently watched unfinished video with the time left.
  - A title `<img src=x onerror=alert(1)>` appears as text and creates no `img` element.
  - Each message state shows its title from the table.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Build the screens from `spike/phase-3/path.html` and `path.js`, which the user approved, with `DESIGN.md` tokens. The bottom menu has Home and Saved; Shorts and Search join it in their own phases. Settings opens from the top right. The privacy page says what is stored and where, that YouTube's player collects its own data, that pictures come from YouTube, how to delete everything (clear this site's data), and links to the YouTube Terms of Service (`https://www.youtube.com/t/terms`) and the Google Privacy Policy (`https://policies.google.com/privacy`). Home shows "Videos and pictures from YouTube" at the end.
- [ ] **Step 4:** Run `npm test`. Expected: PASS. Open `npm run dev` at 375 x 812 in light and dark and compare with the test page.
- [ ] **Step 5:** Commit: `Add setup and home screens`.

### Task 8: Watch, and continuing where you stopped

**Files:** Create `src/player/player.ts`, `src/player/place.ts`, `src/ui/watch.tsx`; Test `tests/place-in-video.test.ts`, `tests/watch.test.tsx`

**Interfaces:** Produces

```ts
createPlaces(o: { store: Pick<Store, 'savePlace' | 'forgetPlace' | 'places'>; quick: Storage; now: () => number }): {
  load(): Promise<Map<string, Place>>;                       // merges the quick copy, newest wins
  remember(id: string, at: number, seconds: number): void;   // under 10 s or in the last 10 s: forgets
  forget(id: string): void;
}
mountPlayer(el: HTMLElement, o: { id: string; start: number; onState(s: 'playing' | 'paused' | 'ended' | 'other'): void; onError(code: number): void }): { time(): number; destroy(): void }
```

`quick` is `localStorage`: `remember` writes there at once, then to the database.

- [ ] **Step 1: Write the failing tests:**
  - Review Focus 1: `the place survives when the database write never finishes` (a store whose `savePlace` never resolves; a new `createPlaces` with the same `quick` loads the place).
  - `9 seconds is forgotten, 10 is kept`; `the last 10 seconds are forgotten`; `the newest of two copies wins`.
  - Watch: opens at the saved second and shows `Continues from 40:00`; saves on pause, every 5 seconds while playing, on Back, on the phone's Back, when the page is hidden and on `pagehide`; does not save if the video was never started.
  - `ended` counts as Done and returns to the feed; nothing starts by itself.
  - Error codes 100, 101 and 150 remove the video from the phone's video list and show "This video cannot play here."
  - `Large view` hides everything except the bar and the player; Escape leaves it.
  - **Save** (added at the user's request): `Save` on Watch changes to `Saved` and back. The Saved screen lists saved videos, newest first, with the watched line; an empty list says "Nothing saved yet. Press Save on a video to keep it here." Finishing a video does not remove it from Saved.
- [ ] **Step 2:** Run. Expected: FAIL. **Step 3:** Implement. Player options `playsinline: 1, rel: 0, start`; the page sends its address (`<meta name="referrer" content="strict-origin-when-cross-origin">`). **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `Add watch screen that continues where you stopped`.

### Task 9: Settings, installing, offline and security rules

**Files:** Create `src/ui/settings.tsx`, `public/icons/*`, `vitest.build.ts`; Modify `vite.config.ts`, `index.html`; Test `tests/settings.test.tsx`, `tests/build-output.test.ts`

- [ ] **Step 1: Write the failing tests:** Settings changes subjects, language and key (a new key is tested before it replaces the old one); Status shows last update, `… of 10,000 units used today` and the last problem in words. In `tests/build-output.test.ts`, run only by `npm run test:build`: the built `dist/index.html` has the security rule below; the build output has no text matching `/AIza[\w-]{30,}/`; the list of files saved for offline has no YouTube address.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Security rule, added only to the built page:
  `default-src 'self'; script-src 'self' https://www.youtube.com; frame-src https://www.youtube.com; img-src 'self' https://i.ytimg.com data:; connect-src 'self' https://youtube.googleapis.com; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'`.
  PWA: name "Focus Feed", `display: standalone`, colours from `DESIGN.md`, app files only saved offline, new versions apply at the next start. Ask for protected storage (`navigator.storage.persist()`) after setup. Base path `/focus-feed/`.
- [ ] **Step 4:** Run `npm test` and `npm run test:build`. Expected: PASS.
- [ ] **Step 5:** Commit: `Add settings, offline use and security rules`.

### Task 10: Whole-app tests at phone size

**Files:** Create `playwright.config.ts`, `e2e/youtube.ts` (pretend YouTube API and player), `e2e/app.spec.ts`

- [ ] **Step 1:** Write tests that run against the built app at 412 x 915 with touch: setup to first feed; finishing a step changes the feed; move to 40:00, Back, open again, starts at 40:00; the same after a reload; offline reload still shows the feed and the offline line; wrong key; limit used up; no sideways scrolling; every visible button at least 44px high; no console errors from the security rule. Tests run in parallel and finish in about a minute.
- [ ] **Step 2:** Run `npm run e2e`. Fix the app, not the tests, until it passes.
- [ ] **Step 3:** With the user's real key, typed by the user into the local app (the app runs at `http://localhost:5190/focus-feed/`, which the key already allows): first update finishes, units used are under 400, the feed shows within 2 seconds on the second start, a real video plays. Write the measured numbers into the system design in place of "(est.)".
- [ ] **Step 4:** Commit: `Add phone-size tests`.

### Task 11: Publish and check on the phone

**Files:** Create `README.md`, `scripts/publish.mjs`; Delete `spike/`; Modify the phases, system design and key guide documents

- [ ] **Step 1:** Write `README.md`: what the app is, how to run it, that everyone needs their own key, licence. The full guide for others is Phase 9.
- [ ] **Step 2:** `scripts/publish.mjs` runs all tests, builds, stops if any file or commit has text like a key, then puts `dist/` on the `gh-pages` branch. This needs no extra GitHub permission.
- [ ] **Step 3:** Remove `spike/`, because its rules now live in `src/`. Merge `phase-4` into `main`.
- [ ] **Step 4: Stop and ask the user** for: the app name and web address (changing the address later loses progress), and a yes to create the **public** repository `KrishMandiya/focus-feed`, push the code and turn on GitHub Pages.
- [ ] **Step 5:** After the yes: create, push, publish. Guide the user to add `https://krishmandiya.github.io/*` to the key's allowed websites. The rule must be the whole site, because browsers send only the site address, not the page.
- [ ] **Step 6:** The user installs the app on the phone and checks: setup, scroll, play, full screen, continue after closing the app, flight mode still shows the feed. Record the result in the phases document.

## Not in this phase

Search (5). Shorts, One-shot and other tabs (6). New finds, Trust and Hide channel (7). More subjects and adding your own (8). Backup, scroll reminder, "Delete my data" button and guide for others (9).
