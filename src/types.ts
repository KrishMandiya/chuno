export type SubjectId = 'ai' | 'content';
export type Lang = 'hinglish' | 'english';

export interface Step {
  id: string;
  name: string;
  note?: string;
  /** Lessons that open the next step, in learning order. */
  main: string[];
  /** Extra videos placed by a person, because their titles do not show the topic. */
  more: string[];
  /** Words that place other videos in this step. */
  has: RegExp;
  not?: RegExp;
  /** Only videos chosen by a person or from our channels. */
  handOnly?: boolean;
}

export interface Subject {
  id: SubjectId;
  name: string;
  steps: Step[];
  /** Older videos stay out unless a person chose them. 'YYYY-MM' */
  oldest?: string;
}

export interface Channel {
  id: string;
  name: string;
  subject: SubjectId;
  lang: Lang;
  /** The whole channel is about the subject, so titles need no matching word. */
  whole?: boolean;
}

/** A channel that the person trusts or hides. Its name is not kept, because it belongs to YouTube. */
export interface ChannelChoice {
  id: string;
  choice: 'trusted' | 'hidden';
  subject: SubjectId;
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
}

/** Where a video stopped. */
export interface Place {
  id: string;
  at: number;
  when: number;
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
  langs: Lang[];
  /** The Shorts tab. On unless it was turned off. */
  shorts?: boolean;
  /** Suggested courses that a person does not want to see. */
  hidden?: string[];
}
