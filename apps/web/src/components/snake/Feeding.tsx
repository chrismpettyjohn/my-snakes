import type {SnakeStatus} from '@snake/shared';
import {ageInMonths, openOffer} from '@snake/shared';
import {Accordion, Cell, ListSection} from '@ex-operato/design-kit';
import {ageText, ago, day, dueText, everyText, planFor} from '../../lib/format';

export function Feeding(p: {s: SnakeStatus; onWeigh: () => void; onEdit: () => void}) {
  const {hatchDate, weight} = p.s;
  const plan = planFor(p.s);
  const schedule = plan?.schedule;
  const food = plan?.food;
  const due = schedule?.dueInDays;
  const offered = openOffer(p.s.lastLog);
  const late = due != null && due < 0;
  const weighed = weight ? `Weighed ${day(weight.at)}` : undefined;
  return (
    <ListSection>
      <Accordion
        label="Feeding"
        value={offered ? `Offered ${ago(offered)}` : due != null && <span className={late ? 'dk-tone-warn' : undefined}>{dueText(due)}</span>}
      >
        {!plan && !p.s.species && <Cell title="Species" detail="Add a species to see a feeding guide" onClick={p.onEdit} chevron />}
        {!plan && p.s.species && <Cell title={<span className="muted">No feeding guide for this species</span>} />}
        {plan && !schedule && <Cell title="Schedule" detail="Add a birthday to see how often to feed" onClick={p.onEdit} chevron />}
        {schedule && hatchDate && (
          <>
            <Cell title="Schedule" detail={`${schedule.stage} · ${ageText(ageInMonths(hatchDate))}`} value={everyText(schedule.everyDays)} />
            <Cell title={late ? 'Was due' : 'Next feeding'} value={schedule.dueAt ? day(schedule.dueAt.toISOString()) : 'Log a feeding first'} />
          </>
        )}
        {food && <Cell title="Food size" detail={`${food.preyGrams.join('–')} g`} value={food.prey} />}
        <Cell
          title="Weight"
          detail={weighed ?? (plan ? 'Log a weigh-in to see what size to feed' : undefined)}
          value={weight ? `${weight.grams} g` : undefined}
          onClick={p.onWeigh}
          chevron
        />
      </Accordion>
    </ListSection>
  );
}
