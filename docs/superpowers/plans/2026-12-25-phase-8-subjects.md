# Phase 8: More subjects

**Goal:** the user learns Programming, AI/ML engineering and Business step by step, and can add any other subject.
Agreed on 24 December 2026: follow up to 5 subjects, up to 2 in focus, and an own subject from teachers the user ticks.

## The new ready-made subjects
| Subject | Steps |
|---|---|
| Programming | Start with Python, Loops and functions, Lists and dictionaries, Files errors and classes, Projects and tools, Problem solving (DSA) |
| AI/ML | What machine learning is, Maths you need, Data with Python, Machine learning models, Neural networks, LLMs and AI apps |
| Business | How a business works, Find and test an idea, Offer and price, Selling, Marketing and brand, Being a founder |

- 139 lessons were chosen by hand on 25 December 2026 from titles, descriptions and playlists, not by watching them. All of
  them exist and can be played in the app.
- **One series for each language.** A person with both languages follows mostly the Hinglish teacher. A person with
  only English gets an English series of the same topics (`only` in a step).
- **Only lessons.** The newest videos of many teachers are news and opinions. In the new subjects a video appears
  only when its title fits a step, also in Explore and Shorts. Lessons from the middle of a course do not appear
  alone; "Follow a course" opens them in order.
- **Business is stricter:** titles about getting rich, crores, millionaires, secrets and tricks stay out. Channels that
  mostly make such videos were left out, although some of them were on the first list.

## A teacher can teach more than one subject
CampusX teaches AI, machine learning and Python. A video goes to the first followed subject of its teacher
where it fits a step. Trust also allows more than one subject.
Some channels are only read through their courses (`lists`), because their newest videos are about other things.

## Finished is finished everywhere
Python lessons moved from AI to Programming. A video that was finished in one subject counts in all of them.

## Up to 5 subjects, up to 2 in focus
- In All, about 6 of every 10 places go to the subjects in focus and 4 to the others.
- AI and Content are in focus until the user changes it.
- Only channels, lessons and courses of followed subjects are read from YouTube.

## An own subject
1. The user types what they want to get better at. The app searches YouTube twice and shows about 10 teachers with
   examples of their lessons.
2. The user ticks some teachers. The language is a guess that can be changed with a tap.
3. **Steps:** the app sorts from easy to hard by itself, or the user names the steps. A video goes to a step when its
   title has the words of that step.
4. A step has no main lessons, because nobody chose them. Any 5 finished videos open the next step.
5. "Find more videos for this step" searches YouTube once, only after a tap.
- All videos of a ticked teacher count, because the user chose this teacher for this subject. If the teacher also
  teaches another subject, the title must fit.
- Editing changes the name, the teachers and the steps. Deleting asks first, and finished videos stay finished.
- Own subjects are part of the backup.

## Code
| File | Job |
|---|---|
| `src/catalog/*` | The new steps, channels, courses and words |
| `src/subjects/own.ts` | Turns an own subject into steps, finds teachers |
| `src/feed/channels.ts` | Which subjects a teacher teaches, and where a video belongs |
| `src/ui/subjects.tsx`, `subject-form.tsx` | Your subjects, Add a subject, Edit |

## Check
Real videos of all channels are put through the real rules. For each subject 100 titles are read by hand; 90 must
be useful lessons for their step. The user approves the teachers before anything goes online.
