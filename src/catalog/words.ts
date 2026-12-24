import type { SubjectId } from '../types';

/** Matches any of the words as whole words, in English letters or Hindi script. */
const words = (list: string[]) => new RegExp('(?<![\\p{L}\\p{N}])(?:' + list.join('|') + ')(?![\\p{L}\\p{N}\\p{M}])', 'iu');

/** A video must have one of these words, unless its whole channel is about the subject. */
export const TOPIC: Record<SubjectId, RegExp> = {
  ai: words(['ai', 'a\\.i\\.', 'artificial intelligence', 'gen ?ai', 'generative', 'chat ?gpt', 'gpt[- ]?\\d*\\w?', 'openai', 'claude', 'anthropic',
    'gemini', 'llms?', 'prompts?', 'prompting', 'agents?', 'agentic', 'n8n', 'langchain', 'langgraph', 'rag', 'mcp', 'copilot',
    'notebooklm', 'perplexity', 'midjourney', 'vibe coding', 'adk', 'evals?', 'embeddings?', 'chatbots?', 'एआई']),
  content: words(['(?:video|photo|film|sound|audio) edit\\w*', 'edit(?:ing|or|ors|s)?', 'davinci', 'resolve', 'premiere(?: pro)?', 'cap ?cut', 'final cut', 'after effects',
    'colou?r grad\\w+', 'transitions?', 'motion graphics', 'story ?telling', 'story ?tellers?', 'tell (?:a|better|great) stor(?:y|ies)', 'screen ?plays?', 'screenwriting',
    'script(?:s|ing|writing)?', 'hooks?', 'thumbnails?', 'content creat\\w+', 'creators?', 'youtube (?:channel|algorithm|growth|videos?|shorts|studio)', 'youtubers?',
    'reels?', 'vlog\\w*', 'b-?roll', 'cinemat\\w+', 'film ?mak\\w+', 'captions?', 'subtitles?', 'talking head', 'viral video\\w*', 'jump cuts?', 'shot list', 'camera (?:movement|angle)s?', 'video ideas?', 'एडिटिंग', 'वीडियो']),
};

/** Words that look right but mean something else. */
export const NOT_TOPIC: Record<SubjectId, RegExp> = {
  ai: words(['travel agents?', 'real estate agents?']),
  content: words(['react', 'hooks? in react', 'git hooks?', 'javascript', 'java ?script', 'bash', 'shell script\\w*', 'code editor', 'python script\\w*']),
};

export const JUNK = words(['shocking', 'you won.?t believe', 'gone wrong', 'exposed', 'get rich', 'overnight', 'crorepati', 'ameer', 'lakhs? (?:per|a|every|in) (?:day|week|month)',
  '\\$\\s?[\\d,]+k? ?(?:/|per|a|in) ?(?:day|week|month|hour)', '₹\\s?[\\d,]+ ?(?:/|per|a|in|daily) ?(?:day|week|month|hour)?', 'earn (?:money|₹|\\$|rs)', 'paisa? kama\\w*', 'secret trick', '100% (?:guarantee|profit)', 'free money', 'giveaway', 'prank', 'roast', 'live ?stream',
  'holy sh\\S*', 'holy', 'p\\*rn', 'just dropped', 'addicted?', 'insane', 'hate me']);

/** Course adverts and channel announcements. */
export const ADVERT = words(['launching', 'discounts?', 'enrol\\w*', 'waitlist', 'admissions?', 'coupon\\w*', 'diwali', 'new batch', '(?:course|cohort) announcement', 'my other channels?']);

/** Shopping and gadgets: not editing, storytelling, scripts or hooks. */
export const GADGET = words(['dji', 'canon', 'sony', 'nikon', 'kodak', 'tamron', 'fujifilm', 'gopro', 'insta ?360', 'iphone', 'webcams?', 'microphones?', 'mics?', 'mouse', 'earbuds?', 'headphones?', 'lens(?:es)?', 'tripods?', 'gimbals?', 'gear', 'amazon', 'unboxing', 'best (?:\\w+ )?cameras?', 'action cameras?', 'setup tour', 'dream \\w+ setup', 'desk setup', 'budget light', 'buy this setup', 'black friday', 'deals']);

/** Money promises and "growth system" titles. */
export const HYPE = /\$\s?[\d.,]+\s?[km]?\b|₹\s?\d|\bsell\b|make money|rich|parasite|followers|0 ?se ?\d|dark secret|viral karne ka secret|destroys|killer\?|live\)|करोड़|high.income|freelanc/i;

/** Adverts, live talks, other languages, and things that are not lessons. */
export const SKIP = /announcement|course details|fee structure|induction|bootcamp|udemy|vidya ai|live (?:session|q&a)|telugu|tamil|malayalam|kannada|tagalog|urdu|barashada|contact \d|\p{Script=Arabic}|\p{Script=Telugu}|\p{Script=Tamil}|\p{Script=Bengali}|\p{Script=Malayalam}|\p{Script=Kannada}|lunch & learn|🐙|another video to get/iu;

/** The user edits in Premiere Pro on a laptop. */
export const OTHER_APP = /davinci|resolve|filmora|cap ?cut|kine ?master|inshot|alight|photoshop|photopea|canva|edits app|\bvn\b|\bmobile\b|\bphone\b|মোবাইল/i;

export const EASY = /beginner|basics?\b|fundamentals|introduction|getting started|explained|for everyone|in \d+ min|step.by.step|kaise|what is/i;
export const HARD = /advanced?|masterclass|production|deep dive|full course|complete course/i;
