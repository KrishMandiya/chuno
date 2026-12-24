# Phase 6: Courses and Shorts

**Goal:** follow a teacher's playlist lesson by lesson, find full courses in one video, and watch Shorts only from your own subjects.
**Spec:** [plan](../specs/2026-12-24-focus-feed-design.md) sections 5 and 6. The Global Constraints of the [Phase 4 plan](2026-12-24-phase-4-basic-app.md) still apply.

## Decisions
**Courses** (third feed in Home: My steps, Explore, Courses)
- 11 playlists chosen by hand on 25 December 2026, after looking at their real order and first lessons. The catalog has only IDs and our own names. `newestFirst` turns a list around; `skip` leaves out a lesson that does not fit.
- A lesson is done with **Done** or by watching to the end, the same as everywhere else. **Continue** opens the first lesson that is not done.
- Courses in progress come first, then those for the current step. A step shows its own course.
- "Agents with code" needs Python, so a full Python course for beginners is offered there.
- **In one video:** videos of an hour or more from our channels that look like a course. Single lessons of a series ("Video 4", "Day 12", "Part 2") and talks do not count.
- Playlists are read again after 7 days. A video from a teacher outside our channels can be watched and saved, but never enters My steps.

**Shorts** (own button in the menu; can be turned off in Settings)
- Videos of 3 minutes or less from our channels, with the same checks as the feed. The current step comes first.
- One at a time. Nothing plays until a tap; **Next** is a tap, so the next Short plays. A Short that was passed or watched does not come back.
- After every 10, the app offers a longer lesson of the same subject.
- Our text and buttons are never on top of YouTube's player.

**Saved** also lists every unfinished video, because Home only shows the last one.

## Parts
1. `src/catalog/playlists.ts`, database version 4 (`playlists`), reading playlists in `src/sync/update.ts`.
2. `src/courses/build.ts`: `lessonsOf`, `courseProgress`, `sortCourses`, `fullCourses`. `src/ui/courses.tsx`.
3. `src/shorts/build.ts`: `buildShorts`. `src/ui/shorts.tsx`. The player can start after a tap.
4. Phone-size tests, then real videos.
