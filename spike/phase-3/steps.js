/* THROWAWAY test code for phase 3: a feed that follows learning steps.
   main: chosen by hand from titles, descriptions and chapter lists, in learning order. NOT watched yet.
   more: extra videos placed by hand, because their titles do not show the topic.
   has / not: words in a title that place other videos in this step. */
const PATH = {
  AI: [
    { name: 'Understand AI', main: ['LFs2z7UUDJU', 'mUw27wG7uFA', 'hhHkaZRwBBU', 'q90cWKfItQU'], more: ['4uvq8Cz3A7Y', 'OWPRU_Pc4Ng', '0MvcuIrects'],
      has: /what is (?:generative ai|gen ?ai|an? llm|ai\??(?= *(?:$|\|)))|how (?:llms?|chatgpt|ai) (?:models? )?works?|inside chatgpt|models kaise|essential ai skill|ai fundamentals|ai roadmap|model distillation|\bai complete crash course|master ai in|learn ai|ai can teach/i, not: /security|prompt|agentic|langchain|engineer|coding|bubble/i },
    { name: 'Prompting', main: ['IIY7J7N4tQo', 'p09yRj47kNM', 'sOTX-Akn_CI'], more: ['Qx0fCqpkBus'],
      has: /prompt(?:s|ing)?\b/i, not: /injection|promptware|hacking|langchain|slash|salary|setup|production/i },
    { name: 'Useful AI tools', main: ['htZRCE2GgIs', 'OAUF574I7Gk', 'ntDI2fCgcb0'],
      has: /ai (?:tools?|apps)\b|notebooklm|perplexity|everything free|ways to use|chatgpt (?:feature|tutorial|course|full course|ai full)|every chatgpt|cowork|claude in \d|google ai studio|gemini in/i, not: /coding|developer|langchain|langgraph|adk|agent|prompt|resume/i },
    { name: 'First agent, without code', main: ['k5jYwyhDMxA', 'qU3fmidNbJE', 'DV0Ln7HRyJQ', 'wB8pSZ3cjIM'], more: ['4LINhsEZEDI', 'BacJ6sEhqMo', 'kYkZI3oj2W4', '_ZqSFVi6UDY'],
      has: /n8n|make\.com|zapier|no.?cod(?:e|ing)|without coding|first (?:whatsapp )?ai agent|agents? fundamentals/i, not: /claude code|javascript|webhook/i },
    { name: 'Claude Code', main: ['YjLF6jTyAVk', '-Lt-ntUDj-g', 'lN5tLx2_7HQ', 'QzA12C5NsjU'], more: ['h4tHDFCPmQE', 'PjrXaC5UsIw', 'hTAWHgQI4xg', 'EkdIZXDnRK8', 'goU9VIXA8II', 'qYNs80FKIVc'],
      has: /claude code|claude (?:custom )?sub ?agents|claude \+ mcp|vibe.?coding|agentic coding|ai coding the right/i, not: /leak|genome/i },
    { name: 'Agents with code', main: ['GWnSsjT4V68', 'X4FVEEegCbk', 'vUYnRGotTbo', 'D5KhiCDM9XQ', 'bAWujyAl1Kk'], more: ['BHGTA6ZEls4', 'ZVPlLaehjLk', 'bNRhppHct54', '4Vg2aVtrX8k', 'BwXremQ-i6I', 'XN3xNJvWXsc', '-W2JdSl1v48', 'vRZNJWw78BQ'], note: 'You need basic Python for this step.',
      has: /langgraph|langchain|building ai agents?|\bmcp\b|model context protocol|\brag\b|google adk|crew ?ai|pydantic ai|agent sdk|agentic ai/i, not: /eval|attack|interview|new course/i },
  ],
  Content: [
    { name: 'Start editing', main: ['I3Q0pHTslF4', 'WX55bIKlo4o', '919M0Jpt3Fo'],
      has: /start video editing|(?:learn|master) video editing|editing from mobile|edit youtube video for beginners|first youtube video|video editing (?:full )?course|editing.{0,20}(?:for beginners|complete beginner)|video editing roadmap|edit videos like a pro/i, not: /davinci|filmora|class \d/i },
    { name: 'Learn Premiere Pro', main: ['lM7bWBBJNm0', 'u4vX5RgUX0E', 'n-eV1A6NLBk', 'wuGxvkR7sHI'],
      more: ['h6oxKf7m3OM', 'BeH1I5n-798', 'IEhOIdeet_o', 'x3BKYI6NSng', 'axuksj7FlS8', 'VmWWQEyZmrk', '48Fn-PQILIY', 'HhB8QNdOiZI', '13OCb1gMDUs', 'bKYS7Np75BE', 'H8QPhAabcBM', 'Y6rb12zuW10', 'HsFSKkPwb_s', 'g-rPSF1ccEI', 'jqs2YouNAIQ', 'QT0587jRsHg', 'kfsSIapzdN0', 'N94CF7kPsA4', 'GwRtbdCF7Sk', 'FAdCOcqfiOQ', 'MBGWks25fnw'],
      handOnly: 1, /* search gives dozens of near-identical beginner courses */ 
      has: /premi(?:er|ere)\b/i, not: /requirements|codecs/i },
    { name: 'Make edits look better', main: ['idb8wFuqQJQ', 'ZIa0s13_J8s', 'J0ydlAqg6_8', 'FjpnOstqBvs', '_8inS5VCfEM'], more: ['FdBPNITGTsg', '6dndWtuDfLQ', 'an07U4DWXDo', 'npHWo0Dgb28', 'JOm_EqBoW0M'],
      has: /editing looks? (?:cheap|premium)|reviewed 50|sound design|music tricks?|copyright free music|editing (?:tricks?|hacks?|mistakes?|secrets?)|look cinematic|motion graphics|seamless transitions|what the f\*+k to edit|top 1% video editor|10 things every/i, not: /photoshop|qna|industry/i },
    { name: 'Hooks', main: ['fPfPOQYl924', 'TQ7kuoNcni0', 'Ni8mvDajVOA'], more: ['822eeaOBVII', '-WgzNFEu61o', 'sbMgYMY9Ryw'],
      has: /\bhooks?\b|first \d+ sec|retention|viewer attention|addictive|intro\b/i, not: /story|script/i },
    { name: 'Scripts', main: ['q2bOMglypxg', '9VKsxvBoEEc', 'M3fc6wzx9eI'], more: ['Y5S4PyBR364', '9MktQ2eCR-4', 'NdSGZ-RNdTw', 'KADoPXknQCI', '30MO4LEf8cE', 'FXGj-WVtxwM', 'DUTb65KYjtI', 'eehsTl9o5kE', 'YjTxiyAjSZ8', 'a5438jzwVnQ'],
      has: /\bscript(?:s|ing)?\b/i, not: /description|subscription|teleprompter|photoshop/i },
    { name: 'Storytelling', main: ['7F0Qb4RCr6s', 'NeTJRCycYXQ', 'qSeXh7V3GXI', 'WMcWLFtGnAs'], more: ['oTTaZz8PJsI', 'e8nMhb9Z7ko', 'FXKNC5izQ94', 'zhhJIkpnvsE', 'bgLSgFDMF1k', 'S0QMxzEVuDI', 'j56WPBaiPYQ', 'ulm7bcB2xvY', 'jgZXDeGjf84', 'AvtOY0YrF-g', '1Ko9mWdqW-M', 'epTFIBFby3A', 't5Z-Q1bg1tU', 'qNXh2P1vwg8', '5ho3oaQwWcw', '7bfWd3Pak-E', 'D5RkABUQfkM', 'UPtkVL0CrLU', 'xpS3jKLN3RI'],
      has: /story ?telling|tell (?:a|any|better) stor/i, not: /kahani|cartoon|coraline/i },
  ],
};
/* No channel is ever blocked. The user edits in Premiere Pro on a laptop, so lessons for other
   editing apps and phone editing stay out. */
