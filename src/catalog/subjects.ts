import type { Lang, ReadyId, Step, Subject, SubjectId } from '../types';
import { AIML, AIML_LANG } from './aiml';
import { BUSINESS, BUSINESS_LANG } from './business';
import { PROGRAMMING, PROGRAMMING_LANG } from './programming';

/**
 * The learning steps. Everything here is chosen by a person.
 * Lessons were chosen from titles, descriptions and chapter lists, not by watching them.
 * Only YouTube IDs are kept here; titles come from YouTube with the user's own key.
 */
export const SUBJECTS: Subject[] = [
  {
    id: 'ai',
    name: 'AI',
    oldest: '2025-01', // AI changes fast
    steps: [
      {
        id: 'understand',
        name: 'Understand AI',
        main: ['LFs2z7UUDJU', 'mUw27wG7uFA', 'hhHkaZRwBBU', 'q90cWKfItQU'],
        more: ['4uvq8Cz3A7Y', 'OWPRU_Pc4Ng', '0MvcuIrects', 'mn0agTT8lG8'],
        has: /what is (?:generative ai|gen ?ai|an? llm|ai\??(?= *(?:$|\|)))|how (?:llms?|chatgpt|ai) (?:models? )?works?|inside chatgpt|models kaise|essential ai skill|ai fundamentals|model distillation|\bai complete crash course|master ai in|ai can teach/i,
        not: /security|prompt|agentic|langchain|engineer|coding|bubble/i,
      },
      {
        id: 'prompting',
        name: 'Prompting',
        main: ['IIY7J7N4tQo', 'p09yRj47kNM', 'sOTX-Akn_CI'],
        more: ['Qx0fCqpkBus'],
        has: /prompt(?:s|ing)?\b/i,
        not: /injection|promptware|hacking|langchain|slash|salary|setup|production/i,
      },
      {
        id: 'tools',
        name: 'Useful AI tools',
        main: ['htZRCE2GgIs', 'OAUF574I7Gk', 'ntDI2fCgcb0'],
        more: [],
        has: /ai (?:tools?|apps)\b|notebooklm|perplexity|everything free|ways to use|chatgpt (?:feature|tutorial|course|full course|ai full)|every chatgpt|cowork|claude in \d|google ai studio|gemini in/i,
        not: /coding|developer|langchain|langgraph|adk|agent|prompt|resume/i,
      },
      {
        id: 'first-agent',
        name: 'First agent, without code',
        main: ['k5jYwyhDMxA', 'qU3fmidNbJE', 'DV0Ln7HRyJQ', 'wB8pSZ3cjIM'],
        more: ['4LINhsEZEDI', 'BacJ6sEhqMo', 'kYkZI3oj2W4', '_ZqSFVi6UDY'],
        has: /n8n|make\.com|zapier|no.?cod(?:e|ing)|without coding|first (?:whatsapp )?ai agent|agents? fundamentals/i,
        not: /claude code|javascript|webhook/i,
      },
      {
        id: 'claude-code',
        name: 'Claude Code',
        main: ['YjLF6jTyAVk', '-Lt-ntUDj-g', 'lN5tLx2_7HQ', 'QzA12C5NsjU'],
        more: ['h4tHDFCPmQE', 'PjrXaC5UsIw', 'hTAWHgQI4xg', 'EkdIZXDnRK8', 'goU9VIXA8II', 'qYNs80FKIVc'],
        has: /claude code|claude (?:custom )?sub ?agents|claude \+ mcp|vibe.?coding|agentic coding|ai coding the right/i,
        not: /leak|genome/i,
      },
      {
        id: 'code-agents',
        name: 'Agents with code',
        note: 'You need basic Python for this step.',
        main: ['GWnSsjT4V68', 'X4FVEEegCbk', 'vUYnRGotTbo', 'D5KhiCDM9XQ', 'bAWujyAl1Kk'],
        more: [
          'BHGTA6ZEls4', 'ZVPlLaehjLk', 'bNRhppHct54', '4Vg2aVtrX8k', 'BwXremQ-i6I', 'XN3xNJvWXsc',
          '-W2JdSl1v48', 'vRZNJWw78BQ',
        ],
        has: /langgraph|langchain|building ai agents?|\bmcp\b|model context protocol|\brag\b|google adk|crew ?ai|pydantic ai|agent sdk|agentic ai/i,
        not: /eval|attack|interview|new course/i,
      },
    ],
  },
  {
    id: 'content',
    name: 'Content',
    steps: [
      {
        id: 'start',
        name: 'Start editing',
        main: ['I3Q0pHTslF4', 'WX55bIKlo4o', '919M0Jpt3Fo'],
        more: [],
        has: /start video editing|(?:learn|master) video editing|editing from mobile|edit youtube video for beginners|first youtube video|video editing (?:full )?course|editing.{0,20}(?:for beginners|complete beginner)|video editing roadmap|edit videos like a pro/i,
        not: /davinci|filmora|class \d/i,
      },
      {
        id: 'premiere',
        name: 'Learn Premiere Pro',
        main: ['lM7bWBBJNm0', 'u4vX5RgUX0E', 'n-eV1A6NLBk', 'wuGxvkR7sHI'],
        more: [
          'h6oxKf7m3OM', 'BeH1I5n-798', 'IEhOIdeet_o', 'x3BKYI6NSng', 'axuksj7FlS8', 'VmWWQEyZmrk',
          '48Fn-PQILIY', 'HhB8QNdOiZI', '13OCb1gMDUs', 'bKYS7Np75BE', 'H8QPhAabcBM', 'Y6rb12zuW10',
          'HsFSKkPwb_s', 'g-rPSF1ccEI', 'jqs2YouNAIQ', 'QT0587jRsHg', 'kfsSIapzdN0', 'N94CF7kPsA4',
          'GwRtbdCF7Sk', 'FAdCOcqfiOQ', 'MBGWks25fnw',
        ],
        has: /premi(?:er|ere)\b/i,
        not: /requirements|codecs/i,
      },
      {
        id: 'better-edits',
        name: 'Make edits look better',
        main: ['idb8wFuqQJQ', 'ZIa0s13_J8s', 'J0ydlAqg6_8', 'FjpnOstqBvs', '_8inS5VCfEM'],
        more: ['FdBPNITGTsg', '6dndWtuDfLQ', 'an07U4DWXDo', 'npHWo0Dgb28', 'JOm_EqBoW0M'],
        has: /editing looks? (?:cheap|premium)|reviewed 50|sound design|music tricks?|copyright free music|editing (?:tricks?|hacks?|mistakes?|secrets?)|look cinematic|motion graphics|seamless transitions|what the f\*+k to edit|top 1% video editor|10 things every/i,
        not: /photoshop|qna|industry/i,
      },
      {
        id: 'hooks',
        name: 'Hooks',
        main: ['fPfPOQYl924', 'TQ7kuoNcni0', 'Ni8mvDajVOA'],
        more: ['822eeaOBVII', '-WgzNFEu61o', 'sbMgYMY9Ryw'],
        has: /\bhooks?\b|first \d+ sec|retention|viewer attention|addictive|intro\b/i,
        not: /story|script/i,
      },
      {
        id: 'scripts',
        name: 'Scripts',
        main: ['q2bOMglypxg', '9VKsxvBoEEc', 'M3fc6wzx9eI'],
        more: [
          'Y5S4PyBR364', '9MktQ2eCR-4', 'NdSGZ-RNdTw', 'KADoPXknQCI', '30MO4LEf8cE', 'FXGj-WVtxwM',
          'DUTb65KYjtI', 'eehsTl9o5kE', 'YjTxiyAjSZ8', 'a5438jzwVnQ',
        ],
        has: /\bscript(?:s|ing)?\b/i,
        not: /description|subscription|teleprompter|photoshop/i,
      },
      {
        id: 'storytelling',
        name: 'Storytelling',
        main: ['7F0Qb4RCr6s', 'NeTJRCycYXQ', 'qSeXh7V3GXI', 'WMcWLFtGnAs'],
        more: [
          'oTTaZz8PJsI', 'e8nMhb9Z7ko', 'FXKNC5izQ94', 'zhhJIkpnvsE', 'bgLSgFDMF1k', 'S0QMxzEVuDI',
          'j56WPBaiPYQ', 'ulm7bcB2xvY', 'jgZXDeGjf84', 'AvtOY0YrF-g', '1Ko9mWdqW-M', 'epTFIBFby3A',
          't5Z-Q1bg1tU', 'qNXh2P1vwg8', '5ho3oaQwWcw', '7bfWd3Pak-E', 'D5RkABUQfkM', 'UPtkVL0CrLU',
          'xpS3jKLN3RI',
        ],
        has: /story ?telling|tell (?:a|any|better) stor/i,
        not: /kahani|cartoon|coraline/i,
      },
    ],
  },
  PROGRAMMING,
  AIML,
  BUSINESS,
];

