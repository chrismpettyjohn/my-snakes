import {useState} from 'react';
import {LogRows, useLogs} from './logs';
import {monthSpan} from '../../lib/format';
import {LoadCell} from '../../lib/LoadError';
import {addDays, addMonths, midnight, monthOf, weekOf} from '../../lib/date';
import {Cell, cx, Icon, ListSection, MonthCalendar, PillButton, useStoredState, WeekStrip} from '@ex-operato/design-kit';

const isSpan = (v: string): v is 'week' | 'month' => v === 'week' || v === 'month';

export function CollectionActivity(p: {homeId: string; names: Map<string, string>; onChange: () => void}) {
  const [span, setSpan] = useStoredState('collection-activity', 'week', isSpan);
  const monthly = span === 'month';
  const [selected, setSelected] = useState(() => midnight(new Date()));
  const from = monthly ? monthOf(selected) : weekOf(selected);
  const to = monthly ? addMonths(from, 1) : addDays(from, 7);
  const logs = useLogs({path: `/homes/${p.homeId}`, from, to});
  const onThisWeek = from.getTime() === weekOf(new Date()).getTime();
  const changed = () => {
    void logs.refetch();
    p.onChange();
  };
  const today = logs.on(selected);

  return (
    <div className="activity">
      <ListSection
        title={
          <>
            <span aria-live="polite">{monthly ? 'Activity' : monthSpan(from, addDays(from, 6))}</span>
            <span className="activity-tools">
              {!monthly && (
                <PillButton hidden={onThisWeek} onClick={() => setSelected(midnight(new Date()))}>
                  Today
                </PillButton>
              )}
              <button
                type="button"
                className={cx('cal-expand', monthly && 'open')}
                aria-expanded={monthly}
                aria-label={monthly ? 'Show week' : 'Show month'}
                title={monthly ? 'Show week' : 'Show month'}
                onClick={() => setSpan(monthly ? 'week' : 'month')}
              >
                {Icon.chevron()}
              </button>
            </span>
          </>
        }
      >
        {monthly ? (
          <MonthCalendar selected={selected} onSelect={setSelected} dots={logs.dots} describe={logs.describe} />
        ) : (
          <WeekStrip selected={selected} onSelect={setSelected} dots={logs.dots} describe={logs.describe} />
        )}
        {logs.failed ? (
          <LoadCell what="activity" error onRetry={logs.refetch} />
        ) : today.length ? (
          <LogRows logs={today} name={l => p.names.get(l.snakeId)} onDeleted={changed} />
        ) : (
          <Cell title={<span className="muted">{logs.loading ? ' ' : 'No activity'}</span>} />
        )}
      </ListSection>
    </div>
  );
}
