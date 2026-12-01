import {Icon} from './icons';
import {createMemo, For} from 'solid-js';
import {addDays, isFuture, midnight, weekOf} from './date';
import {arrowKeys, createSlide, createSwipe, DayCell, type DayPicker} from './calendar';

export function WeekStrip(p: DayPicker) {
  const week = createMemo(() => weekOf(p.selected).getTime());
  const days = createMemo(() => Array.from({length: 7}, (_, i) => addDays(new Date(week()), i)));
  const dir = createSlide(week);

  const atLatest = () => isFuture(addDays(new Date(week()), 7));
  const shift = (n: number) => {
    if (n > 0 && atLatest()) return;
    const next = addDays(p.selected, 7 * n);
    p.onSelect(isFuture(next) ? midnight(new Date()) : next);
  };
  const swipe = createSwipe(shift);

  return (
    <div class="week" onPointerDown={swipe.down} onPointerUp={swipe.up} onPointerCancel={swipe.cancel} on:click={swipe.swallowClick}>
      <button type="button" class="cal-nav" aria-label="Previous week" onClick={() => shift(-1)}>
        {Icon.chevron()}
      </button>
      <div class="week-days" role="radiogroup" aria-label="Day" style={{'--dir': dir()}} onKeyDown={arrowKeys(p)}>
        <For each={days()}>{d => <DayCell {...p} day={d} dow />}</For>
      </div>
      <button type="button" class="cal-nav next" aria-label="Next week" disabled={atLatest()} onClick={() => shift(1)}>
        {Icon.chevron()}
      </button>
    </div>
  );
}
