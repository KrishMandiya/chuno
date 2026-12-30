import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { allDone, currentStep, mainsFor, remaining, stepIndex } from '../feed/path';
import { mayEnter, placeVideo } from '../feed/place';
import { NOT_LOADED, type MountPlayer } from '../player/player';
import type { ComponentChildren } from 'preact';
import type { Note, Video } from '../types';
import { canCover, coveredBy, coversOf, isDone, pathOf, type AppData } from './data';
import { About } from './about';
import { ChannelRow } from './channels';
import { Topics } from './topics';
import { LINE, NoteForm, VideoNotes, type Written } from './notes';
import { clock, minutes, uploaded } from './format';
import { Icon, Row } from './parts';
import { ToCourse } from './to-course';

const SAVE_EVERY = 5000;
/** Deleted, private, or not allowed outside YouTube. */
export const CANNOT_PLAY = [100, 101, 150];

interface WatchProps {
  app: AppData;
  video: Video;
  mountPlayer: MountPlayer;
  loadChapters: (id: string) => Promise<void>;
  loadAbout: (id: string) => Promise<string>;
  backText: string;
  /** Set when the video was opened from a course. */
  /** Set when a note was tapped: start there, and not where the video stopped. */
  from?: number;
  course?: { name: string; lessons: Video[] };
  /** Offers to add a topic, after a search. */
  offer?: ComponentChildren;
  onBack: () => void;
  onOpen: (id: string) => void;
  onDone: () => void;
  /** `leave`: the screen must close first, because a question follows. */
  onNotDone: () => void;
  onCover: () => void;
  onTooHard: () => void;
  onNotUseful: () => void;
  onNoteDeleted: () => void;
  /** The videos of a newly trusted channel are not here yet. */
  onTrusted: () => void;
}

