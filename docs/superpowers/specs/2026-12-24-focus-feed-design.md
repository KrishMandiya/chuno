# Focus Feed: plan for the personal version

> The app is now called **Chuno**. "Focus Feed" was its working name, and this document still uses it.

Status: waiting for approval. Nothing is built yet.
"Focus Feed" is only a working name.

This replaces the first plan (5 videos a day, English only, no search).

**Subjects:** AI and Content creation (focus until 24 March 2027), then AI/ML
engineering, Programming and Business. Details, channels and how to add your own:
[subjects and channels](2026-12-24-subjects-and-channels.md). "Field" and "subject"
mean the same thing in these documents.

## 1. Why we are building it

YouTube recommends videos based on what you click. In a weak moment you click
something distracting, and then you get more of it.

**In Focus Feed, you choose your fields and the feed contains only those.** You
can scroll and search freely, but inside things that help you learn.

This version is for one person: you, mainly on your Android phone. Opening it to
other people comes later.

## 2. What success looks like

- You open Focus Feed instead of YouTube when you want to learn or scroll.
- The feed rarely shows anything outside your fields.
- You can learn a whole subject, such as Python, from start to finish in it.

We check this after 30 days of real use.

## 3. What is in this version

- Installs on the phone's home screen like an app; also works on a computer.
- A scrolling feed from the fields you choose.
- Real YouTube search, with your own free key.
- Videos in Hinglish (Indian creators mixing Hindi and English), English or both.
- Add your own subjects. Follow up to 5 at a time, with up to 2 in focus.
- Any length, from Shorts to 10-hour courses.
- A separate Shorts tab, with Shorts only from your fields.
- One-shots, step-by-step playlists and "Continue learning".

## 4. What is not in this version

- Instagram (Meta does not give apps enough access)
- Removing the ads inside YouTube's player (against YouTube's terms)
- Accounts, syncing between devices, comments, other users
- A Chrome extension, or an Android app that blocks other apps

## 5. The screens

### First-time setup
1. Read and accept a short privacy page.
2. Paste your YouTube key. The app tests it and says if it works.
3. Choose your subjects, up to 5.
4. Choose the language: Hinglish, English or both.

### Home

```
+--------------------------------+
| Search in Python               |
| [Hinglish] [English] [Both]    |
| All | AI | Content | AI/ML ... |
|                                |
| CONTINUE LEARNING              |
| Python course     3h 10m left  |
|                                |
| For you | Shorts | One-shot    |
| Step by step | Libraries | DSA |
|                                |
| +----------------------------+ |
| | [thumbnail]                | |
| | Python full course         | |
| | Hinglish - 10 hours        | |
| +----------------------------+ |
| +----------------------------+ |
| | [thumbnail]       NEW FIND | |
| | NumPy for beginners        | |
| | English - 58 min           | |
| +----------------------------+ |
|         keep scrolling         |
|                                |
| Home    Search   Saved Settings|
+--------------------------------+
```

- **For you** mixes videos from your fields, including New finds.
- **Shorts** shows quick explanations of 3 minutes or less (see section 6).
- **One-shot** shows single videos of one hour or more.
- **Step by step** shows playlists, in the teacher's order.
- The other tabs depend on the subject. Python has Libraries, DSA and Tricks.

### Search
- Results come first from our own channels (does not use the search limit).
- **Search all of YouTube** is a button below them (uses 1 search).
- It shows how many searches are left today.

### Watch
- YouTube's player, title, channel, and the next lesson if it is in a playlist.
- Buttons: **Save**, **Not useful**, **Trust this channel**, **Hide this channel**.
- On a laptop the player is large. **Large view** fills the window without covering the player;
  full screen uses YouTube's own button.
- Remembers where you stopped. When a video ends, the player closes, or offers
  the next lesson.

### Saved
Saved videos and playlists, with your progress.

### Settings
Fields, language, YouTube key, Shorts tab on/off, scroll reminder on/off, trusted and hidden
channels, backup and restore, delete my data, privacy page, and the guide for
setting limits on Instagram and YouTube on Android.

## 6. The rules

**Home has two feeds:** My steps, described here, and [Explore](../plans/2026-12-24-explore.md), a mixed
feed made only from topics the user added and our channels. Watching a video never adds a topic.

**The feed follows your learning steps** (approved 24 December 2026). Each subject is a path of
about 6 steps. Each step has 3 to 5 main lessons, chosen by a person, plus extra videos.
- In every 10 videos: 8 for the current step, 1 from the next step, 1 New find.
- **Done**, or watching to the end, counts as progress. After the last main lesson, the next step
  opens. **I know this step** skips it; you can move to any step at any time.
- **Too hard** removes that video and shows easier ones. Opening a video changes nothing.
- A step has an end. The feed does not fill it with near-identical videos.
- **No channel is blocked because of a few No answers.** Every video is judged on its own. Many No
  answers only move a channel's videos a little later. Only "Hide this channel" removes a channel.


