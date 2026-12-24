# My courses

**Goal:** a person makes their own courses from any YouTube videos, in their own order.
Asked for and approved by the user on 25 December 2026. Uses the rules in [DESIGN.md](../../../DESIGN.md).

## What it does
- **Courses** has three parts: My courses (with New course), Suggested courses, and In one long video.
  My courses are shown for every subject, because a course can be about anything.
- **Add to course** is on every video, under the player. It opens under the buttons, never over the player.
- **Add lessons** has one field. Words search our channels at once, and all of YouTube after a tap, together
  with the name of the course. A pasted link shows that video, or a playlist with all its lessons.
- In **Edit**, lessons are dragged by their handle. Near the top or bottom the list scrolls by itself. A tap on
  the handle shows arrows, and the arrow keys work, for people who cannot drag.
- **Edit** renames, moves, removes, turns the order around and deletes. Removing can be undone;
  deleting asks first.
- **Hide this course** works on suggested courses. It can be undone, and hidden courses can come back.

## Rules
- Only video IDs are kept in a course. Details follow YouTube's 30-day rule and are refreshed
  like those of saved videos.
- Videos of an own course never enter My steps because of the course.
- "Not useful" pressed inside an own course also takes the video out of that course.
  Pressed anywhere else, the course keeps it: the person chose it.
- A video that is no longer available stays in the list of Edit, where it can be removed.
- A playlist link costs about 2 units for 50 lessons and no search. At most 200 lessons are read.

## The buttons under a video
Before: a grid of two columns, where a third or fifth button became one lonely wide button.
Now: **Done** alone on the first line, because it is the main action. Below it one soft panel with small
icons over their names: Save, Add to course, Too hard, Not useful. It uses the pattern of the bottom
menu. Each button is as wide as its words need, so three or four fill the panel evenly at 320 to 480 pixels.
On a laptop both parts share one line.

## Code
| File | Job |
|---|---|
| `src/courses/link.ts` | Reads a pasted link |
| `src/courses/own.ts` | Lessons, order and words of an own course; reads videos and playlists |
| `src/store/db.ts` | Version 5: table `courses` |
| `src/sync/update.ts` | Refreshes lessons of own courses |
| `src/ui/data.ts` | Make, rename, add, remove, move, delete, hide |
| `src/ui/courses.tsx`, `edit-lessons.tsx`, `add-lessons.tsx`, `to-course.tsx`, `watch.tsx` | Screens |