export function Watch({ app, video, mountPlayer, loadChapters, loadAbout, backText, from, course, offer, onBack, onOpen, onDone, onNotDone, onCover, onTooHard, onNotUseful, onNoteDeleted, onTrusted }: WatchProps) {
  const { data } = app;
  const [start] = useState(() => from ?? data.places.get(video.id)?.at ?? 0);
  const [writing, setWriting] = useState<Pick<Written, 'key' | 'at' | 'text'> | null>(null);
  const isWriting = useRef(false), hasEnded = useRef(false), scrolled = useRef(0);
  isWriting.current = writing !== null;
  const [large, setLarge] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [trouble, setTrouble] = useState<string | null>(null);
  const [at, setAt] = useState(start);
  const screen = useRef<HTMLElement>(null);
  const timeNow = useRef(() => start);
  const jumpTo = useRef<(seconds: number) => void>(() => {});
  const holder = useRef<HTMLDivElement>(null);
  const leaving = useRef(false); // true when the video is finished or removed, so its place is not saved again
  const callbacks = useRef({ onDone, app });
  callbacks.current = { onDone, app };

  // A layout effect cleans up at once when the screen closes, so the place is saved before anything else happens.
  useLayoutEffect(() => {
    let started = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    let clock: ReturnType<typeof setInterval> | undefined;
    // After a jump the player still gives the old time for a moment. Until it arrives, the goal counts.
    let goal: number | null = null;
    let giveUp: ReturnType<typeof setTimeout> | undefined;
    const time = () => {
      const t = player.time();
      if (goal !== null && Math.abs(t - goal) < 5) goal = null;
      return goal ?? t;
    };
    const save = () => { if (started && !leaving.current) callbacks.current.app.remember(video.id, time()); };
    const player = mountPlayer(holder.current!, {
      id: video.id,
      start,
      kids: video.kids,
      onState(s) {
        clearInterval(timer);
        clearInterval(clock);
        if (s === 'playing') { started = true; hasEnded.current = false; timer = setInterval(save, SAVE_EVERY); clock = setInterval(() => setAt(time()), 1000); time(); }
        if (s === 'paused') { started = true; save(); }
        if (s === 'ended' && isWriting.current) { hasEnded.current = true; clearInterval(timer); return; } // the note comes first
        if (s === 'ended') { leaving.current = true; callbacks.current.onDone(); }
      },
      onError(code) {
        if (CANNOT_PLAY.includes(code)) { leaving.current = true; callbacks.current.app.cannotPlay(video.id); setTrouble('This video cannot play here.'); }
        else setTrouble(code === NOT_LOADED ? 'The player could not load. Check your internet.' : 'The player had a problem. Go back and open the video again.');
      },
    });
    timeNow.current = () => (started ? time() : start);
    // A jump is a clear choice, so it is saved at once, before the player has reached it.
    jumpTo.current = (seconds) => { started = true; goal = seconds; clearTimeout(giveUp); giveUp = setTimeout(() => { goal = null; }, 5000); player.jump(seconds); setAt(seconds); callbacks.current.app.remember(video.id, seconds); };
    const onHide = () => { if (document.visibilityState === 'hidden') save(); };
    document.addEventListener('visibilitychange', onHide);
    addEventListener('pagehide', save);
    return () => {
      save();
      clearInterval(timer);
      clearInterval(clock);
      clearTimeout(giveUp);
      document.removeEventListener('visibilitychange', onHide);
      removeEventListener('pagehide', save);
      player.destroy();
    };
  }, []);

  useEffect(() => {
    if (!large) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setLarge(false); };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [large]);

  const path = pathOf(data, video.subject), isSaved = data.saved.some((s) => s.id === video.id);
  const inCourse = data.courses.some((c) => c.ids.includes(video.id));
  const isFollowed = data.settings!.subjects.includes(video.subject), step = isFollowed ? currentStep(path) : undefined; // a lesson of a course can be about another subject
  const isMain = step && mainsFor(step, data.settings!.langs, data.gone).includes(video.id);
  // "Too hard" makes the current step easier, so it only makes sense for its videos.
  const inStep = step && mayEnter(video, step) && placeVideo(video) === stepIndex(path);
  const done = isDone(data, video.id), mayCover = done && canCover(data, video).length > 0;
  const lesson = course ? course.lessons.findIndex((v) => v.id === video.id) : -1;
  const nextLesson = course?.lessons.slice(lesson + 1).find((v) => !allDone(data.paths).has(v.id));
  const next = course ? nextLesson : isFollowed && remaining(path, data.removed, data.settings!.langs, data.gone).map((id) => data.videos.get(id)).find((v) => v && v.id !== video.id);
  const leave = (then: () => void) => () => { leaving.current = true; then(); };
  const write = (w: Pick<Written, 'key' | 'at' | 'text'>) => { scrolled.current = screen.current?.scrollTop ?? 0; setWriting(w); };
  const wrote = () => { setWriting(null); if (hasEnded.current) leave(onDone)(); };
  useLayoutEffect(() => { screen.current?.scrollTo?.(0, writing ? 0 : scrolled.current); }, [writing === null]);
  const saveNote = (text: string) => {
    if (writing!.key === LINE) app.changeLine(video.id, text);
    else app.writeNote({ ...(writing!.key ? { id: writing!.key as Note['id'] } : {}), video: video.id, at: writing!.at!, text });
  };
  const deleteNote = () => { if (writing!.key === LINE) app.deleteLine(video.id); else app.deleteNote(writing!.key as Note['id']); onNoteDeleted(); };
  const jump = (s: number) => { jumpTo.current(s); screen.current?.scrollTo?.(0, 0); };

  return (
    <section ref={screen} class={`screen watch${large ? ' max' : ''}`} aria-label="Watch">
      <div class="inner">
        <div class="bar">
          <button class="back" onClick={onBack}><Icon name="back" />{backText}</button>
          {!writing && <button class="back" aria-pressed={large} onClick={() => setLarge(!large)}>{large ? 'Normal view' : 'Large view'}</button>}
        </div>
        <div class="player" ref={holder} />
        {writing && <NoteForm label={writing.key === LINE ? 'What you learned' : `Note at ${clock(writing.at!)}`} text={writing.text} onSave={saveNote} onDelete={writing.key ? deleteNote : undefined} onClose={wrote} />}
        {!large && (
          <div class="body" hidden={writing !== null}>
            {trouble && <p class="trouble" role="alert"><span>{trouble}</span> <a href={`https://www.youtube.com/watch?v=${video.id}`} target="_blank" rel="noopener">Open it on YouTube</a></p>}
            {course && lesson >= 0 ? <span class="tag">{`Lesson ${lesson + 1} of ${course.lessons.length} in ${course.name}`}</span> : isMain && <span class="tag">Main lesson</span>}
            <h1>{video.title}</h1>
            <ChannelRow app={app} video={video} detail={`${minutes(video.seconds)}. Uploaded ${uploaded(video.published)}${start ? `. Continues from ${clock(start)}` : ''}`} onTrusted={onTrusted} />
            <div class="acts">
              {done ? (
                <div class="is-done"><span><Icon name="tick" /><span>{coveredBy(data, video.id) ? 'Covered by another video' : coversOf(data, video.id) ? 'Counts as a main lesson' : 'Finished'}</span></span><button onClick={onNotDone}>Mark as not done</button></div>
              ) : <button class="button main" onClick={leave(onDone)}><Icon name="tick" />Done</button>}
              <div class="more" role="group" aria-label="More for this video">
                <button aria-pressed={isSaved} onClick={() => app.toggleSaved(video.id)}><Icon name="save" />{isSaved ? 'Saved' : 'Save'}</button>
                <button onClick={() => write({ key: '', at: Math.floor(timeNow.current()), text: '' })}><Icon name="note" />Note</button>
                <button class={inCourse ? 'on' : ''} aria-expanded={choosing} onClick={() => setChoosing(!choosing)}><Icon name={inCourse ? 'inCourse' : 'course'} />{inCourse ? 'In a course' : 'Add to course'}</button>
                {mayCover && <button onClick={onCover}><Icon name="swap" />Use as lesson</button>}
                {inStep && !done && <button onClick={leave(onTooHard)}><Icon name="hard" />Too hard</button>}
                <button onClick={leave(onNotUseful)}><Icon name="no" />Not useful</button>
              </div>
            </div>
            {choosing && <ToCourse app={app} video={video} />}
            {offer}
            <VideoNotes app={app} video={video} onJump={jump} onEdit={write} />
            <Topics video={video} at={at} load={loadChapters} onJump={jump} />
            <About id={video.id} load={loadAbout} />
            {next && (
              <>
                <h2>{course ? 'Next lesson' : 'Next main lesson'}</h2>
                <Row dated video={next} place={data.places.get(next.id)} detail={`${next.channelTitle}, ${minutes(next.seconds)}`} onOpen={onOpen} />
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