const HINGLISH = [
  'QT0587jRsHg',
  'HsFSKkPwb_s',
  'LFs2z7UUDJU', 'sOTX-Akn_CI', 'wB8pSZ3cjIM', 'YjLF6jTyAVk', '-Lt-ntUDj-g',
  'lN5tLx2_7HQ', 'QzA12C5NsjU', 'GWnSsjT4V68', 'vUYnRGotTbo', 'D5KhiCDM9XQ', 'bAWujyAl1Kk',
  'I3Q0pHTslF4', 'WX55bIKlo4o', '919M0Jpt3Fo', 'lM7bWBBJNm0', 'u4vX5RgUX0E', 'n-eV1A6NLBk',
  'wuGxvkR7sHI', 'IEhOIdeet_o', 'x3BKYI6NSng', 'axuksj7FlS8', 'HhB8QNdOiZI', 'H8QPhAabcBM',
  'Y6rb12zuW10', 'jqs2YouNAIQ', 'N94CF7kPsA4', 'GwRtbdCF7Sk', 'FAdCOcqfiOQ',
  'MBGWks25fnw', 'idb8wFuqQJQ', 'ZIa0s13_J8s', 'FjpnOstqBvs', '_8inS5VCfEM', 'fPfPOQYl924',
  'TQ7kuoNcni0', 'Ni8mvDajVOA', 'q2bOMglypxg', '9VKsxvBoEEc', 'M3fc6wzx9eI', '30MO4LEf8cE',
  'FXGj-WVtxwM', 'DUTb65KYjtI', 'eehsTl9o5kE', 'YjTxiyAjSZ8', '7F0Qb4RCr6s', 'qSeXh7V3GXI',
  'qNXh2P1vwg8', '5ho3oaQwWcw', '7bfWd3Pak-E', 'D5RkABUQfkM',
];