const OTHER_APP = /davinci|resolve|filmora|cap ?cut|kine ?master|inshot|alight|photoshop|photopea|canva|edits app|\bvn\b|\bmobile\b|\bphone\b|মোবাইল/i;
/* Stricter than filter.js: money promises and "growth system" titles. */
const HYPE = /\$\s?[\d.,]+\s?[km]?\b|₹\s?\d|\bsell\b|make money|rich|parasite|followers|0 ?se ?\d|dark secret|viral karne ka secret|destroys|killer\?|live\)|करोड़|high.income|freelanc/i;
/* Adverts, live talks, other languages, and things that are not lessons. */
const SKIP = /announcement|course details|fee structure|induction|bootcamp|udemy|vidya ai|live (?:session|q&a)|telugu|tamil|malayalam|kannada|tagalog|urdu|barashada|contact \d|\p{Script=Arabic}|\p{Script=Telugu}|\p{Script=Tamil}|\p{Script=Bengali}|\p{Script=Malayalam}|\p{Script=Kannada}|lunch & learn|🐙|another video to get/iu;
const EASY = /beginner|basics?\b|fundamentals|introduction|getting started|explained|for everyone|in \d+ min|step.by.step|kaise|what is/i;
const HARD = /advanced?|masterclass|production|deep dive|full course|complete course/i;

