import { CHANNELS } from '../catalog/channels';
import type { ChannelChoice, Video } from '../types';

/** Together with our own channels these fit in one question to YouTube. */
export const MAX_TRUSTED = 30;
const builtIn = new Set(CHANNELS.map((c) => c.id));
export const isBuiltIn = (id: string) => builtIn.has(id);

/** Videos of trusted channels belong to the subject that the person chose, however they were found. */
export function withChannels(videos: Video[], choices: ChannelChoice[]): Video[] {
  const trusted = new Map(choices.filter((c) => c.choice === 'trusted').map((c) => [c.id, c]));
  if (!trusted.size) return videos;
  return videos.map((v) => {
    const c = trusted.get(v.channelId);
    if (!c || v.picked || (!v.found && v.subject === c.subject && v.lang === c.lang)) return v;
    const { found: _, ...rest } = v;
    return { ...rest, subject: c.subject, lang: c.lang };
  });
}

/** Videos that no feed may show: refused one by one, or from a hidden channel. */
export function offFeed(refused: Set<string>, choices: ChannelChoice[], lists: Iterable<Video>[]): Set<string> {
  const hidden = new Set(choices.filter((c) => c.choice === 'hidden').map((c) => c.id));
  if (!hidden.size) return refused;
  const off = new Set(refused);
  for (const list of lists) for (const v of list) if (hidden.has(v.channelId)) off.add(v.id);
  return off;
}