const ENGLISH = [
  'g-rPSF1ccEI',
  'IIY7J7N4tQo',
  'mn0agTT8lG8', 'mUw27wG7uFA', 'hhHkaZRwBBU', 'q90cWKfItQU', '4uvq8Cz3A7Y', 'OWPRU_Pc4Ng', '0MvcuIrects',
  'p09yRj47kNM', 'Qx0fCqpkBus', 'htZRCE2GgIs', 'OAUF574I7Gk', 'ntDI2fCgcb0', 'k5jYwyhDMxA',
  'qU3fmidNbJE', 'DV0Ln7HRyJQ', '4LINhsEZEDI', 'BacJ6sEhqMo', 'kYkZI3oj2W4', '_ZqSFVi6UDY',
  'h4tHDFCPmQE', 'PjrXaC5UsIw', 'hTAWHgQI4xg', 'EkdIZXDnRK8', 'goU9VIXA8II', 'qYNs80FKIVc',
  'X4FVEEegCbk', 'BHGTA6ZEls4', 'ZVPlLaehjLk', 'bNRhppHct54', '4Vg2aVtrX8k', 'BwXremQ-i6I',
  'XN3xNJvWXsc', '-W2JdSl1v48', 'vRZNJWw78BQ', 'h6oxKf7m3OM', 'BeH1I5n-798', 'VmWWQEyZmrk',
  '48Fn-PQILIY', '13OCb1gMDUs', 'bKYS7Np75BE', 'kfsSIapzdN0',
  'J0ydlAqg6_8', 'FdBPNITGTsg', '6dndWtuDfLQ', 'an07U4DWXDo', 'npHWo0Dgb28', 'JOm_EqBoW0M',
  '822eeaOBVII', '-WgzNFEu61o', 'sbMgYMY9Ryw', 'Y5S4PyBR364', '9MktQ2eCR-4', 'NdSGZ-RNdTw',
  'KADoPXknQCI', 'a5438jzwVnQ', 'NeTJRCycYXQ', 'WMcWLFtGnAs', 'oTTaZz8PJsI', 'e8nMhb9Z7ko',
  'FXKNC5izQ94', 'zhhJIkpnvsE', 'bgLSgFDMF1k', 'S0QMxzEVuDI', 'j56WPBaiPYQ', 'ulm7bcB2xvY',
  'jgZXDeGjf84', 'AvtOY0YrF-g', '1Ko9mWdqW-M', 'epTFIBFby3A', 't5Z-Q1bg1tU', 'UPtkVL0CrLU',
  'xpS3jKLN3RI',
];

