# Focus Feed: build phases

> The app is now called **Chuno**. "Focus Feed" was its working name, and this document still uses it.

Based on the [plan](../specs/2026-12-24-focus-feed-design.md) and the
[system design](../specs/2026-12-24-focus-feed-architecture.md).

## How we work

- One phase at a time. Each ends with something you can see or try.
- You check it and say "next", or tell me what to change.
- Detailed technical steps are written at the start of each phase, because what we
  learn in one phase can change the next.
- If a phase shows that the plan is wrong, we fix the plan before continuing.

## Open source decisions

- The code will be public on GitHub (account: KrishMandiya) so anyone can copy,
  change and run it with **their own** YouTube key.
- Licence: MIT. Commits use GitHub's private noreply email.
- No key is ever stored in the code. Files are checked for keys before each push.
- Creating the public project and the first push happen only after you say yes.
- A setup guide for other people is written in phase 9.

## Overview

| Phase | Name | You get | Size | Status |
|---|---|---|---|---|
| 1 | Planning | Plan and system design | Small | Done |
| 2 | Screen design | Clickable screens with sample videos | Small | Done |
| 3 | Quick tests | Answers to the three risks | Small | Done, except Shorts on the phone |
| 4 | Basic app | AI and Content creation feed on your phone | Large | Done |
| 5 | Search | Search our channels and all of YouTube | Medium | Done |
| 5b | Explore | A mixed feed from your own topics and our channels | Medium | Done |
| 6 | Courses and Shorts | Playlists in order, full courses, Shorts | Medium | Done |
| 6b | My courses | Your own courses from any videos and playlists | Medium | Done |
| 6c | Backup | Save your courses and progress to a file, and restore them | Small | Done |
| 7 | Your channels | Trust and Hide channels | Medium | Done |
| 8 | More subjects | AI/ML, Programming, Business, Communication, and adding your own | Medium | Done |
| 8b | Change every subject | Your own names, steps, lessons and teachers in every subject | Medium | Done |
| 9 | Finish and real use | Reminder, status, guides, deleting, then 30 days of use | Medium | Online, to try on your phone |

You can start using the app daily after phase 4.

## Phase 1: Planning
- **Done:** the problem, features, rules, system design, risks.
- **You do:** say yes to move on.

## Phase 2: Screen design
- **I do:** make clickable screens for Home, Shorts, Search, Watch, Saved, Settings
  and first-time setup, at phone size, in light and dark. Choose colours, text style
  and a name with you. Sample videos only; nothing is connected.
- **You do:** open it on your phone or computer and tell me what feels wrong.
- **Finished when:** you like how it looks and moves.
- **Result:** [clickable design](../../../design/phase-2/prototype.html) and
  [design rules](../../../DESIGN.md). Name: Chuno.

## Phase 3: Quick tests
- **I do:** a small test page that is thrown away afterwards. It checks:
  1. Does search work with your key from the browser?
  2. Do normal videos, full screen and Shorts play well on your phone?
  3. Out of 100 real AI and Content creation videos, how many does the filter judge correctly?
- **You do:** create the free YouTube key, with my guidance. Your GitHub account is ready.
  Paste the key into the page, not into chat.
- **Finished when:** 1 and 2 work, and at least 90 of the 100 videos that pass
  the filter belong in the feed.
- **Result so far:** search and the player work on the computer. The video check failed (33 Yes
  of 69) because the feed felt random. A second test page (now removed; its rules live in `src/`) makes the feed
  follow learning steps. **You approved this feed**, and the plan and system design now use it.
  Full screen works in a normal browser but not in the Claude app's Browser pane, which ignores
  full screen requests. **Your Android phone passed** on
  24 December 2026: scroll, play, full screen, Back, Done and saved progress. Not tested on the
  phone: Shorts, which move to phase 6. You asked for videos to continue where you stopped, so
  that moves from phase 6 to phase 4.
- **If it fails:** search moves to Google sign-in; the filter gets better words or
  depends more on hand-picked playlists.

## Phase 4: Basic app
Detailed steps: [building plan](2026-12-24-phase-4-basic-app.md).
- **I do:** project setup, database, updater, limit counter, filters, the step-by-step feed,
  Home and Watch screens, **continue each video where you stopped**, Save, first-time setup, privacy page. Hinglish, English or both.
  Put it online so it installs on your phone.
- **You do:** approve the AI and Content creation channels, then try the app.
- **Finished when:** you can scroll an AI and Content creation feed on your phone, play videos, and
  still see the feed when the internet is off. Automatic tests pass.

- **Result, 24 December 2026:** online at <https://krishmandiya.github.io/chuno/>, code at
  <https://github.com/KrishMandiya/chuno>. The user's key works on the laptop: first update 149 units,
  3,545 videos. Offline use and installing were checked on the live site, and everything works on
  the user's Android phone.
