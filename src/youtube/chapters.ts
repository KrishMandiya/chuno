import type { Chapter } from '../types';

const TIME = /(?<![\d:])(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?![\d:])/;
const RANGE = new RegExp(`(${TIME.source})\\s*[-–—]\\s*(?:${TIME.source})`);
const CLOCK = /\d:\d{2}\s*(?:[ap]\.?m\b|ist\b)/i; // "10:30 AM" is a time of day
const EDGES = /^[\s\p{P}\p{S}\p{Extended_Pictographic}\u200d\ufe0f]+|[\s\-–—:|•·(\[]+$/gu;
const MIN = 3; // fewer times are usually not a list of topics
const MAX_NAME = 120;

/** Reads the topics and times that a creator wrote in the description. */
export function readChapters(description: string | undefined, seconds: number): Chapter[] {
  const found = new Map<number, string>();
  for (const line of (description ?? '').split('\n')) {
    if (CLOCK.test(line)) continue;
    const text = line.replace(/https?:\S+/g, '').replace(RANGE, '$1');
    const m = TIME.exec(text);
    if (!m) continue;
    const h = Number(m[1] ?? 0), min = Number(m[2]), s = Number(m[3]);
    if (s > 59 || (h && min > 59)) continue;
    const at = h * 3600 + min * 60 + s;
    const rest = `${text.slice(0, m.index)} ${text.slice(m.index + m[0].length)}`.replace(/[([]\s*[)\]]/g, ' ');
    const name = rest.replace(EDGES, '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
    if (name && at < seconds && !found.has(at)) found.set(at, name);
  }
  if (found.size < MIN) return [];
  return [...found].map(([at, name]) => ({ at, name })).sort((a, b) => a.at - b.at);
}