/** The language of every chosen lesson, marked by a person. */
export const VIDEO_LANG: Record<string, Lang> = Object.fromEntries([
  ...[HINGLISH, PROGRAMMING_LANG.hinglish, AIML_LANG.hinglish, BUSINESS_LANG.hinglish].flat().map((id) => [id, 'hinglish'] as const),
  ...[ENGLISH, PROGRAMMING_LANG.english, AIML_LANG.english, BUSINESS_LANG.english].flat().map((id) => [id, 'english'] as const),
]);

/** The other subjects were made by the person. */
export const isReady = (id: SubjectId): id is ReadyId => !id.startsWith('my-');

let own = new Map<SubjectId, Subject>();
/** Called when own subjects are read or changed, so everything below knows them. */
export const setOwnSubjects = (list: Subject[]): void => { own = new Map(list.map((s) => [s.id, s])); };

const find = (id: SubjectId): Subject | undefined => own.get(id) ?? SUBJECTS.find((s) => s.id === id);
export const isKnown = (id: SubjectId): boolean => find(id) !== undefined;
export function subject(id: SubjectId): Subject {
  const found = find(id);
  if (!found) throw new Error(`Unknown subject ${id}`);
  return found;
}

/** Every lesson of a step that was chosen by a person. */
export const lessonsOfStep = (x: Step): string[] => [...new Set([...x.main, ...Object.values(x.only ?? {}).flat(), ...x.more])];

/** Every lesson chosen by a person for these subjects, main lessons first. */
export function pickedIds(subjects: SubjectId[] = SUBJECTS.map((s) => s.id)): string[] {
  const steps = SUBJECTS.filter((s) => subjects.includes(s.id)).flatMap((s) => s.steps);
  return [...new Set([...steps.flatMap((x) => x.main), ...steps.flatMap(lessonsOfStep)])];
}

/** Where each chosen lesson belongs. */
export const LESSONS = new Map(SUBJECTS.flatMap((s) => s.steps.flatMap((x, step) => lessonsOfStep(x).map((id) => [id, { subject: s.id, step, lang: VIDEO_LANG[id]! }] as const))));