- **Added after the phone check, at the user's request:** the topics of a video with their times, and
  a tap to jump to one. They come from the creator's description, so videos without written times
  have none.
- **Small things left for later:** Undo after Done does not bring back the place in the video; after
  changing the key, a finished daily limit stays until the next reset.

## Phase 5: Search
- **I do:** search in our channels, "Search all of YouTube", searches-left counter,
  reuse of the same day's searches, clear message when the limit ends.
- **You do:** search for things you really want to learn.
- **Finished when:** both searches work and the counter is correct.
- **Result, 24 December 2026:** built from the [search plan](2026-12-24-phase-5-search.md). Checked with
  the user's 3,500 videos and one real YouTube search, and on the user's phone.

## Phase 5b: Explore
Added on 24 December 2026 at the user's request. Details: [Explore plan](2026-12-24-explore.md).
- **What it is:** a second feed in Home. It mixes videos about topics the user added after a search
  with videos from our channels. It ends after 30 videos a day.
- **Finished when:** a topic added on the phone brings good videos, on the same day and the next day.

## Phase 6: Courses and Shorts
Details: [Phase 6 plan](2026-12-25-phase-6-courses-and-shorts.md).
- **I do:** 11 chosen courses to follow lesson by lesson, whole courses in one video, a Shorts tab, and
  a list of unfinished videos in Saved.
- **You do:** follow a course for a few lessons and tell me which courses to add or remove.
- **Finished when:** a course continues at the right lesson on the phone, and Shorts play well there.
- **Result, 25 December 2026:** checked with real playlists and Shorts on the laptop, and on
  the user's phone.

## Phase 6b: My courses
Added on 25 December 2026 at the user's request. Details: [My courses plan](2026-12-25-my-courses.md).
- **What it is:** courses the user makes from any YouTube videos, in their own order. The buttons under a
  video became Done and one row of small actions.
- **Finished when:** the user has made a course on the phone and followed a few of its lessons.
- **Result, 25 December 2026:** checked with a real playlist and a real search on the laptop, and on
  the user's phone. The user then asked to drag lessons into a new order, which was added.

## Phase 6c: Backup
Moved here from phase 9, because own courses are real work that a cleared browser would lose.
- **I do:** save everything except the YouTube key to a file, and restore it on any device.
- **Finished when:** courses and progress from the phone open on the laptop.
- Details: [Backup plan](2026-12-25-backup.md).

## Phase 7: Your channels
Finding new videos is now part of Explore (phase 5b).
- **I do:** Trust, which adds a channel you found to your channels, and Hide, which removes one.
- **You do:** use both for a few days and tell me about bad results.
- **Finished when:** a trusted channel's videos enter the feed, and a hidden channel's videos leave it.
- Details: [Phase 7 plan](2026-12-25-phase-7-channels.md).
- **Result, 25 December 2026:** on the laptop, trusting one real channel read 201 videos for 9 units.

## Phase 8: More subjects
- **I do:** channels, courses and word lists for AI/ML engineering, Programming, Business and
  Communication (English and soft skills). Extra care with Business, because of get-rich-quick
  videos. Build "Add a subject" and the focus setting.
- **You do:** approve each channel list.
- **Finished when:** each subject passes the same 90 out of 100 check, and you have added one
  of your own.
- Details: [Phase 8 plan](2026-12-25-phase-8-subjects.md).
- **Result, 25 December 2026:** the user approved the 22 new teachers. Publishing now also tries the
  real update: it uses the version that is online, brings in the new files, and checks that everything
  the person made is still there.

## Phase 8b: Change every subject
Asked for on 25 December 2026. Details: [Change every subject](2026-12-25-change-subjects.md).
- **Finished when:** the user has changed the steps of a ready-made subject on the phone.
- Found on the phone: a step in everyday words stayed empty. Fixed in [Steps that fill themselves](2026-12-25-own-steps.md).

## Phase 9: Finish and real use
- **I do:** scroll reminder, delete my data, Status page, the
  Android guide for limiting Instagram and YouTube, setup guide for other people,
  final check of YouTube's rules.
- **You do:** use the app for 30 days.
- Details: [Phase 9](2026-12-25-phase-9-finish.md), [YouTube's rules](../../youtube-rules.md).
- **Finished when:** we have reviewed those 30 days together and decided what is
  next: friends, public launch, a Chrome extension or an Android app.

## What you need to provide

| What | Phase |
|---|---|
| Opinion on the screens and the name | 2 |
| YouTube key (free) | 3 |
| Approval of AI and Content creation channels | 4 |
| Approval of AI and Content creation courses | 6 |
| Approval of AI/ML, Programming, Business and Communication channels | 8 |
