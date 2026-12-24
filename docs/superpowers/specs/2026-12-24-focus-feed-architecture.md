# Focus Feed: system design

> The app is now called **Chuno**. "Focus Feed" was its working name, and this document still uses it.

Status: waiting for approval, together with the
[plan](2026-12-24-focus-feed-design.md). The plan says **what** the app does.
This document says **how** it works inside. Numbers marked (est.) are estimates
to be measured during building.

## 1. What the system must do

| Need | Target |
|---|---|
| Show only chosen fields | Nothing enters the feed without passing the filters in section 4 |
| Open fast on a phone | Feed appears from saved data in under 2 seconds |
| Cost | Zero |
| Stay inside YouTube's limits | Under 100 searches and 10,000 units a day |
| Private | No account; choices and history stay on the phone |
| Keep working | A finished limit or a YouTube error must not empty the feed |

**Constraints:** one user, one small codebase, no server to look after, only
official YouTube access.

## 2. The big picture

```
  YOUR PHONE
 +----------------------------------------------------------+
 |  SCREENS   Home . Shorts . Search . Watch . Saved        |
 |                 |                          |             |
 |                 v                          v             |
 |  FEED BUILDER   filters + mixing     YOUTUBE PLAYER -----|---> YouTube
 |                 |                          |             |     (video + ads)
 |                 v                          v             |
 |  LOCAL DATABASE   videos . channels . progress . choices |
 |                 ^                                        |
 |                 |                                        |
 |  UPDATER   gets new videos, counts the daily limit ------|---> YouTube Data API
 |                 ^                                        |     (your key)
 +-----------------|----------------------------------------+
                   |
        CHANNEL LIST + app files  <---  GitHub Pages (free hosting)
```

**The main idea:** screens never wait for YouTube. They read from the phone's
database, and the updater fills it in the background. So the app opens quickly,
uses few requests and still shows a feed when YouTube has a problem.

## 3. The parts

| Part | Its one job | Depends on |
|---|---|---|
| Channel list (`catalog`) | Fields, subjects, words to match, approved channels and playlists | nothing |
| YouTube client (`youtube`) | The only code that talks to YouTube; counts every request | key |
| Database (`store`) | Saves and reads everything on the phone | nothing |
| Updater (`sync`) | Decides what to fetch and when | catalog, youtube, store |
| Filters and feed (`feed`) | Decides what may appear and in what order | store data only |
| Player (`player`) | Plays videos, remembers position | YouTube player |
| Screens (`ui`) | Shows things and handles taps | feed, player, store |

`feed` makes no network calls. That makes the most important part easy to test:
give it videos and choices, check the list that comes out.

## 4. How good content is chosen

This is the heart of the app. Software cannot truly judge whether a teacher is
good, so **people judge quality and software enforces it.**

```
 Trusted channels --+
 Chosen playlists --+--> 1 basic --> 2 topic --> 3 junk --> 4 your --> FEED
 New finds ---------+     checks      match       words      choices
```

| Gate | Removes |
|---|---|
| 0. Channel approval (a person) | Poor teachers, before the app ever sees them |
| 1. Basic checks | Deleted, private, live or not-yet-started videos, and those that cannot play in our app |
| 2. Topic match | Videos whose title, tags or description do not match a subject you follow. Playlists we picked by hand skip this gate |
| 3. Junk words | Clickbait titles, in English and Hinglish |
| 4. Your choices | Wrong language, hidden channels, "Not useful", already finished |

New finds must pass a stricter gate 2: the subject must be in the **title**.

**Two alphabets.** Hinglish videos may write a word as "Python" or "पायथन". Every
subject therefore has a word list with English, Hindi script and Hindi in English
letters. The filters and the search inside our channels use the same list.

**When you press Trust,** the app asks you to confirm the channel's subject and
language, filled in from the video you found. Without them, the filter would not
know where its videos belong.

**Hinglish, not pure Hindi.** YouTube marks both as Hindi. Approved channels are
marked by a person. New finds and search results whose title is completely in Hindi
script are left out. This is a guess, so some will still get through.

### Where a video goes
- 3 minutes or less: Shorts tab
- 60 minutes or more: also One-shot tab
- In a chosen playlist: also Step by step
- Matches Libraries, DSA or Tricks words: also that tab

### The order
The feed is built in groups of 10:

| Places | Filled with |
|---|---|
| 8 | The current step: main lessons first, in order, then its extra videos |
| 1 | A main lesson from the next step |
| 1 | New find for the current step |

Each path is a file in the app: step name, main lesson IDs, extra IDs chosen by hand, and words that
place other videos in the step. A video belongs to one step or none. Videos that match no step stay
out of the feed but can be found by search. When a step's checked videos run out, up to 5 New
finds follow and the feed ends. The code is in `src/feed/` and the steps in `src/catalog/subjects.ts`.

