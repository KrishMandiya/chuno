/** The ready-made subjects. Their steps, teachers and lessons were chosen by hand. */
export type ReadyId = 'ai' | 'content' | 'programming' | 'aiml' | 'business' | 'communication';
/** A subject that the person made. */
export type OwnId = `my-${number}`;
export type SubjectId = ReadyId | OwnId;
export type Lang = 'hinglish' | 'english';

export interface Step {
  id: string;
  name: string;
  note?: string;
  /** Lessons that open the next step, in learning order. */
  main: string[];
  /** Another series, for a person who chose only this language. */
  only?: Partial<Record<Lang, string[]>>;
  /** Extra videos placed by a person, because their titles do not show the topic. */
  more: string[];
  /** Places other videos in this step, by their titles. */
  has: Match;
  not?: Match;
  /** Made by the person: its name says which titles fit. */
  own?: boolean;
  /** The person chose the main lessons, so they count in every language. */
  chosen?: boolean;
  /** Its place in the ready-made subject. When a title fits more steps, the first of these gets it, in whatever order a person learns. */
  rank?: number;
}
/** A pattern, or anything else that can say if a title fits. */
export interface Match { test(title: string): boolean; /** How exactly it fits. When more steps fit, the highest one gets the video. */ score?(title: string): number }

export interface Subject {
  id: SubjectId;
  name: string;
  steps: Step[];
  /** Older videos stay out unless a person chose them. 'YYYY-MM' */
  oldest?: string;
  /** Only videos that fit a step may appear, also in Explore and Shorts. */
  lessonsOnly?: boolean;
  /** Ready-made steps that the person took out. Their videos stay out as well. */
  off?: Step[];
  /** For a subject a person made: is a title of one of its teachers about it? */
  near?: Match;
}

export interface Channel {
  id: string;
  name: string;
  /** What this teacher teaches. The first one also gets the videos that fit nothing. */
  subjects: ReadyId[];
  lang: Lang;
  /** The whole channel is about its first subject, so titles need no matching word. */
  whole?: boolean;
  /** Only its courses are read, because its newest videos are mostly about something else. */
  lists?: boolean;
}

/** A channel that the person trusts or hides. Its name is not kept, because it belongs to YouTube. */
export interface ChannelChoice {
  id: string;
  choice: 'trusted' | 'hidden';
  /** What it was trusted for. */
  subjects: SubjectId[];
  lang: Lang;
  at: number;
}

/** One topic in a video, and the second where it starts. */
export interface Chapter {
  at: number;
  name: string;
}

export interface Video {
  id: string;
  title: string;
  tags: string[];
  channelId: string;
  channelTitle: string;
  seconds: number;
  published: string;
  subject: SubjectId;
  lang: Lang;
  /** Chosen by a person in the catalog. */
  picked: boolean;
  /** Its maker says that it is made for kids. YouTube wants another player for it. */
  kids?: boolean;
  /** From a teacher outside our channels: a search, a topic, a link or a course. It can be watched and saved, but never enters My steps. */
  found?: boolean;
  fetchedAt: number;
  /** Topics and times from the description. Missing: not read yet. Empty: the creator wrote none. */
  chapters?: Chapter[];
}

export interface PathState {
  subject: SubjectId;
  stepId: string;
  done: string[];
  easy: boolean;
  /** Finished videos of the current step, when it has no main lessons. */
  count?: number;
  /** Steps that were passed before the person changed the order. They are not opened again. */
  past?: string[];
  /** Main lessons that another video covers: the lesson, and that video. They are in `done` as well. */
  covered?: Record<string, string>;
}

/** Where a video stopped. */
export interface Place {
  id: string;
  at: number;
  when: number;
}

/** A video in History. */
export interface Watched {
  id: string;
  /** When it was last watched. 0 for videos that were finished before the app kept days. */
  when: number;
  /** When it was finished. Not shown yet; a look at a whole week needs it. */
  doneAt?: number;
}

/** What a person wrote at one moment of a video. */
export interface Note {
  id: `note-${number}`;
  video: string;
  /** The second in the video. */
  at: number;
  text: string;
  /** The last change. */
  when: number;
}

/** What a person learned from a lesson, in one line. The app asks for it again on later days. */
export interface Revise {
  /** The video. */
  id: string;
  line: string;
  /** How often it was remembered in a row. */
  times: number;
  /** The day of the next question. Missing: it is known. */
  due?: number;
  /** The last change. */
  when: number;
}

/** The practice task of a step: the person's own words, and when it was done. */
export interface Practice {
  /** The subject and the step: `ai|tools`. */
  id: string;
  text?: string;
  doneAt?: number;
  /** The last change. */
  when: number;
}

/** What a person wants to watch today. Only one is kept. */
export interface Plan {
  id: 'today';
  /** It is over the next day. */
  day: string;
  minutes: number;
  /** Lessons to revise, by the ID of the video. */
  revise: string[];
  /** Videos, where each starts, and how many seconds to watch. */
  items: { id: string; from: number; part: number }[];
}

/** Something a person wants to see in Explore, in their own words. */
export interface Topic {
  id: string;
  text: string;
  /** The exact words sent to YouTube. */
  words: string;
  subjects: SubjectId[];
  addedAt: number;
}

/** A course a person made. Only the IDs of its lessons are kept, in the person's order. */
export interface OwnCourse {
  id: string;
  name: string;
  ids: string[];
  madeAt: number;
}

/** A subject a person made. The names of its teachers are not kept, because they belong to YouTube. */
export interface OwnSubject {
  id: OwnId;
  name: string;
  teachers: { id: string; lang: Lang }[];
  /** The names of the steps, in order. Empty: from easy to hard. */
  steps: string[];
  /** Videos that were searched for a step, by the ID of the step. */
  more?: Record<string, string[]>;
  /** Main lessons the person chose, by the ID of the step. */
  mains?: Record<string, string[]>;
  madeAt: number;
}

/** One step of a ready-made subject after a person changed the steps. What is missing is still the original. */
export interface StepEdit {
  /** `new-…` for a step the person added. */
  id: string;
  name?: string;
  main?: string[];
  /** Videos that were searched for a step the person added. */
  more?: string[];
}
/** What a person changed in a ready-made subject. The original stays in the catalog, so it can always come back. */
export interface SubjectEdit {
  id: ReadyId;
  name?: string;
  /** All steps, in the person's order. */
  steps?: StepEdit[];
  /** Teachers whose videos the person does not want in this subject. */
  without?: string[];
}

export type Why = 'main' | 'step' | 'next' | 'topic' | 'channel';

export interface FeedItem {
  video: Video;
  why: Why;
  /** The step, or in Explore the topic. */
  stepName: string;
}

export interface Settings {
  key: string;
  privacyAt: number;
  subjects: SubjectId[];
  /** Up to 2 subjects that get more places in All. Missing: AI and Content. */
  focus?: SubjectId[];
  langs: Lang[];
  /** The Shorts tab. On unless it was turned off. */
  shorts?: boolean;
  /** Asks to pick a video after 20 minutes of scrolling. On unless it was turned off. */
  remind?: boolean;
  /** Asks what was learned after a main lesson, and again on later days. On unless it was turned off. */
  revise?: boolean;
  /** Suggested courses that a person does not want to see. */
  hidden?: string[];
}
