import {useLogs} from './logs';
import {sdk} from '../../lib/client';
import {monthSpan} from '../../lib/format';
import {useCallback, useState} from 'react';
import type {SnakeLog} from '@snake/shared';
import {parseGrams, WeightCell} from './WeightCell';
import {toastDone, useAction} from '../../lib/toast';
import {addDays, midnight, onDay, weekOf} from '../../lib/date';
import {Button, ListSection, LoadCell, WeekStrip} from '@ex-operato/design-kit';

export function WeightLog(p: {snakeId: string; snakeName: string; onSaved: () => void}) {
  const [selected, setSelected] = useState(() => midnight(new Date()));
  const [draft, setDraft] = useState<string | null>(null);
  const week = weekOf(selected);
  const keep = useCallback((l: SnakeLog) => l.type === 'weight', []);
  const logs = useLogs({of: 'snakes', id: p.snakeId, from: week, to: addDays(week, 7), keep});
  const {busy, run} = useAction();

  const logged = logs.on(selected)[0];
  const value = draft ?? logged?.value?.toString() ?? '';
  const grams = parseGrams(value);
  const unchanged = grams == null || grams === logged?.value;

  const save = () => {
    if (busy || logs.loading || unchanged) return;
    void run(async () => {
      await sdk.snakes.addLog(p.snakeId, {
        type: 'weight',
        at: logged?.at ?? onDay(selected).toISOString(),
        value: grams,
        notes: logged?.notes ?? undefined,
      });
      if (logged) await sdk.snakes.removeLog(p.snakeId, logged.id);
      toastDone(`Weight saved for ${p.snakeName}`);
      p.onSaved();
    });
  };

  return (
    <form
      className="activity"
      onSubmit={e => {
        e.preventDefault();
        save();
      }}
    >
      <ListSection title={<span aria-live="polite">{monthSpan(week, addDays(week, 6))}</span>}>
        <WeekStrip
          selected={selected}
          onSelect={d => {
            setSelected(d);
            setDraft(null);
          }}
          dots={logs.dots}
          describe={logs.describe}
        />
        {logs.failed ? <LoadCell what="weight" error onRetry={logs.refetch} /> : <WeightCell value={value} onInput={setDraft} />}
      </ListSection>
      <Button type="submit" block disabled={busy || logs.loading || unchanged}>
        Save
      </Button>
    </form>
  );
}
