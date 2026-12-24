/* THROWAWAY test code for phase 3. Decides which videos may enter the feed. */
const SUBJECTS = {
  AI: ['ai', 'a\\.i\\.', 'artificial intelligence', 'gen ?ai', 'generative', 'chat ?gpt', 'gpt[- ]?\\d*\\w?', 'openai', 'claude', 'anthropic',
    'gemini', 'llms?', 'prompts?', 'prompting', 'agents?', 'agentic', 'n8n', 'langchain', 'langgraph', 'rag', 'mcp', 'copilot',
    'notebooklm', 'perplexity', 'midjourney', 'vibe coding', 'adk', 'evals?', 'embeddings?', 'chatbots?', 'एआई'],
  Content: ['(?:video|photo|film|sound|audio) edit\\w*', 'edit(?:ing|or|ors|s)?', 'davinci', 'resolve', 'premiere(?: pro)?', 'cap ?cut', 'final cut', 'after effects',
    'colou?r grad\\w+', 'transitions?', 'motion graphics', 'story ?telling', 'story ?tellers?', 'tell (?:a|better|great) stor(?:y|ies)', 'screen ?plays?', 'screenwriting',
    'script(?:s|ing|writing)?', 'hooks?', 'thumbnails?', 'content creat\\w+', 'creators?', 'youtube (?:channel|algorithm|growth|videos?|shorts|studio)', 'youtubers?',
    'reels?', 'vlog\\w*', 'b-?roll', 'cinemat\\w+', 'film ?mak\\w+', 'captions?', 'subtitles?', 'talking head', 'viral video\\w*', 'jump cuts?', 'shot list', 'camera (?:movement|angle)s?', 'video ideas?', 'एडिटिंग', 'वीडियो'],
};
/* Words that look right but mean something else. */
const NOT = { Content: ['react', 'hooks? in react', 'git hooks?', 'javascript', 'java ?script', 'bash', 'shell script\\w*', 'code editor', 'python script\\w*'], AI: ['travel agents?', 'real estate agents?'] };
const JUNK = ['shocking', 'you won.?t believe', 'gone wrong', 'exposed', 'get rich', 'overnight', 'crorepati', 'ameer', 'lakhs? (?:per|a|every|in) (?:day|week|month)',
  '\\$\\s?[\\d,]+k? ?(?:/|per|a|in) ?(?:day|week|month|hour)', '₹\\s?[\\d,]+ ?(?:/|per|a|in|daily) ?(?:day|week|month|hour)?', 'earn (?:money|₹|\\$|rs)', 'paisa? kama\\w*', 'secret trick', '100% (?:guarantee|profit)', 'free money', 'giveaway', 'prank', 'roast', 'live ?stream',
  'holy sh\\S*', 'holy', 'p\\*rn', 'just dropped', 'addicted?', 'insane', 'hate me'];
/* Course adverts and channel announcements. */
const PROMO = ['launching', 'discounts?', 'enrol\\w*', 'waitlist', 'admissions?', 'coupon\\w*', 'diwali', 'new batch', '(?:course|cohort) announcement', 'my other channels?'];
/* Shopping and gadgets: not editing, storytelling, scripts or hooks. */
const GEAR = ['dji', 'canon', 'sony', 'nikon', 'kodak', 'tamron', 'fujifilm', 'gopro', 'insta ?360', 'iphone', 'webcams?', 'microphones?', 'mics?', 'mouse', 'earbuds?', 'headphones?', 'lens(?:es)?', 'tripods?', 'gimbals?', 'gear', 'amazon', 'unboxing', 'best (?:\\w+ )?cameras?', 'action cameras?', 'setup tour', 'dream \\w+ setup', 'desk setup', 'budget light', 'buy this setup', 'black friday', 'deals'];
const rx = w => new RegExp('(?<![\\p{L}\\p{N}])(?:' + w.join('|') + ')(?![\\p{L}\\p{N}\\p{M}])', 'iu');
const RX = Object.fromEntries(Object.entries(SUBJECTS).map(([k, w]) => [k, rx(w)]));
const NRX = Object.fromEntries(Object.entries(NOT).map(([k, w]) => [k, rx(w)]));
const JRX = rx(JUNK), PRX = rx(PROMO), GRX = rx(GEAR);

function seconds(iso) {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(iso || '');
  return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : 0;
}
/* A title with Hindi letters and no real English word is probably pure Hindi. */
const pureHindi = t => /\p{Script=Devanagari}/u.test(t) && !/[A-Za-z]{2,}/.test(t);

/* v: a video from YouTube. find: true for videos from search.
   whole: the whole channel is about this subject, so its titles need no matching word.
   Returns {ok, why, short}. */
function judge(v, subject, find, whole) {
  const s = v.snippet, st = v.status || {}, len = seconds(v.contentDetails?.duration), no = why => ({ ok: false, why });
  if (st.privacyStatus && st.privacyStatus !== 'public') return no('not public');
  if (st.embeddable === false) return no('cannot play in our app');
  if (s.liveBroadcastContent && s.liveBroadcastContent !== 'none') return no('live or not started');
  if (!len) return no('no length');
  if (JRX.test(s.title)) return no('clickbait words');
  if (PRX.test(s.title)) return no('course advert');
  if (subject === 'Content' && GRX.test(s.title)) return no('gadgets');
  if (find && (s.title.match(/#/g) || []).length > 3) return no('too many hashtags');
  if (NRX[subject]?.test(s.title)) return no('different meaning');
  const inTitle = RX[subject].test(s.title);
  if (find && !inTitle) return no('subject not in title');
  if (!inTitle && !whole && !RX[subject].test((s.tags || []).slice(0, 12).join(' , '))) return no('off-topic');
  if (find && pureHindi(s.title)) return no('probably pure Hindi');
  return { ok: true, why: inTitle ? 'title' : whole ? 'channel' : 'tags', short: len <= 180 };
}
if (typeof module !== 'undefined') module.exports = { judge, seconds, pureHindi };
