# Phase 5: Search

**Goal:** find any lesson. First in our channels, without limits; then in all of YouTube with the user's key.
**Spec:** [plan](../specs/2026-12-24-focus-feed-design.md) sections 5 and 7, [system design](../specs/2026-12-24-focus-feed-architecture.md) section 5. The rules of the [Phase 4 plan](2026-12-24-phase-4-basic-app.md) (Global Constraints) still apply.

## Decisions
- **Own channels:** results appear while typing. Every word must match the start of a word in the title, tags, channel or topics; small words such as "how", "kaise" and "ka" are ignored. Title matches come first. Works offline.
- **All of YouTube:** one button, one search, 50 results. The app adds the subject's word unless the text already names the subject in two or more words, so "hooks" becomes "hooks content creator". The exact words are shown before searching. With two subjects, the person chooses.
- **Same search on the same day** is free. If only the second request fails, trying again does not use another search.
- **Left out:** Shorts, live videos, videos that cannot play here, titles only in Hindi script, and videos the person removed.
- **The two limits are separate:** a finished search limit must never stop updates, and the other way round.
- **A video found on YouTube never enters the feed** (that comes with Trust in Phase 7). When it is opened, its details, place and Save work like any other. Its subject is kept, so details can be refreshed after 25 days.
- The count is this device's own count. If YouTube says the limit is finished, YouTube is right.

## Parts
1. `src/search/own.ts`: `searchOwn(videos, text, { subjects, langs })`.
2. `src/store/db.ts` version 2: tables `searches` (1 day) and `found`; usage counts searches. `src/youtube/usage.ts`: `SEARCHES`, `nextReset(now)`.
3. `src/youtube/client.ts`: `search` with its own limit. `src/youtube/details.ts`: turning an answer into a video, shared by updates and search.
4. `src/search/youtube.ts`: `wordsFor(text, subject)`, `searchYouTube(...)`.
5. `src/ui/search.tsx` and the third button in the menu; searches left in Settings.
6. Phone-size tests, then a real search.

## Finished when
Both searches work on the phone, the counter is right, and a finished limit is explained with the time it starts again.
