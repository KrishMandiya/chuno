import { expect, test } from 'vitest';
import { cutLinks, readFiles } from '../src/youtube/links';

const names = (text: string) => readFiles(text).map((f) => `${f.name} | ${f.site}`);

test('files keep the words of the creator and the name of the website', () => {
  expect(names('Code used in this video: https://github.com/someone/loops\n📝 Notes 👉 https://drive.google.com/file/d/1/view?usp=sharing')).toEqual(['Code used in this video | github.com', 'Notes | drive.google.com']);
});
test('a link alone in its line takes the words of the line above', () => {
  expect(names('Download the slides\nhttps://bit.ly/abc')).toEqual(['Download the slides | bit.ly']);
  expect(names('Download the slides:\n\nhttps://bit.ly/abc')).toEqual(['Download the slides | bit.ly']);
});
test('without words, the website is the name', () => expect(names('https://github.com/a/b')).toEqual(['github.com | github.com']));
test.each([
  ['Practice file https://example.com/a/loops.ipynb'], ['Read this: https://example.com/guide.PDF?x=1'], ['Colab: https://colab.research.google.com/drive/1'],
  ['Notes: https://bit.ly/xyz'], ['Source code - https://mysite.in/p/12'], ['Dataset https://www.kaggle.com/datasets/a'], ['Notion: https://someone.notion.site/Roadmap-1'], ['Sheet: https://docs.google.com/spreadsheets/d/1'],
  ['Link to the Repl: https://replit.com/@someone/11-Day11-Strings#main.py'], ['All source code is available at my Github account:\nhttps://github.com/someone'],
])('is a file: %s', (line) => expect(readFiles(line)).toHaveLength(1));
test.each([
  ['Instagram: https://www.instagram.com/someone'], ['Notes on Telegram: https://t.me/someone'], ['Join https://chat.whatsapp.com/x'], ['LinkedIn https://linkedin.com/in/x'], ['My camera: https://amzn.to/abc'],
  ['Use promo code AI20: https://shop.example.com'], ['Get 50% off the notes: https://shop.example.com'], ['My website https://example.com'], ['Next video: https://youtu.be/abcdefghijk'], ['Register: https://docs.google.com/forms/d/1'],
  ['Coffee https://buymeacoffee.com/x'], ['no link here, only notes'],
  ['Join Replit, the IDE used here - https://join.replit.com/some-course'], ['My GitHub: https://github.com/someone'], ['Take my Hooks Masterclass (comes with a 37 page PDF): https://lu.ma/x'],
])('is not a file: %s', (line) => expect(readFiles(line)).toEqual([]));
test('the same file is listed once', () => expect(readFiles('Code: https://github.com/a/b\nCode again: https://github.com/a/b')).toHaveLength(1));
test('several links in one line', () => expect(names('Code: https://github.com/a/b Notes: https://drive.google.com/x')).toEqual(['Code | github.com', 'Notes | drive.google.com']));

test('a link ends before the signs around it', () => {
  expect(cutLinks('See (https://a.com/x), or https://en.wikipedia.org/wiki/Loop_(music).')).toEqual([
    { text: 'See (' }, { text: 'https://a.com/x', url: 'https://a.com/x', site: 'a.com' }, { text: '), or ' },
    { text: 'https://en.wikipedia.org/wiki/Loop_(music)', url: 'https://en.wikipedia.org/wiki/Loop_(music)', site: 'en.wikipedia.org' }, { text: '.' },
  ]);
});
test('links without https also work', () => {
  expect(cutLinks('www.example.com/a')).toEqual([{ text: 'www.example.com/a', url: 'https://www.example.com/a', site: 'example.com' }]);
  expect(names('Code github.com/a/b')).toEqual(['Code | github.com']);
  expect(cutLinks('notgithub.com/a and and/or')).toEqual([{ text: 'notgithub.com/a and and/or' }]);
});
test('only web links can be tapped', () => {
  for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'file:///c:/x', 'intent://x', 'https://', 'http://[']) expect(cutLinks(bad).filter((p) => 'url' in p), bad).toEqual([]);
});
test('the real website is named, whatever the address pretends', () => {
  expect(cutLinks('https://github.com@evil.example/a')[0]).toMatchObject({ site: 'evil.example' });
  expect(readFiles('Look https://github.com@evil.example/a')).toEqual([]);
  expect(readFiles('Look https://github.com.evil.example/a')).toEqual([]);
  expect(cutLinks('https://gıthub.com/a')[0]).toMatchObject({ site: expect.stringMatching(/^xn--/) });
});
test('no word is lost: the parts together are the whole text', () => {
  const text = 'A\n\nB https://a.com/x, C 😀 www.b.org\nनोट्स: https://c.in/y।';
  expect(cutLinks(text).map((p) => p.text).join('')).toBe(text);
  expect(cutLinks(text).at(-2)).toMatchObject({ url: 'https://c.in/y' });
});
test('a very long description takes no time', () => {
  const at = performance.now();
  readFiles(`${'('.repeat(5000)}${'https://a.com/('.repeat(400)}${')'.repeat(5000)}${'w.'.repeat(5000)}`);
  expect(performance.now() - at).toBeLessThan(300);
});
