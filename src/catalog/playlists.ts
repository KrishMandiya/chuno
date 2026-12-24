import type { Lang, ReadyId } from '../types';

/** A teacher's playlist that can be followed from the first lesson to the last. Chosen by a person. */
export interface Course {
  id: string;
  /** Our own short name, not YouTube's title. */
  name: string;
  by: string;
  subject: ReadyId;
  /** The step it belongs to. */
  step: string;
  /** Other steps that need it too. */
  also?: { subject: ReadyId; step: string }[];
  lang: Lang;
  /** The teacher adds new lessons at the top, so the list must be turned around. */
  newestFirst?: boolean;
  /** The list is not quite in order, but the titles have numbers. */
  numbered?: boolean;
  /** Lessons that do not fit the course. */
  skip?: string[];
  note?: string;
}

export const COURSES: Course[] = [
  { id: 'PLZoTAELRMXVM9033R6vUH8NabsbJNW3Eg', name: 'Start with Claude', by: 'Krish Naik', subject: 'ai', step: 'claude-code', lang: 'english', newestFirst: true },
  { id: 'PLKnIA16_RmvaYH3poI0oJvbDF4zEvpq8W', name: 'Claude Code from zero', by: 'CampusX', subject: 'ai', step: 'claude-code', lang: 'hinglish' },
  { id: 'PLKnIA16_RmvaTbihpo4MtzVm4XOQa0ER0', name: 'AI apps with LangChain', by: 'CampusX', subject: 'ai', step: 'code-agents', lang: 'hinglish' },
  { id: 'PLKnIA16_RmvYsvB8qkUQuJmJNuiCUJFPL', name: 'AI agents with LangGraph', by: 'CampusX', subject: 'ai', step: 'code-agents', lang: 'hinglish' },
  { id: 'PLKnIA16_Rmva_oZ9F4ayUu9qcWgF7Fyc0', name: 'Connect AI to your tools with MCP', by: 'CampusX', subject: 'ai', step: 'code-agents', lang: 'hinglish' },
  { id: 'PLKnIA16_Rmva0dRLWEHLznSHKbFD_RJfX', name: 'Let AI answer from your documents (RAG)', by: 'CampusX', subject: 'ai', step: 'code-agents', lang: 'hinglish', skip: ['K_-oWRYBkmE'] },
  { id: 'PLC9glLK7aJd4', name: 'AI agents with Google ADK', by: 'CampusX', subject: 'ai', step: 'code-agents', lang: 'hinglish' },
  { id: 'PLEneLIDJFpcA', name: 'Test your AI apps', by: 'CampusX', subject: 'ai', step: 'ai-engineer', also: [{ subject: 'aiml', step: 'ml-llm' }], lang: 'hinglish', skip: ['4zn-gSckVTQ'] },
  { id: 'PLNxQDA0Hq_Nk', name: 'Safe and secure AI apps', by: 'Krish Naik', subject: 'ai', step: 'ai-engineer', lang: 'english', newestFirst: true },

  { id: 'PLTukPelH6ee5_v3nky06GOXzELQ7Em-Ck', name: 'Premiere Pro in 12 classes', by: 'Raj Photo Editing', subject: 'content', step: 'premiere', lang: 'hinglish' },
  { id: 'PLgc0GNip2uYVLx-9dimbfCL7Lgkyqjqaf', name: 'Premiere Pro basics', by: 'Think Media', subject: 'content', step: 'premiere', lang: 'english' },
  { id: 'PLEzQZpmbzckV0_a2QCO2qF9Yfe-LKSDha', name: 'Camera shots, angles and movement', by: 'StudioBinder', subject: 'content', step: 'better-edits', lang: 'english' },
  { id: 'PLEKnlKeihs_c_TwE4n8GgvOhxI6K3uuH6', name: 'How YouTubers hook you', by: 'Film Booth', subject: 'content', step: 'hooks', lang: 'english' },
  { id: 'PLgDlXPZBBb3JjX-kPTdX4wbiPlTmY7EPl', name: 'Story structure in famous films', by: 'Lessons from the Screenplay', subject: 'content', step: 'storytelling', lang: 'english' },
  { id: 'PLgc0GNip2uYUOFT6t6d4A6-I7mrEdTYu5', name: 'Videos that get views', by: 'Think Media', subject: 'content', step: 'grow', lang: 'english' },

  { id: 'PLu0W_9lII9agwh1XjRt242xIpHhPT2llg', name: 'Python for beginners', by: 'CodeWithHarry', subject: 'programming', step: 'py-start', also: [{ subject: 'ai', step: 'code-agents' }], lang: 'hinglish', note: 'Do this first if you have never written code.' },
  { id: 'PLu71SKxNbfoBsMugTFALhdLlZ5VOqCg2s', name: 'Python with exercises', by: 'Chai aur Code', subject: 'programming', step: 'py-flow', lang: 'hinglish', skip: ['Ca5DLSDfPec', 'ADjFcApMoIs', 'mIw7HppKRys'] },
  { id: 'PL-osiE80TeTskrapNbzXhwoFUiLCjGgY7', name: 'Python, clearly explained', by: 'Corey Schafer', subject: 'programming', step: 'py-start', lang: 'english' },
  { id: 'PL-osiE80TeTsqhIuOqKhwlXsIBIdSeYtc', name: 'Classes in Python', by: 'Corey Schafer', subject: 'programming', step: 'py-bigger', lang: 'english' },
  { id: 'PLu71SKxNbfoAMcPw8uJXxjeLwYQV8MkpQ', name: 'DSA in Python', by: 'Chai aur Code', subject: 'programming', step: 'dsa', lang: 'hinglish', numbered: true, skip: ['9J1R3NVsT3Y', 'XpYC980Ft1U', 'hpsdorIGDv4'] },
  { id: 'PLeo1K3hjS3uu_n_a__MI_KktGTLYopZ12', name: 'Data structures in short lessons', by: 'codebasics', subject: 'programming', step: 'dsa', lang: 'english' },
  { id: 'PLot-Xpze53lfQmTEztbgdp8ALEoydvnRQ', name: 'Practise with easy problems', by: 'NeetCode', subject: 'programming', step: 'dsa', lang: 'english', note: 'Try each problem yourself on leetcode.com first. Then watch how it is solved.' },

  { id: 'PLKnIA16_Rmvbr7zKYQuBfsVkjoLcJgxHH', name: 'Machine learning in 100 days', by: 'CampusX', subject: 'aiml', step: 'ml-idea', lang: 'hinglish' },
  { id: 'PLkDaE6sCZn6FNC6YRfRQc_FbeQrF8BwGI', name: 'Machine learning with Andrew Ng', by: 'DeepLearning.AI', subject: 'aiml', step: 'ml-idea', lang: 'english' },
  { id: 'PLTDARY42LDV6YHSRo669_uDDGmUEmQnDJ', name: 'Statistics from zero', by: 'Krish Naik Hindi', subject: 'aiml', step: 'ml-maths', lang: 'hinglish' },
  { id: 'PLZHQObOWTQDPD3MizzM2xVFitgF8hE_ab', name: 'Linear algebra in pictures', by: '3Blue1Brown', subject: 'aiml', step: 'ml-maths', lang: 'english' },
  { id: 'PLeo1K3hjS3uvCeTYTeyfe0-rN5r8zn9rw', name: 'Machine learning with Python', by: 'codebasics', subject: 'aiml', step: 'ml-models', lang: 'english' },
  { id: 'PLKnIA16_RmvYuZauWaPlRTC54KxSNLtNn', name: 'Deep learning in 100 days', by: 'CampusX', subject: 'aiml', step: 'ml-neural', lang: 'hinglish', skip: ['2dH_qjc9mFg'] },
  { id: 'PLKnIA16_Rmvboy8bmDCjwNHgTaYH2puK7', name: 'PyTorch for beginners', by: 'CampusX', subject: 'aiml', step: 'ml-neural', lang: 'hinglish' },
  { id: 'PLZHQObOWTQDNU6R1_67000Dx_ZCJB-3pi', name: 'Neural networks in pictures', by: '3Blue1Brown', subject: 'aiml', step: 'ml-neural', lang: 'english' },
  { id: 'PLblh5JKOoLUIxGDQs4LFFD--41Vzf-ME1', name: 'Neural networks, one step at a time', by: 'StatQuest', subject: 'aiml', step: 'ml-neural', lang: 'english', skip: ['zxagGtF9MeU'] },
  { id: 'PLKnIA16_RmvZ41tjbKB2ZnwchfniNsMuQ', name: 'Put a model online', by: 'CampusX', subject: 'aiml', step: 'ml-llm', lang: 'hinglish', skip: ['VjPrWc0NQP0'] },
  { id: 'PLAqhIrjkxbuWI23v9cThsA9GvCAUhRvKZ', name: 'Build GPT from zero', by: 'Andrej Karpathy', subject: 'aiml', step: 'ml-llm', lang: 'english', note: 'Harder than the others: everything is written in code.' },

  { id: 'PLWc1yfTYfqNEtlnwdjE0WweGpXpKaobcz', name: 'Business in 40 short lessons', by: 'Sandeep Maheshwari', subject: 'business', step: 'biz-basics', lang: 'hinglish' },
  { id: 'PLQ-uHSnFig5M9fW16o2l35jrfdsxGknNB', name: 'How to start a startup', by: 'Y Combinator', subject: 'business', step: 'biz-idea', lang: 'english', newestFirst: true },
  { id: 'PLzKJi2GjpkEHsz_occmWo6wMxic-0PoBZ', name: 'Customers, price and offer', by: 'The Futur', subject: 'business', step: 'biz-offer', lang: 'english' },
  { id: 'PLd9tDukllEeoC1ybK9jVjpEGaVcGRZuqW', name: 'Learn to sell', by: 'Sahil Khanna', subject: 'business', step: 'biz-sell', lang: 'hinglish', newestFirst: true },
  { id: 'PLd9tDukllEepGimqr-eiBtvPEahDkUShQ', name: 'Marketing for a small business', by: 'Sahil Khanna', subject: 'business', step: 'biz-market', lang: 'hinglish', newestFirst: true },

  { id: 'PLvXbn5FzrrpIXxRFREMY8WyNXsuspMl1N', name: 'Spoken English in small steps', by: 'English Connection', subject: 'communication', step: 'en-start', lang: 'hinglish', skip: ['V0defbHDd58'] },
  { id: 'PLKWcPfZiScgC_6_u5kdcH6qg_YCyQoZ2e', name: 'Speak along with a teacher', by: 'Speak English With Vanessa', subject: 'communication', step: 'en-start', lang: 'english', note: 'Listen, stop, and repeat out loud.' },
  { id: 'PLvXbn5FzrrpImcEzrWavZgxiXR39m2zSP', name: 'English grammar, day by day', by: 'English Connection', subject: 'communication', step: 'en-fluent', lang: 'hinglish', skip: ['WJ-bbcQnA1c', 'Y2VA65VcMqU', 'orTlE3xzwTo'] },
  { id: 'PLWc1yfTYfqNFfeyUbhfUXY1LJrBGiPeGL', name: 'Confidence and personality', by: 'Sandeep Maheshwari', subject: 'communication', step: 'voice', lang: 'hinglish' },
  { id: 'PLiObSxAItudKpGrbWVXxd6IzFRJ9vua94', name: 'Become a good listener', by: 'Alexander Lyon', subject: 'communication', step: 'talk', lang: 'english', newestFirst: true, skip: ['Ra6L83XwLko'] },
  { id: 'PLSnPZxJoBf9OZl_nuB6pcxSX5e2qOd-20', name: 'Public speaking from zero', by: 'Public Speaking Academy', subject: 'communication', step: 'stage', lang: 'hinglish', newestFirst: true, skip: ['snSEt9Yyif4', 'HgLrDJDGqwM', 'hFao6yx4tLU', 'BbkNqi3geMk', 'Vmbbwz3VliA', 'vLXKDHjSjyY', 'pqY11OjENug', 'LCIS-eAAtXU', 'jAJ6BKrmOtU', 'MlJ52TU25kw'] },
  { id: 'PLiObSxAItudJIHyZ91bhNHBn649BYz_MV', name: 'Give a good speech', by: 'Alexander Lyon', subject: 'communication', step: 'stage', lang: 'english' },
  { id: 'PLiObSxAItudKHQ2pQrRWmW3HmeGVATXcC', name: 'Speak up without a fight', by: 'Alexander Lyon', subject: 'communication', step: 'people', lang: 'english', newestFirst: true },
];

