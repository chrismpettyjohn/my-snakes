import {monthSpan} from '../../lib/format';
import {createLogs, LogRows} from './logs';
import {createMemo, createSignal, Show} from 'solid-js';
import {addDays, addMonths, midnight, monthOf, weekOf} from '../../lib/date';
import {Cell, createStoredSignal, Icon, ListSection, MonthCalendar, PillButton, WeekStrip} from '@ex-operato/design-kit';

const isSpan = (v: string): v is 'week' | 'month' => v === 'week' || v === 'month';

export function CollectionActivity(p: {homeId: string; names: Map<string, string>; onChange: () => void}) {
  const [span, setSpan] = createStoredSignal('collection-activity', 'week', isSpan);
  const monthly = () => span() === 'month';
  const [selected, setSelected] = createSignal(midnight(new Date()));
  const from = createMemo(() => (monthly() ? monthOf(selected()) : weekOf(selected())));
  const to = () => (monthly() ? addMonths(from(), 1) : addDays(from(), 7));
  const logs = createLogs({path: () => `/homes/${p.homeId}`, from, to});
  const onThisWeek = () => from().getTime() === weekOf(new Date()).getTime();
  const changed = () => {
    void logs.refetch();
    p.onChange();
  };

  return (
    <div class="activity">
      <ListSection
        title={
          <>
            <span aria-live="polite">{monthly() ? 'Activity' : monthSpan(from(), addDays(from(), 6))}</span>
            <span class="activity-tools">
              <Show when={!monthly()}>
                <PillButton hidden={onThisWeek()} onClick={() => setSelected(midnight(new Date()))}>
                  Today
                </PillButton>
              </Show>
              <button
                type="button"
                class="cal-expand"
                classList={{open: monthly()}}
                aria-expanded={monthly()}
                aria-label={monthly() ? 'Show week' : 'Show month'}
                title={monthly() ? 'Show week' : 'Show month'}
                onClick={() => setSpan(monthly() ? 'week' : 'month')}
              >
                {Icon.chevron()}
              </button>
            </span>
          </>
        }
      >
        <Show when={monthly()} fallback={<WeekStrip selected={selected()} onSelect={setSelected} dots={logs.dots} describe={logs.describe} />}>
          <MonthCalendar selected={selected()} onSelect={setSelected} dots={logs.dots} describe={logs.describe} />
        </Show>
        <Show when={logs.on(selected()).length} fallback={<Cell title={<span class="muted">{logs.loading() ? ' ' : 'No activity'}</span>} />}>
          <LogRows logs={logs.on(selected())} name={l => p.names.get(l.snakeId)} onDeleted={changed} />
        </Show>
      </ListSection>
    </div>
  );
}