- The same channel does not appear twice within any 4 videos, when there are
  enough channels.
- In **All**, about 6 of every 10 places go to the focus subjects and 4 to the others.
  Inside each group, subjects take turns.
- **A teacher can teach more subjects.** When videos are shown, each one goes to the first followed subject of its
  teacher where the title fits a step (`src/feed/channels.ts`). A finished video counts in every subject.
- **Order:** lessons of one course, and numbered parts of a series, keep the teacher's order (`src/feed/series.ts`).
- **Subjects you add** use 2 searches once, to find teachers. They are stored on the phone in a `subjects` table and
  are part of the backup. The ready-made ones come with the app. The code is in `src/subjects/`.
- The order changes once a day and stays still while you scroll.

### What can change the feed
Only things you do **on purpose**: choosing fields, Done or watching to the end, I know this step,
Too hard, Trust, Hide, Not useful. Opening a video and partial watch time never change it. This is the main difference from
YouTube: a weak moment cannot train the feed.

Views and likes are never used for ranking. YouTube's rules forbid making our
own scores from them.

## 5. Talking to YouTube

| Need | YouTube method | Cost |
|---|---|---|
| Find a channel's upload list | `channels.list` | 1 unit per 50 channels |
| Get a channel's videos | `playlistItems.list` | 1 unit per 50 videos |
| Length, language, playable or not | `videos.list` | 1 unit per 50 videos |
| New finds, Search all of YouTube | `search.list` | 1 of the 100 daily searches |

### When it updates
- **First time:** the newest 50 videos of every channel, then older ones in the
  background, up to 200 for each channel.
- **Best older courses:** a channel's best full course may not be in its newest
  200 videos. So the channel list can also name single videos and playlists,
  which are always fetched.
- **Only followed subjects:** channels, lessons and playlists of other subjects are not read. A subject that is turned off
  keeps its videos.
- **When you open the app:** if the last update is over 12 hours old, get new videos.
- **New finds:** once a day, one search per followed subject, 10 at most.
- **Every 25 days:** details are refreshed. Anything not refreshed for 30 days is
  deleted, as YouTube requires. Your own data (progress, saved IDs) stays.
  Saved and unfinished videos are refreshed too, even from channels you do not
  follow; otherwise they would lose their titles.
- **If you do not open the app for 30 days,** the saved list is deleted and the
  first-time update runs again. Your progress and saved items are kept.

### Expected use

Assuming 75 channels with 200 videos each (15,000 videos):

| | Units | Searches |
|---|---|---|
| First setup | about 600 | up to 10 |
| Each normal update | about 80 to 150 | 0 |
| Normal day (2 updates) | under 400, with detail refreshes | up to 10, plus yours |

This is about 4% of the daily units. Measured on 24 December 2026 with 19 channels: 149 units, 3,545 videos, 1.4 MB, and the feed
appears after 0.25 seconds on a laptop. Measured on 25 December 2026 with all five subjects (33 channels, 46 playlists): about 310 units
the first time, 6,195 videos, and 95 seconds until everything is read. Phone storage with 75 channels: under 10 MB (est.),
because long descriptions are cut and thumbnails are not stored by us.

### Search all of YouTube
1. Look for the same search made today. If found, reuse it for free.
2. Check the counter. If none are left, say when they reset.
3. Send one request for 50 results, with the subject added, videos that can be
   played in our app only, and your language preferred.
4. Get their details (1 unit), run gate 1, show the results.

The counter is our own count on this phone. If YouTube says the limit is
finished, the app believes YouTube.

## 6. What is stored on the phone

| Table | Main contents | Kept for |
|---|---|---|
| `videos` | ID, title, topics with times (read from the description), channel, length, date, language, source, fetch time | 30 days unless refreshed |
| `playlists` | ID, ordered video IDs, subject | 30 days unless refreshed |
| `courses` | your own courses: name, ordered video IDs, date | until you delete it |
| `subjects` | your own subjects: name, teachers (IDs and language), step names, videos searched for a step | until you delete it |
| `choices` | channels you trust (with subjects and language) or hide | until you delete it |
| `channels` | how far each channel was read, last update | until you delete it |
| `progress` | video ID, position, finished, last watched | until you delete it |
| `paths` | subject, current step, finished lessons, easier videos on or off | until you delete it |
| `saved` | video or playlist ID, date | until you delete it |
| `feedback` | video ID marked Not useful | until you delete it |
| `searches` | words, results, date | 1 day |
| `found` | ID, subject and language of each search result or pasted video that you opened or added | until you delete it |
| `topics` | your words for Explore, their subjects | until you delete it |
| `topicVideos` | videos found for each topic, day of the last search | 25 days |
| `usage` | units and searches used, by Pacific date | 30 days |
| `settings` | fields, language, switches, privacy agreement date, YouTube key | until you delete it |