/* Search results from a channel we already use are not "new". */
function prepare(raw) { const known = new Set(raw.filter(v => !v.f).map(v => v.c)); return raw.map(v => { const o = { ...v, f: v.f && !known.has(v.c) && byHand(v.s, v.id) < 0 ? 1 : 0 }; o.k = stepOf(o); return o; }).filter(v => v.k >= 0); }
const byHand = (sub, id) => PATH[sub].findIndex(s => s.main.includes(id) || s.more?.includes(id));
function level(v) { return HARD.test(v.t) || v.n > 5400 ? 2 : EASY.test(v.t) || v.n < 720 ? 0 : 1; }
/* Which step does this video belong to? -1 means none, so it stays out. */
function stepOf(v) {
  const m = byHand(v.s, v.id); if (m >= 0) return m;
  if (HYPE.test(v.t) || SKIP.test(v.t) || (v.s === 'Content' && OTHER_APP.test(v.t))) return -1;
  if (v.s === 'AI' && v.d && v.d < '2025') return -1; /* AI changes fast */
  const k = PATH[v.s].findIndex(s => s.has.test(v.t) && !s.not?.test(v.t));
  return k >= 0 && PATH[v.s][k].handOnly && v.f ? -1 : k;
}
const blank = () => ({ AI: { step: 0, done: [], easy: 0 }, Content: { step: 0, done: [], easy: 0 }, no: [] });
const left = (st, sub) => (PATH[sub][st[sub].step]?.main || []).filter(id => !st[sub].done.includes(id) && !st.no.includes(id));
/* Moves on when no main video is left. Returns true if a new step opened. */
function advance(st, sub) { const at = st[sub].step; if (at < PATH[sub].length && !left(st, sub).length) { st[sub].step++; st[sub].easy = 0; } return st[sub].step !== at; }

/* A channel with many No answers comes a little later, never disappears. Below 0 is earlier. */
function taste(pool, st) {
  const c = {}, no = new Set(st.no); for (const v of pool) { const d = v.y === 1 ? -1 : v.y === 0 || no.has(v.id) ? 1 : 0; c[v.c] = (c[v.c] || 0) + d; }
  return v => Math.max(-0.5, Math.min(0.5, (c[v.c] || 0) * 0.12));
}
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
/* pool: videos with .k (step number). Same input always gives the same order.
   In every 10 places: 8 current step, 1 next step, 1 new find. */
function build(pool, st, subs, day = '') {
  const gone = new Set([...st.no, ...subs.flatMap(s => st[s].done)]), used = new Set(), lists = {};
  const byId = new Map(pool.map(v => [v.id, v])), like = taste(pool, st);
  for (const s of subs) {
    const k = st[s].step, mine = pool.filter(v => v.s === s && !gone.has(v.id) && v.y !== 0), mains = left(st, s).map(id => byId.get(id)).filter(Boolean);
    const order = a => a.map(v => [level(v) * (k < 2 || st[s].easy ? 2 : 1) + (hash(v.id + day) % 1000) / 1000 * 1.5 + like(v) - (byHand(s, v.id) >= 0 ? 0.6 : 0), v]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    const fits = v => !st[s].easy || level(v) < 2, other = v => !mains.includes(v);
    lists[s] = {
      now: [...mains.map(v => ({ v, why: 'main' })), ...order(mine.filter(v => v.k === k && !v.f && other(v) && fits(v))).map(v => ({ v, why: 'step' }))],
      find: order(mine.filter(v => v.k === k && v.f && other(v) && fits(v))).map(v => ({ v, why: 'new' })),
      next: [...(PATH[s][k + 1]?.main || []).map(id => byId.get(id)).filter(v => v && !gone.has(v.id)).map(v => ({ v, why: 'next' }))],
    };
  }
  const out = [], turn = { n: 0 };
  const take = kind => {
    for (let i = 0; i < subs.length; i++) {
      const s = subs[(turn.n + i) % subs.length], l = lists[s][kind]; if (!l.length) continue;
      const recent = out.slice(-2).map(o => o.v.c);
      let j = l[0].why === 'main' ? 0 : l.findIndex(o => !recent.includes(o.v.c)); if (j < 0) j = 0;
      const o = l.splice(j, 1)[0]; if (used.has(o.v.id)) return take(kind);
      used.add(o.v.id); out.push(o); turn.n = (turn.n + i + 1) % subs.length; return true;
    }
    return false;
  };
  /* When checked videos run out, a few new finds follow and then the feed really ends. */
  let extra = 5 * subs.length;
  for (let p = 0; subs.some(s => lists[s].now.length) || (extra > 0 && subs.some(s => lists[s].find.length)); p = (p + 1) % 10) {
    if (p === 5 && take('next')) continue;
    if (p === 8 && take('find')) continue;
    if (!take('now')) { take('find'); extra--; }
  }
  return out;
}
if (typeof module !== 'undefined') module.exports = { PATH, prepare, OTHER_APP, stepOf, level, blank, left, advance, build };
