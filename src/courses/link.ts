/** What a pasted link leads to. A video opened from a playlist has both. */
export interface Link { video?: string; list?: string }

const SITES = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be']);
const VIDEO = /^[\w-]{11}$/;
/** Playlists that everyone can open. Mixes (RD), Watch later (WL) and Liked (LL) belong to one person. */
const LIST = /^(?:PL|UU|FL|OL)[\w-]{10,}$/;

/** Null for ordinary words. 'unknown' for a link the app cannot use. */
export function readLink(text: string): Link | 'unknown' | null {
  const found = /https?:\/\/\S+|(?:^|\s)((?:[\w-]+\.)*(?:youtube\.com|youtu\.be)\/\S*)/i.exec(text);
  if (!found) return null;
  let url: URL;
  try { url = new URL(found[1] ? `https://${found[1]}` : found[0]); } catch { return 'unknown'; }
  if (!SITES.has(url.hostname)) return 'unknown';
  const [first = '', second = ''] = url.pathname.split('/').filter(Boolean);
  const video = url.hostname === 'youtu.be' ? first : ['shorts', 'live', 'embed'].includes(first) ? second : url.searchParams.get('v') ?? '';
  const list = url.searchParams.get('list') ?? '';
  const link: Link = { ...(VIDEO.test(video) ? { video } : {}), ...(LIST.test(list) ? { list } : {}) };
  return link.video || link.list ? link : 'unknown';
}