export type List = Pick<Course, 'id' | 'by' | 'subject' | 'lang'>;
/** Older lessons of our teachers. They come into the feed, step by step, but are not offered as a course. */
export const LISTS: List[] = [
  { id: 'PLZPZq0r_RZOOkUQbat8LyQii36cJf2SWT', by: 'Bro Code', subject: 'programming', lang: 'english' },
  { id: 'PLblh5JKOoLUICTaGLRoHQDuF_7q2GfuJF', by: 'StatQuest', subject: 'aiml', lang: 'english' }, // machine learning
  { id: 'PLblh5JKOoLUK0FLuzwntyYI10UQFUhsY9', by: 'StatQuest', subject: 'aiml', lang: 'english' }, // statistics
  { id: 'PLQ-uHSnFig5PjfCy7mE77XMGhgky9HV3o', by: 'Y Combinator', subject: 'business', lang: 'english' }, // Startup School 2020
  { id: 'PLQ-uHSnFig5OMuEYI4rnNz08BIHxhxdHG', by: 'Y Combinator', subject: 'business', lang: 'english' }, // 2019
  { id: 'PLQ-uHSnFig5NVnJ_cLWM7dLuMQRDeekoX', by: 'Y Combinator', subject: 'business', lang: 'english' }, // 2018
  { id: 'PLzKJi2GjpkEHHf_Ter92iaophXTa7Ae2j', by: 'The Futur', subject: 'business', lang: 'english' }, // pricing
  { id: 'PLzKJi2GjpkEE5gCgf98vhnAf4ynZTCFfx', by: 'The Futur', subject: 'business', lang: 'english' }, // starting
  { id: 'PLd9tDukllEepTKfQr7Cen06yC9hjADvbG', by: 'Sahil Khanna', subject: 'business', lang: 'hinglish' }, // how companies earn
  { id: 'PLd9tDukllEepC2Ga6oqBcuMmuUOR8z6Ev', by: 'Sahil Khanna', subject: 'business', lang: 'hinglish' }, // starting
  { id: 'PLd9tDukllEepWe_LU1m0anjlERuVEvd0s', by: 'Sahil Khanna', subject: 'business', lang: 'hinglish' }, // entrepreneurship
  { id: 'PLd9tDukllEeoEV_iwkpnedKHBIv1eX9ww', by: 'Sahil Khanna', subject: 'business', lang: 'hinglish' }, // marketing
  { id: 'PLd9tDukllEeqwsrsiNmUEFaQvPpOitH7N', by: 'Sahil Khanna', subject: 'business', lang: 'hinglish' }, // managing
  { id: 'PLd9tDukllEerj1lg4yUyQcCpnaJugFUSv', by: 'Sahil Khanna', subject: 'business', lang: 'hinglish' }, // getting things done
  { id: 'PLvXbn5FzrrpIjUwstcuJNyc5AA9sMCjrc', by: 'English Connection', subject: 'communication', lang: 'hinglish' }, // speaking practice
  { id: 'PLvXbn5FzrrpKmBA7q5aLGy3eSVwX6lZKT', by: 'English Connection', subject: 'communication', lang: 'hinglish' }, // common mistakes, many Shorts
  { id: 'PLSnPZxJoBf9PcX_iezzivsdzvkXNgraYv', by: 'Public Speaking Academy', subject: 'communication', lang: 'hinglish' }, // soft skills
  { id: 'PLa6KjAsEawqevPR1LJVjSKaYYt91P0DSY', by: 'Vinh Giang', subject: 'communication', lang: 'english' }, // older lessons
];
