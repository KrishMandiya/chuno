import type { ReadyId } from '../types';

/** Matches any of the words as whole words, in English letters or Hindi script. */
const words = (list: string[]) => new RegExp('(?<![\\p{L}\\p{N}])(?:' + list.join('|') + ')(?![\\p{L}\\p{N}\\p{M}])', 'iu');

/** A video must have one of these words, unless its whole channel is about the subject. */
export const TOPIC: Record<ReadyId, RegExp> = {
  ai: words(['ai', 'a\\.i\\.', 'artificial intelligence', 'gen ?ai', 'generative', 'chat ?gpt', 'gpt[- ]?\\d*\\w?', 'openai', 'claude', 'anthropic',
    'gemini', 'llms?', 'prompts?', 'prompting', 'agents?', 'agentic', 'n8n', 'langchain', 'langgraph', 'rag', 'mcp', 'copilot',
    'notebooklm', 'perplexity', 'midjourney', 'vibe coding', 'harness engineering', 'adk', 'evals?', 'embeddings?', 'chatbots?', 'एआई']),
  content: words(['(?:video|photo|film|sound|audio) edit\\w*', 'edit(?:ing|or|ors|s)?', 'davinci', 'resolve', 'premiere(?: pro)?', 'cap ?cut', 'final cut', 'after effects',
    'colou?r grad\\w+', 'transitions?', 'motion graphics', 'story ?telling', 'story ?tellers?', 'tell (?:a|better|great) stor(?:y|ies)', 'screen ?plays?', 'screenwriting',
    'script(?:s|ing|writing)?', 'hooks?', 'thumbnails?', 'content creat\\w+', 'creators?', 'youtube (?:channel|algorithm|growth|videos?|shorts|studio)', 'youtubers?',
    'reels?', 'vlog\\w*', 'b-?roll', 'cinemat\\w+', 'film ?mak\\w+', 'captions?', 'subtitles?', 'talking head', 'viral video\\w*', 'jump cuts?', 'shot list', 'camera (?:movement|angle)s?', 'video ideas?', 'एडिटिंग', 'वीडियो']),
  programming: words(['python', 'program(?:s|mers?|ming)?', 'cod(?:e|er|ers|ing)', 'developers?', 'software', 'web development', 'git', 'git ?hub', 'dsa', 'data structures?', 'algorithms?', 'recursion', 'oops?', 'apis?',
    'javascript', 'typescript', 'java', 'c\\+\\+', 'html', 'css', 'react', 'node(?: ?js)?', 'django', 'flask', 'fast ?api', 'sql', 'linux', 'docker', 'प्रोग्रामिंग', 'पाइथन']),
  aiml: words(['machine learning', 'ml', 'deep learning', 'data scien\\w+', 'data analysis', 'neural net\\w*', 'statistics?', 'probability', 'linear algebra', 'calculus', 'matri(?:x|ces)', 'vectors?', 'regression', 'classification', 'clustering',
    'decision trees?', 'random forests?', 'gradient \\w+', 'back ?propagation', 'numpy', 'pandas', 'matplotlib', 'scikit\\S*', 'sklearn', 'tensorflow', 'pytorch', 'keras', 'transformers?', 'fine.?tun\\w+', 'lora', 'cnns?', 'rnns?', 'lstms?', 'bert', 'kaggle', 'feature engineering']),
  business: words(['business\\w*', 'startups?', 'entrepreneur\\w*', '(?:co-?)?founders?', 'sales', 'sell(?:ing)?', 'marketing', 'brand(?:s|ing)?', 'customers?', 'clients?', 'pric(?:e|es|ing)', 'offers?', 'funnels?', 'leads?', 'negotiat\\w+',
    'revenue', 'profits?', 'cash ?flow', 'unit economics', 'hiring', 'leadership', 'investors?', 'fundrais\\w+', 'equity', 'product.?market fit', 'mvp', 'बिज़नेस', 'बिजनेस']),
  communication: words(['english', 'अंग्रे(?:ज़?|\\u095b)ी', 'इंग्लिश', 'grammar', 'vocabulary', 'pronunciation', 'accents?', 'fluen(?:t|cy|tly)', 'speak(?:ing|ers?)?', 'speech(?:es)?', 'communicat\\w+', 'conversations?', 'small talk', 'listening', 'body language', 'confiden(?:t|ce)', 'voice', 'vocal',
    'presentations?', 'audience', 'stage fear', 'soft skills?', 'personality', 'emotional intelligence', 'negotiat\\w+', 'persua\\w+', 'influence', 'assertive\\w*', 'criticism', 'leadership']),
};

