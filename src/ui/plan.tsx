import { TIMES } from '../plan/build';
import { planNow, planState, type AppData } from './data';
import { clock, minutes } from './format';
import { Icon, Row, Source } from './parts';

/** "I have 30 minutes": a few videos, and then an end. */
export function PlanScreen({ app, now, covered, onBack, onOpen, onRevise, onMake }: { app: AppData; now: () => number; covered: boolean; onBack: () => void; onOpen: (id: string) => void; onRevise: () => void; onMake: (minutes: number) => void }) {
  const { data } = app, plan = planNow(data, now()), state = plan && planState(data, plan, now());
  return (
    <section class="screen" aria-label="Today's plan" aria-hidden={covered || undefined} inert={covered}>
      <div class="inner">
        <div class="bar"><button class="back" onClick={onBack}><Icon name="back" />Back to feed</button></div>
        {!plan || !state ? (
          <div class="body">
            <h1>Today's plan</h1>
            <p class="quiet">How much time do you have? You get what is most useful now, and then an end.</p>
            <div class="times">{TIMES.map((t) => <button key={t} class="button" onClick={() => onMake(t)}>{`${t} min`}</button>)}</div>
          </div>
        ) : (
          <div class="body plan">
            {state.next ? <><h1>Today's plan</h1><p class="quiet">{`About ${minutes(state.seconds)}, for the ${plan.minutes} minutes you have.`}</p></>
              : <div class="state"><Icon name="tick" /><div><h2>You did your plan</h2><p class="quiet">That is enough for today. Take a break, or practise what you saw.</p></div></div>}
            {plan.revise.length > 0 && (
              <button class="to-revise planned" onClick={onRevise}><Icon name="bulb" /><span>{state.revised && <span class="tag">Done</span>}<b>{`Revise ${plan.revise.length} ${plan.revise.length === 1 ? 'lesson' : 'lessons'}`}</b></span><Icon name="on" /></button>
            )}
            {state.items.length > 0 && <Source />}
            <div class="feed">
              {state.items.map(({ item, video, done, whole }) => <Row key={item.id} video={video} place={data.places.get(item.id)} tag={done ? 'Done' : undefined} detail={whole ? `${video.channelTitle}, ${minutes(item.part)}` : `${minutes(item.part)}, until ${clock(item.from + item.part)}`} onOpen={onOpen} />)}
            </div>
            {state.next ? <button class="button main wide" onClick={() => (state.next === 'revise' ? onRevise() : onOpen(state.next!))}>{state.done ? 'Go on' : 'Start'}</button>
              : <button class="button main wide" onClick={onBack}>Back to feed</button>}
            <button class="link" onClick={app.forgetPlan}>{state.next ? 'Choose another time' : 'Plan more time'}</button>
          </div>
        )}
      </div>
    </section>
  );
}
