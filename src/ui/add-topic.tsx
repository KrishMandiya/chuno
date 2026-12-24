import { useState } from 'preact/hooks';
import { subject } from '../catalog/subjects';
import { TOPIC } from '../catalog/words';
import { makeTopic, MAX_TOPICS, topicId } from '../explore/topics';
import type { SubjectId, Topic } from '../types';
import type { AppData } from './data';

/** What a person searched for. It can become a topic. */
export interface Offer { text: string; words: string; into: SubjectId }

/** Offers to add the words of a search to Explore. Nothing is added without a tap. */
export function AddTopic({ app, offer, now, onAdd }: { app: AppData; offer: Offer; now: () => number; onAdd: (t: Topic) => void }) {
  const followed = app.data.settings!.subjects;
  const guess = followed.filter((id) => TOPIC[id].test(offer.text));
  const [subjects, setSubjects] = useState<SubjectId[]>(guess.length ? guess : [offer.into]);
  const toggle = (id: SubjectId) => {
    const next = followed.filter((x) => (x === id ? !subjects.includes(x) : subjects.includes(x)));
    if (next.length) setSubjects(next);
  };
  if (app.data.topics.some((t) => t.id === topicId(offer.words))) return <p class="quiet added">{`“${offer.text}” is in Explore.`}</p>;
  if (app.data.topics.length >= MAX_TOPICS) return <p class="quiet added">{`You have ${MAX_TOPICS} topics. Remove one in Explore to add another.`}</p>;
  return (
    <div class="panel large ask" role="group" aria-labelledby="want-more">
      <h3 id="want-more">Want more like this?</h3>
      <p class="quiet">{`Explore can bring you videos about “${offer.text}” every day. It uses 1 search a day.`}</p>
      {followed.length > 1 && (
        <div class="ideas">
          <span>Belongs to</span>
          {followed.map((id) => <button key={id} class="chip" aria-pressed={subjects.includes(id)} onClick={() => toggle(id)}>{subject(id).name}</button>)}
        </div>
      )}
      <button class="button main wide" onClick={() => onAdd(makeTopic(offer.text, offer.words, subjects, now()))}>Add to Explore</button>
    </div>
  );
}
