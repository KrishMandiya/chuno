# Chuno: design rules

Source: [clickable design](design/phase-2/prototype.html). **Approved by the user on
2026-12-24**, with green as the main colour. The messages for loading, no internet, wrong key
and finished limit are in `src/ui/message.tsx`.

The earlier looks in `design/phase-2/directions.html` were **rejected**: too themed,
wrong colours, old-looking, poor layout. Do not reuse them.

## Principles
1. The videos bring the colour. The app itself stays plain, with one main colour.
2. The current lesson comes first; new videos come after it.
3. Nothing plays or moves by itself.
4. Plain words. Buttons say exactly what they do.
5. Every "Not useful" and "Hide" can be undone. Deleting data asks first.

## Colours
| Role | Light | Dark |
|---|---|---|
| Background | `#ffffff` | `#17191c` |
| Soft surface | `#eff2f1` | `#272a2f` |
| Text | `#191c1f` | `#f4f6f7` |
| Quiet text | `#5a6268` | `#b0b7bd` |
| Inactive subject names (large text only) | `#858d92` | `#7d858c` |
| Lines | `#e1e6e4` | `#33373c` |
| Empty part of a progress bar | `#b7c3be` | `#4d535a` |
| Main colour | `#08794a` | `#58d99b` |
| Text on main colour | `#ffffff` | `#14171a` |
| Delete button | `#b3261e` | `#b3261e` |

Main colour is for: the current tab, main buttons, progress, and New find.

## Text
- Figtree for English, Mukta for Hindi script, which some Hinglish titles use. Both are free. Include them in the app, so
  it does not load them from Google.
- Page title 31px/800, section 20px/800, large video title 19px/700, small video
  title 16px/700, details 15px, smallest 12.5px (menu labels).

## Shapes and spacing
- Side space 16 to 20px. Gap between videos 18 to 22px.
- Corners: continue card 28px, large video 22px, small video 16px, buttons 15 to 17px.
- Every button is at least 44px high.
- Titles in small video rows stop after 3 lines.

## Layout
- **Home:** All, then subject names, and Settings; My steps, Explore or Courses; then the videos. In All, the
  subjects share **one row of small step cards that swipes sideways**, so more subjects never push
  the videos down. With three or more, the next card is partly visible.
- **Subjects:** the soft plus after the subject names (and a row in Settings) opens Your subjects: one soft row with a tick
  for each subject, then Add your own subject, then Focus as chips. Focus only shows with three or more subjects.
  The chosen name on Home is always shown whole. A subject of your own is made in three short parts, one question each.
- **Bottom menu:** Home, Shorts, Search, Saved. Settings opens from Home.
- **Shorts:** one at a time in its tall shape, with our text and buttons below the player; next only on tap;
  longer lesson offered after 10.
- **Courses:** My courses with New course, then Suggested courses, then whole courses in one long video.
- **One green button:** a screen shows one button in the main colour for its main action. Others are soft or plain text.
- **Settings:** one short list in four groups (Learning, Scrolling, Your data, Help), on hardly more than one phone screen. Each group is
  one soft card with thin lines. A row has its name on the left and how it is now on the right, and opens a screen of its own.
  On and off is a switch. No buttons, fields or explanations in the list itself. Something that needs a look is in the main colour.
- **Long lists** get a screen of their own: a name on the left, one quiet text action on the right, thin lines between.
- **Watch:** player, title, channel with Trust, buttons, topics, then the next lesson.
- **Buttons under a video:** Done alone on the first line, in the main colour. Below it **one** soft panel
  with the small actions, each an icon over its name, like the bottom menu. Each is as wide as its words need. A new
  action joins this panel; never add a second row of large buttons. On a laptop both share one line.
- **Writing a note:** the note takes the place of everything under the player, so the video stays in view above the keyboard.
- **Revise:** one lesson at a time. "I forgot" and "I remember" look the same, because neither is the right answer. Home shows its row only
  on days when something is due.
- **For today:** Plan today stands on the line above the videos, which was there already. Revise gets a slim row, only on days when
  something is due. Nothing else is added above the videos.
- **A tick at the left** of a lesson or a task can be set and taken off. Its name opens it.
- **A finished video** says Finished in the place of Done, with Mark as not done at the right.
- **Changing an order:** drag by the handle at the left of a row. Arrows appear only after a tap on it.
- What a button opens appears under the buttons, never over YouTube's player.

## For the real build
- YouTube's own player replaces the sample one. Nothing may cover it, so Back must
  move above or below the player.
- Real YouTube pictures are busier than the samples. Check Home again with them.
- Shorts must also keep our text and buttons off YouTube's player.
- Show YouTube as the source wherever its videos appear.
