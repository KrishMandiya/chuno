# Phase 9: finish and real use

Approved by the user on 25 December 2026 ("Yes, start Phase 9"). Then 30 days of real use.

## Settings becomes one short list
The user asked if Settings looked messy. It did: more than two phone screens, four kinds of controls, two green buttons, and a form in the middle.
Now it is one list in four groups (Learning, Scrolling, Your data, Help). Each row shows how it is now and opens a screen of its own; on and off are switches.

| Part | What it does |
|---|---|
| **Scroll reminder** | After 20 minutes of scrolling without opening a video, a sheet asks "Pick one and start?" and offers one video: the unfinished one, or else the first of the feed. "Keep scrolling" closes it. A break of 5 minutes starts the time again. On by default, one tick box in Settings, part of the backup. |
| **Status** | One line says if everything works. Below it: key, last update, searches left and when new ones start, videos on this device, last backup, version. "Check now" tests the key and looks for new videos. When a new version of the app waits, a button starts it at once. |
| **Delete my data** | Explains what goes and what stays at YouTube, offers a backup, asks once more, then deletes the database and starts at setup. |
| **Limit Instagram and YouTube** | The steps on an Android phone, from Google's and Instagram's help pages (checked on 25 December 2026). Says honestly which limits can be ignored. |
| **Help someone start** | Four steps and a Share button. Everybody needs an own key. |

## Decisions
- Scrolling counts only while the feed, Explore, Courses, Search or Saved is moving: a pause longer than a minute does not count.
- The version is the date and short name of the last commit, so the same code always gives the same files.
- Deleting removes the whole database, not only its content, so nothing can be forgotten. Another open window lets go of it.

## YouTube's rules
Checked on 25 December 2026, see [the list](../../youtube-rules.md). To change:
1. The privacy page says that the app uses YouTube API Services, that videos can have ads, that the player can use cookies, and where to ask questions.
2. A button deletes everything, and says that this changes nothing at YouTube.
3. "Videos from YouTube" stands above every list, not only at the end of the feed.
4. Videos made for kids play in YouTube's privacy-enhanced player.
5. "17 of 50 videos fit" was a number the app made from YouTube's data. It becomes plain words, and says that it is Chuno's guess.
6. Search says that Chuno leaves out Shorts and pure Hindi, not YouTube.
7. Found while checking: the player was smaller than 200 x 200 on very small phones, and the Shorts player had rounded corners that cut it.

## Found while testing
- "Start the new version" waited for one signal that a browser gives almost always. Now there are two, and after 6 seconds the app opens again anyway.
  In plain Chrome 30 of 30 updates worked; one of them needed the 6 seconds. With Playwright attached the page could hang, so
  this is tried in a Chrome without it (`tests/new-version.test.ts`).