/** Words that look right but mean something else. */
export const NOT_TOPIC: Partial<Record<ReadyId, RegExp>> = {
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
export const HYPE = /\$\s?[\d.,]+\s?[km]?\b|₹\s?\d|\bsell\b|make money|rich|parasite|followers|0 ?se ?\d|dark secret|viral karne ka secret|destroys|killer (?:is|\?)|killer\?|live\)|करोड़|high.income|freelanc/i;

/** In Business, selling is a lesson. Getting rich and tricks are not. */
const BUSINESS_HYPE = /\$\s?\d|₹|\d ?cr\b|\bpodcast\b|\bep\.? ?\d|\bepisode\b|fireside|\bbrutal\b|\bwarning\b|ugly truth|disaster|shark tank|network marketing|\bama\b|\brs\.? ?\d|\bcrores?\b|\blakhs?\b|m[iu]ll?ionaires?|billionaires?|\brich\b|make money|money online|passive income|\bpaisa\b|ameer|\bdark\b|\bsecrets?\b|\btricks?\b|\bscams?\b|\bhacks?\b|insane|destroy|\bfigures?\b|करोड़|लाख|अमीर|\blive\b/i;
/** Jobs, news and talk about learning: not lessons in programming or AI/ML. LeetCode videos solve one small puzzle. */
const CAREER = /leet ?code|study plan|\bnotes\b|\bfree\b.{0,30}\bcourses?\b|\bfaq\b|\bdoubts?\b|\btransition|\breplace[sd]?\b|better than|\bbuzz\b|\bsalar(?:y|ies)\b|\bjobs?\b|\bcareers?\b|\bhired?\b|\bplacements?\b|\bresume\b|\binterview\w*|\blay ?offs?\b|\broad ?maps?\b|\blpa\b|\bfaang\b|\binternships?\b|\bnews\b|\bpodcasts?\b|\blive\b/i;
/** English for exams and children, tricks to control people, and money: not lessons in speaking and dealing with people. */
const NOT_SPEAKING = /\$\s?\d|₹|\blakhs?\b|\bcrores?\b|\brich\b|millionaires?|make (?:more )?money|\bincome\b|\bdark\b|manipulat|hypnoti|वशीकरण|\bflirt|girlfriend|boyfriend|\bdating\b|\bpodcast\b|\bep\.? ?#? ?\d|\bepisode\b|\blive\b|\bielts\b|\btoefl\b|\bpte\b|\bssc\b|\bupsc\b|competitive exams?|board exams?|\bclass (?:9|10|11|12)(?:th)?\b|\bkids?\b|children|housewi(?:fe|ves)|homemakers?|\bfunny\b|comedy|riddles?|in (?:just |only )?\d+ days?|network marketing|direct selling|(?:my|new) book|book tour|\bvlog|test your personality|personality (?:test|traits)/i;
const either = (a: RegExp, b: RegExp) => new RegExp(`${a.source}|${b.source}`, 'i');
/** Titles that promise something, or only talk about the subject. */
export const PROMISES: Record<ReadyId, RegExp> = { ai: HYPE, content: HYPE, programming: either(HYPE, CAREER), aiml: either(HYPE, CAREER), business: BUSINESS_HYPE, communication: NOT_SPEAKING };

/** For subjects a person made: their words can mean anything, so only clear clickbait stays out. */
export const OWN_JUNK = words(['shocking', 'you won.?t believe', 'gone wrong', 'exposed', 'get rich', 'crorepati', 'earn (?:money|₹|\\$|rs)', 'secret trick', '100% (?:guarantee|profit)', 'free money', 'giveaway', 'prank', 'live ?stream', '(?:course|cohort|batch) announcement', 'my other channels?']);

/** Adverts, live talks, other languages, and things that are not lessons. */
export const SKIP = /announc(?:ing|ement)|course details|fee structure|induction|bootcamp|udemy|vidya ai|live (?:session|q&a)|telugu|tamil|malayalam|kannada|tagalog|urdu|barashada|contact \d|\p{Script=Arabic}|\p{Script=Telugu}|\p{Script=Tamil}|\p{Script=Bengali}|\p{Script=Malayalam}|\p{Script=Kannada}|lunch & learn|🐙|another video to get/iu;

/** The user edits in Premiere Pro on a laptop. */
export const OTHER_APP = /davinci|resolve|filmora|cap ?cut|kine ?master|inshot|alight|photoshop|photopea|canva|edits app|\bvn\b|\bmobile\b|\bphone\b|মোবাইল/i;

export const EASY = /beginner|basics?\b|fundamentals|introduction|getting started|explained|for everyone|in \d+ min|step.by.step|kaise|what is/i;
export const HARD = /advanced?|masterclass|production|deep dive|full course|complete course/i;
