# Chuno

**Open the app: <https://krishmandiya.github.io/chuno/>**

*Chuno (चुनो) means "choose" in Hindi.*

A video feed you control. You choose the subjects, and the feed follows your own learning steps instead of what you click.

- **Step by step:** each subject has 6 or 7 steps with main lessons. Finish them, and the next step opens and the feed changes.
- **Your subjects:** AI, Content creation, Programming, AI/ML, Business and Communication (English and soft skills) are ready, with Hinglish and English lessons. Follow up to 5, with up to 2 in focus.
- **Change everything:** rename a subject, drag its steps, add your own steps, and choose the lessons and teachers. The original can always come back.
- **Add any other subject:** type what you want to learn, tick the teachers you like, and the feed is ready.
- **Your place is kept:** every video continues where you stopped.
- **My courses:** make your own course from any YouTube videos or playlists, in your own order.
- **Your channels:** trust a teacher to get their videos in your feeds, or hide a channel.
- **Backup:** save your courses and progress to a file, and restore them on any device. The key is not in it.
- **Courses:** follow a teacher's playlist lesson by lesson, or find a whole course in one video.
- **Shorts** only from your own subjects, one at a time. The tab can be turned off.
- **Explore:** a mixed feed from topics you add yourself and the chosen channels. It ends after 30 videos a day.
- **Search** the chosen channels as often as you like, or all of YouTube up to 100 times a day.
- **Topics with times:** see what a video covers and jump to any part, when the creator wrote timestamps.
- **Files and links:** the code, notes and files a teacher shares under a video, with the full description one tap away.
- **Practice:** every step has one small task, such as "edit a 30-second video". You can write your own.
- **Today's plan:** say "I have 30 minutes" and get a few videos, and then an end.
- **Your week:** what you finished from Monday to Sunday, by subject.
- **Your choice of teacher:** another video can take the place of a main lesson. Every Done can be taken back.
- **Notes with time:** write while you watch, and tap a note to go back to that moment.
- **Revise:** write one line after a lesson. The app asks you about it after 1, 7 and 30 days. It can be turned off.
- **History:** what you watched, by day, with search. You can clear it at any time.
- **Day of upload** on every video, so you see if it is new.
- **Save** videos for later, or remove the ones you don't want.
- **Scroll reminder:** after 20 minutes of scrolling without a video, the app asks you to pick one. It can be turned off.
- **Private:** no account, no server, no tracking by this app. Your key and progress stay in your browser, and one button deletes them.
- **Free**, and it works offline (playing videos needs internet).

Videos play in YouTube's own player. This project is not made or approved by YouTube or Google.

## Use it

**[Start here](docs/start-here.md):** install it on your phone and choose what to learn, in about fifteen minutes.

You need your own free YouTube key. [How to get one](docs/youtube-key-guide.md). The key is stored only in your browser. Never put it in the code or in an issue.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22 or newer, and Chrome for the phone-size tests.

```
npm install
npm run dev
```

Open <http://localhost:5173/chuno/>. Your key must allow the website `http://localhost:5173/*`.

| Command | What it does |
|---|---|
| `npm test` | Tests the rules and screens |
| `npm run e2e` | Tests the whole app at phone size, with a pretend YouTube |
| `npm run test:build` | Builds the app and checks the finished files |

## Make it yours

- Subjects, steps and lessons: `src/catalog/subjects.ts`, and one file each for Programming, AI/ML, Business and Communication
- Courses and older playlists: `src/catalog/playlists.ts`
- Channels: `src/catalog/channels.ts`
- Words that let videos in or keep them out: `src/catalog/words.ts`
- Name, web path and address of the code: `app.config.ts`

How it works inside: [system design](docs/superpowers/specs/2026-12-24-focus-feed-architecture.md).

If you run your own copy for other people, YouTube's [API terms](https://developers.google.com/youtube/terms/api-services-terms-of-service) apply to you. [How this app follows YouTube's rules](docs/youtube-rules.md).

## Licence

[MIT](LICENSE)