- The approved channel list is a file inside the app, not in this database, so
  updating the list never touches your data.
- This storage belongs to one web address. If the address changes, your data does
  not move by itself; you restore it from the backup file.
- The database has a version number, so later app updates can change it safely.
- The app asks Android to protect its storage from automatic cleaning. This is
  not guaranteed, so there is also a backup file. It has your choices and
  progress, but never the key.

## 7. When something goes wrong

| Problem | What the app does |
|---|---|
| No internet | Shows the saved feed, says videos need internet |
| Key is wrong or blocked | Clear message with a link to Settings; saved feed still works |
| Daily limit finished | Stops asking until reset; feed and own-channel search still work |
| YouTube has a short problem | Tries again after 1, 4 and 10 seconds, then waits for the next update |
| One channel fails | Skips it and updates the others |
| A video no longer plays | Removes it from the feed and offers the next one |
| Update stops halfway | Continues from the last finished channel |

Settings has a small **Status** page: last update, limit used, last error. That
is all the monitoring one user needs.

## 8. Safety and privacy

- The key is never in the code or in backups. In Google Cloud it is limited to
  our website address and to the YouTube Data API only.
- A key used in a browser can be seen by someone using that phone. With these
  limits, the worst case is someone using up your daily limit. You can replace it.
- All GitHub Pages sites under one account share browser storage. Another site you
  publish there could read this app's data, including the key. So publish this app
  from an account or address with no untrusted sites.
- While building, the key must also allow the test address on your computer. That
  permission is removed after launch.
- YouTube titles are always shown as plain text, never run as code.
- The page may load only from itself and the YouTube addresses it needs.
- No tracking by us. YouTube's player does collect its own data, and the privacy
  page says so.

## 9. Tools

| Need | Choice | Why |
|---|---|---|
| Language | TypeScript | Catches many mistakes before running |
| Screens | Preact | Small and quick on phones |
| Building | Vite with a PWA plugin | Makes it installable |
| Database | IndexedDB with the small `idb` library | Built into the browser, large enough |
| Tests | Vitest, Playwright | Rules and filters; real taps on a phone-size screen |
| Hosting | GitHub Pages, published by a script that tests first | Free, and needs no extra GitHub permission |

```
src/
  catalog/   fields, subjects, channels, words
  youtube/   requests, limit counter
  store/     database, backup
  sync/      updates
  feed/      gates, tabs, mixing
  player/
  ui/
tests/
```

## 10. Main decisions and what they cost us

| Decision | We gain | We give up |
|---|---|---|
| No server | Free, private, nothing to maintain | No sync between devices |
| Save videos on the phone first | Fast; survives errors and limits | A slower first setup; new videos can be up to 12 hours late |
| Channels approved by a person | Strong quality | Work to build the list; some good teachers missed until found |
| Simple word matching, not AI | Free, predictable, easy to fix | Sometimes wrong. Fixed by editing the word list |
| Only deliberate choices change the feed | Protects you in weak moments | It does not learn your taste automatically |
| Official YouTube player | Allowed and stable | Ads and YouTube links stay |
| Website, not Android app | One version for phone and computer | Cannot block Instagram |

**Considered and rejected:** a server with an online database (cost and upkeep
for one user), and calling YouTube live on every scroll (slow and wasteful).

## 11. Growing later

| When | Change |
|---|---|
| **Now:** only you | This design |
| **Friends and public** | A free daily job collects videos once for everyone and publishes a file. The phone reads that file instead of YouTube. Only `sync` changes; screens, feed and database stay |
| **Users want sync or shared ratings** | Add accounts and a small online database |
| **Word matching is not good enough** | Try an AI check on titles, in the daily job, after checking its cost |
| **The website's limits hurt** | Wrap it as an Android app, which could also redirect from Instagram |

The shared file must also follow YouTube's 30-day rule, and we should ask
YouTube to review the app before many people use it.

## 12. Test these first

These could change the design, so phase 3 checks them before the real build:

1. **Does your key work for search from the browser?** It is commonly used this
   way, but YouTube's reference page lists only sign-in permissions for search.
   If it fails, you would sign in with Google instead; the rest stays the same.
2. **Does the player work well** inside the installed app on your phone,
   including full screen and Shorts?
   YouTube's player also needs to know which website is showing it, so our page
   must send its address (referrer) or videos can fail with an error.
3. **How accurate is the topic filter?** We check 100 real videos by hand. Goal:
   at least 90 belong in the feed.
