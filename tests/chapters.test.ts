import { expect, test } from 'vitest';
import { readChapters } from '../src/youtube/chapters';

const read = (lines: string[], seconds = 7200) => readChapters(lines.join('\n'), seconds);
const names = (lines: string[], seconds?: number) => read(lines, seconds).map((c) => `${c.at} ${c.name}`);

test('the usual way to write them', () => {
  expect(read(['Welcome!', '', '0:00 Intro', '1:05 First topic', '1:02:03 Last topic', 'Follow me'])).toEqual([{ at: 0, name: 'Intro' }, { at: 65, name: 'First topic' }, { at: 3723, name: 'Last topic' }]);
});
test.each([
  ['dashes', ['00:00 - Intro', '02:10 – Setup', '10:00 — End']],
  ['brackets', ['(00:00) Intro', '[02:10] Setup', '(10:00): End']],
  ['marks in front', ['► 00:00 Intro', '👉 02:10 Setup', '• 10:00 | End']],
  ['time at the end', ['Intro - 00:00', 'Setup: 02:10', 'End (10:00)']],
  ['from and to', ['00:00 - 02:09 Intro', '02:10 - 09:59 Setup', '10:00 - 12:00 End']],
])('%s', (_, lines) => expect(names(lines)).toEqual(['0 Intro', '130 Setup', '600 End']));
test('Hindi script and numbers inside a name', () => {
  expect(names(['0:00 शुरुआत', '1:00 5 Layers of Sound Design', '2:00 Step 2: Hooks'])).toEqual(['0 शुरुआत', '60 5 Layers of Sound Design', '120 Step 2: Hooks']);
});
test('sorted by time, without doubles', () => expect(names(['0:00 A', '5:00 C', '3:00 B', '5:00 C again'])).toEqual(['0 A', '180 B', '300 C']));
test('times after the end of the video are left out', () => expect(names(['0:00 A', '1:00 B', '2:00 C', '59:00 D'], 600)).toEqual(['0 A', '60 B', '120 C']));
test('fewer than 3 times is not a list of topics', () => expect(read(['0:00 A', '1:00 B'])).toEqual([]));
test('class times are not topics', () => expect(read(['Batch 1: 10:30 AM to 12:30 PM', 'Batch 2: 4:00 pm', '7:00 PM IST live', '8:15 am doubts'])).toEqual([]));
test('lines with only a time or a link are left out', () => expect(names(['0:00 A', '1:00', '2:00 https://example.com', '3:00 B https://example.com/x', '4:00 C'])).toEqual(['0 A', '180 B', '240 C']));
test('impossible times are left out', () => expect(read(['1:75 A', '2:99 B', '3:61 C'])).toEqual([]));
test('nothing written', () => { expect(readChapters('', 100)).toEqual([]); expect(readChapters(undefined, 100)).toEqual([]); });
