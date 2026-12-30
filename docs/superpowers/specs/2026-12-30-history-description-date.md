# History, description and upload date

**Why:** find a video again that was watched, get the files a teacher shared, and see if a video is new.
Chosen by the maker on 30 December 2026. None of the three changes what the feeds show.

## Upload date
- Under the name of the channel in lists: `12 Dec 2026`. On the watch screen: `Uploaded 12 Dec 2026`.
- Not where a row says how far a video was watched, so that the day is never read as "watched on".

## History
- **Where:** a row at the top of Saved opens its own screen. Home stays as it is.
- **What counts:** a video that was played past 10 seconds, or marked Done. Shorts are left out, because ten of
  them would hide the lessons.
- **Shown:** newest first, under Today, Yesterday, or the day. Each says "finished", "stopped at 12:40" or "watched".
- **Before this version** the app kept no days for finished videos. They come under Earlier. Unfinished ones have a day.
- **Edit** shows a cross at every video, and Clear history. Progress, places and Saved do not change.
- One entry for each video, with the day it was last watched and the time it was finished (for a weekly look later).
- It is in the backup, and is deleted with "Delete my data". Only IDs and times are kept.

## Description
- **Files and links:** Drive, GitHub, Colab, PDF and the like, or a link whose line says notes, code or slides.
  Each with the words of the creator and the name of the website. It is a guess from the address and the line.
- **Not there:** social media, shops and offers. They are in the full description, which is shown unchanged after a tap.
- Links open outside the app. Only `http` and `https`, and the real website name is shown.
- The description is asked for when a video is opened (1 of 10,000 units a day) and is not saved on the device.

## Approaches
| Question | Chosen | Not chosen, because |
|---|---|---|
| Place of History | A row in Saved | A fifth button in the menu: crowded on a small phone |
| Entries | One for each video | One for each time: long, and the same video again and again |
| Description | Ask when opened | Keep all of them: thousands of long texts on the phone, and YouTube's 30 day rule |
| Links | Useful ones first, the rest in the full text | All links: adverts and Instagram next to the lesson |

## Code
| File | Job |
|---|---|
| `src/history/build.ts` | Groups by day, and what each entry says |
| `src/ui/history.tsx` | The screen |
| `src/youtube/links.ts` | Finds links in a description, and which are files |
| `src/ui/about.tsx` | Files and links, and the full description |
| `src/store/db.ts` | Version 9: `history`, filled once from what is known |
