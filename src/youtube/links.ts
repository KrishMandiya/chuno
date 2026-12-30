/** A part of a description. With `url` it can be tapped, and `site` is where it really leads. */
export interface Part { text: string; url?: string; site?: string }
/** Something the creator shares: the words next to the link, and the website. */
export interface SharedFile { name: string; url: string; site: string }

/** Websites for files, code and notes. */
const FILES = ['drive.google.com', 'docs.google.com', 'colab.research.google.com', 'github.com', 'gitlab.com', 'bitbucket.org', 'replit.com', 'kaggle.com', 'huggingface.co', 'notion.so', 'notion.site', 'figma.com', 'dropbox.com', '1drv.ms', 'onedrive.live.com', 'mega.nz', 'mediafire.com', 'wetransfer.com'];
/** Here an address with one part is only a person. */
const OF_PEOPLE = ['github.com', 'gitlab.com', 'replit.com'];
/** Social media, shops, donations and other videos. Never listed as a file; the full description has them. */
const NOT_FILES = ['instagram.com', 'facebook.com', 'fb.com', 'twitter.com', 'x.com', 'threads.net', 'threads.com', 'linkedin.com', 'lnkd.in', 't.me', 'telegram.me', 'whatsapp.com', 'wa.me', 'discord.gg', 'discord.com', 'tiktok.com', 'snapchat.com', 'reddit.com', 'youtube.com', 'youtu.be', 'amazon.com', 'amazon.in', 'amzn.to', 'amzn.in', 'flipkart.com', 'fkrt.it', 'patreon.com', 'buymeacoffee.com', 'ko-fi.com', 'topmate.io', 'linktr.ee', 'forms.gle'];
const FILE_END = /\.(?:pdf|zip|rar|7z|docx?|pptx?|xlsx?|csv|txt|ipynb|py|json|prproj|mogrt|psd|epub)$/i;
const FILE_WORDS = /\b(?:notes?|codes?|codebase|repo|repository|resources?|pdf|ppt|slides?|data ?sets?|templates?|materials?|worksheets?|cheat ?sheets?|project files?|download|exercises?|assignments?|handbook|syllabus|roadmap)\b/i;
const OFFER = /\b(?:coupons?|promo|discount|offer|sale|sponsor(?:ed)?|affiliate|enrol?l?|buy|register|app|masterclass|webinar|bootcamp)\b|\d\s?%|\buse (?:my |the )?code\b/i;

const isOn = (site: string, list: string[]) => list.some((s) => site === s || site.endsWith(`.${s}`));
/** With https, with www, or one of the websites above without either. */
const LINK = new RegExp(`https?://[^\\s<>"]+|(?<![\\w.@/-])(?:www\\.|(?:[\\w-]+\\.)*(?:${FILES.map((s) => s.replaceAll('.', '\\.')).join('|')})/)[^\\s<>"]+`, 'gi');
const AFTER = /[.,;:!?'*_…।»”’]/;
const PAIRS: Record<string, string> = { ')': '(', ']': '[', '}': '{' };

/** Without the full stop or bracket of the sentence around it. */
function trim(link: string): string {
  let end = link.length;
  const count = (sign: string) => link.split(sign).length - 1;
  const extra = new Map(Object.entries(PAIRS).map(([close, open]) => [close, count(close) - count(open)]));
  for (; end > 0; end--) {
    const last = link[end - 1]!, more = extra.get(last) ?? 0;
    if (more > 0) extra.set(last, more - 1); else if (!AFTER.test(last)) break;
  }
  return link.slice(0, end);
}
function read(text: string): Pick<Required<Part>, 'url' | 'site'> | null {
  try {
    const u = new URL(/^https?:/i.test(text) ? text : `https://${text}`);
    return u.hostname.includes('.') ? { url: u.href, site: u.hostname.replace(/^www\./, '') } : null;
  } catch { return null; }
}

/** Cuts a text into words and links. Together the parts are the whole text. */
export function cutLinks(text: string): Part[] {
  const parts: Part[] = [];
  let from = 0;
  for (const m of text.matchAll(LINK)) {
    const link = trim(m[0]), about = read(link);
    if (!about) continue;
    if (m.index > from) parts.push({ text: text.slice(from, m.index) });
    parts.push({ text: link, ...about });
    from = m.index + link.length;
  }
  if (from < text.length) parts.push({ text: text.slice(from) });
  return parts;
}

const MAX_WORDS = 200;
const EDGES = /^[\s\p{P}\p{S}\p{Extended_Pictographic}\u200d\ufe0f\u20e3]+|[\s\-–—:|•·([<>=→\p{So}\p{Extended_Pictographic}\u200d\ufe0f\u20e3]+$/gu;
const clean = (words: string) => words.slice(-MAX_WORDS).replace(EDGES, '').replace(/\s+/g, ' ');

function isFile(url: string, site: string, words: string): boolean {
  const path = new URL(url).pathname;
  if (isOn(site, NOT_FILES) || (site === 'docs.google.com' && path.startsWith('/forms'))) return false;
  if (FILE_END.test(path)) return true;
  const isPerson = OF_PEOPLE.includes(site) && path.split('/').filter(Boolean).length < 2; // github.com/someone, without a project
  if (isOn(site, FILES) && !isPerson && site !== 'join.replit.com') return true;
  return FILE_WORDS.test(words) && !OFFER.test(words);
}

/** Files, code and notes that a creator shares in a description. A guess from the address and the words next to it. */
export function readFiles(description: string): SharedFile[] {
  const files = new Map<string, SharedFile>();
  let above = ''; // the last words that had no link
  for (const line of description.split('\n')) {
    const parts = cutLinks(line);
    parts.forEach((p, i) => {
      if (!p.url || !p.site) return;
      const beside = (part: Part | undefined) => (part && !part.url ? clean(part.text) : '');
      const words = beside(parts[i - 1]) || (i === 0 ? beside(parts[1]) : '') || above;
      if (!files.has(p.url) && isFile(p.url, p.site, words)) files.set(p.url, { name: words || p.site, url: p.url, site: p.site });
    });
    if (parts.some((p) => p.url)) above = ''; else above = clean(line) || above;
  }
  return [...files.values()];
}
