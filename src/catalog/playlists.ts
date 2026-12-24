import type { Lang, SubjectId } from '../types';

/** A teacher's playlist that can be followed from the first lesson to the last. Chosen by a person. */
export interface Course {
  id: string;
  /** Our own short name, not YouTube's title. */
  name: string;
  by: string;
  subject: SubjectId;
  /** The step it belongs to. */
  step: string;
  lang: Lang;
  /** The teacher adds new lessons at the top, so the list must be turned around. */
  newestFirst?: boolean;
  /** Lessons that do not fit the course. */
  skip?: string[];
  note?: string;
}

export const COURSES: Course[] = [
  { id: 'PLZoTAELRMXVM9033R6vUH8NabsbJNW3Eg', name: 'Start with Claude', by: 'Krish Naik', subject: 'ai', step: 'claude-code', lang: 'english', newestFirst: true },
  { id: 'PLKnIA16_RmvaYH3poI0oJvbDF4zEvpq8W', name: 'Claude Code from zero', by: 'CampusX', subject: 'ai', step: 'claude-code', lang: 'hinglish' },
  { id: 'PLu0W_9lII9agwh1XjRt242xIpHhPT2llg', name: 'Python for beginners', by: 'CodeWithHarry', subject: 'ai', step: 'code-agents', lang: 'hinglish', note: 'Do this first if you have never written code.' },
  { id: 'PLKnIA16_RmvaTbihpo4MtzVm4XOQa0ER0', name: 'AI apps with LangChain', by: 'CampusX', subject: 'ai', step: 'code-agents', lang: 'hinglish' },
  { id: 'PLKnIA16_RmvYsvB8qkUQuJmJNuiCUJFPL', name: 'AI agents with LangGraph', by: 'CampusX', subject: 'ai', step: 'code-agents', lang: 'hinglish' },
  { id: 'PLKnIA16_Rmva_oZ9F4ayUu9qcWgF7Fyc0', name: 'Connect AI to your tools with MCP', by: 'CampusX', subject: 'ai', step: 'code-agents', lang: 'hinglish' },

  { id: 'PLTukPelH6ee5_v3nky06GOXzELQ7Em-Ck', name: 'Premiere Pro in 12 classes', by: 'Raj Photo Editing', subject: 'content', step: 'premiere', lang: 'hinglish' },
  { id: 'PLgc0GNip2uYVLx-9dimbfCL7Lgkyqjqaf', name: 'Premiere Pro basics', by: 'Think Media', subject: 'content', step: 'premiere', lang: 'english' },
  { id: 'PLapvAxPg-2Du3S0DT3LLajKdJQki0fIcU', name: 'Editing for YouTube videos', by: 'DecodingYT', subject: 'content', step: 'better-edits', lang: 'hinglish', skip: ['M5uR26kiHuU'] },
  { id: 'PLEzQZpmbzckV0_a2QCO2qF9Yfe-LKSDha', name: 'Camera shots, angles and movement', by: 'StudioBinder', subject: 'content', step: 'better-edits', lang: 'english' },
  { id: 'PLEKnlKeihs_c_TwE4n8GgvOhxI6K3uuH6', name: 'How YouTubers hook you', by: 'Film Booth', subject: 'content', step: 'hooks', lang: 'english' },
  { id: 'PLgDlXPZBBb3JjX-kPTdX4wbiPlTmY7EPl', name: 'Story structure in famous films', by: 'Lessons from the Screenplay', subject: 'content', step: 'storytelling', lang: 'english' },
];