1. Only videos from your chosen fields appear in the feed. What you click does
   not change the fields. Only you can.
2. **Shorts** come only from your fields and stay in their own tab, so they do
   not fill the main feed. You tap one to play it; the next one does not start by
   itself. After every 10 Shorts, the app offers a longer video on the same
   subject. The tab can be turned off in Settings.
   YouTube does not tell apps which videos are Shorts, so the app counts every
   video of 3 minutes or less as one. Some ordinary short videos appear there too.
3. "Not useful" removes that video for good. "Hide this channel" removes all of
   its videos.
4. Unfinished videos appear in "Continue learning", above the feed.
5. After 20 minutes of scrolling without opening a video, a small message asks:
   "Pick one and start?" It can be turned off.
6. No push notifications and no streaks.

## 7. Where the videos come from

### Trusted channels
- I suggest about 5 channels for each subject, Hinglish and English. **You approve
  the list.**
- The feed uses their newest and older videos, so there is plenty to scroll.
- Off-topic videos are removed by checking the title and description.
- The order follows your step (section 6) and mixes channels. It does not rank by
  views or likes, because YouTube does not allow apps to make their own scores
  from those numbers.

### New finds
- Once a day, when you open the app, it runs one YouTube search for each subject
  you follow, up to 10.
- Off-topic titles and clickbait words are removed. Videos of 3 minutes or less
  go to the Shorts tab.
- Results appear in the feed marked **NEW FIND**.
- If you like one, press **Trust this channel** and it joins your list. No
  separate weekly check is needed.

### Search all of YouTube
You type the words, so results are not limited to your fields. To protect you
from distraction, the app adds the chosen subject to the search (for example,
"decorators" becomes "Python decorators"). It cannot stop every unrelated result.

### Language
Each trusted channel is marked Hinglish or English by hand, which is reliable. For
search and New finds, the app asks YouTube for the chosen language, but some
wrong-language videos will appear.

## 8. The YouTube key and its limits

- The key is free. You create it in Google Cloud; I will guide you step by step.
- It is stored only in your phone's browser. It is never in the code. **Do not
  paste it in chat.**
- We restrict the key so it works only from our website and only for YouTube.

| Use | Daily limit | What we expect to use |
|---|---|---|
| Searches | 100 | up to 10 for New finds, leaving about 90 for you |
| Opening channels, playlists and video details | 10,000 units | a few hundred |

Each search returns up to 50 results. The next 50 use another search. The limit
resets at midnight Pacific Time, which is early afternoon in India. The same
search repeated on the same day is saved and does not count again.

If the limit is finished, the feed and the search inside our channels still work.

## 9. Ways we considered

| Choice | Options | Picked |
|---|---|---|
| Feed | 5 a day / scrolling | **Scrolling** (your choice) |
| Shorts | none / mixed into the feed / separate tab | **Separate tab**: quick explanations stay available without taking over the feed |
| Search | our channels only / all of YouTube with your key | **Both**, because 100 searches a day is enough for one person |
| Where it runs | website / Chrome extension / Android app | **Website**, because you mostly use your phone |
| Getting videos | official YouTube access / unofficial ad-free methods | **Official**: allowed, and less likely to break |

## 10. How it is built (my decisions)

- A website made of plain files, with no server and no online database. The
  phone talks directly to YouTube.
- Hosted on GitHub Pages: free, with public code. The key is not in the code.
- TypeScript and Vite, with few libraries.
- Choices, progress, saved items and the key are stored in the browser
  (IndexedDB). The backup file does not include the key.
- Channels and subjects are in one simple file, so they are easy to change.
- Automatic tests cover the rules in section 6, the filters and the search count.
- No internet, a wrong key and a finished limit each get a clear message.

### YouTube rules we follow
- Videos play only in YouTube's own player. We do not cover it or block its ads.
- YouTube is shown as the source.
- There is a privacy page.
- Saved YouTube details are refreshed or deleted within 30 days.
- The app adds its own value (fields, checked channels, learning paths) and is
  not a plain copy of YouTube.

## 11. Cost

Free within the current limits of YouTube and GitHub. You need a Google account
and a GitHub account, which you create yourself.

## 12. Known limits

- YouTube's ads and links still appear inside its player.
- Endless scrolling can still waste time, even with good videos. "Continue
  learning" and the reminder help, but do not stop it.
- The YouTube and Instagram apps stay on your phone. Use the limits guide.
- Clearing browser data deletes your progress, so there is a backup button.
- Some video owners do not allow playing outside YouTube. Those are removed.

## 13. Building order

See the [build phases](../plans/2026-12-24-focus-feed-phases.md).

## 14. Later: opening it to other people

- Your key must not be shared. Asking every user to make their own key is hard
  for them and risky under YouTube's rules, which expect one project per app.
- Instead: a shared library of videos, updated once a day, which users search
  without using YouTube searches. If more is needed, we ask YouTube for a higher
  limit, which requires their review.
