import {Icon} from './icons';
import {createMemo, For} from 'solid-js';
import {addDays, addMonths, daysInMonth, midnight, monthOf, weekOf} from './date';
import {arrowKeys, createSlide, createSwipe, DayCell, weekday, type DayPicker} from './calendar';

const monthTitle = (d: Date) =>
  d.toLocaleDateString(undefined, {month: 'long', ...(d.getFullYear() === new Date().getFullYear() ? {} : {year: 'numeric'})});

export function MonthCalendar(p: DayPicker) {
  const month = createMemo(() => monthOf(p.selected).getTime());
  const lead = () => new Date(month()).getDay();
  const days = createMemo(() => Array.from({length: daysInMonth(new Date(month()))}, (_, i) => addDays(new Date(month()), i)));
  const header = Array.from({length: 7}, (_, i) => weekday(addDays(weekOf(new Date()), i)));
  const dir = createSlide(month);

  const thisMonth = () => month() === monthOf(new Date()).getTime();
  const today = () => p.onSelect(midnight(new Date()));
  const shift = (n: number) => {
    if (n > 0 && thisMonth()) return;
    const next = addMonths(new Date(month()), n);
    if (next.getTime() === monthOf(new Date()).getTime()) today();
    else p.onSelect(next);
  };
  const swipe = createSwipe(shift);

  return (
    <div class="month" onPointerDown={swipe.down} onPointerUp={swipe.up} onPointerCancel={swipe.cancel} on:click={swipe.swallowClick}>
      <div class="month-head">
        <span class="month-title" aria-live="polite">
          {monthTitle(new Date(month()))}
        </span>
        <button type="button" class="today-pill" disabled={thisMonth()} aria-hidden={thisMonth()} onClick={today}>
          Today
        </button>
        <button type="button" class="cal-nav" aria-label="Previous month" onClick={() => shift(-1)}>
          {Icon.chevron()}
        </button>
        <button type="button" class="cal-nav next" aria-label="Next month" disabled={thisMonth()} onClick={() => shift(1)}>
          {Icon.chevron()}
        </button>
      </div>
      <div class="month-grid" aria-hidden="true">
        <For each={header}>{d => <span class="cal-dow">{d}</span>}</For>
      </div>
      <div class="month-grid" role="radiogroup" aria-label="Day" style={{'--dir': dir(), '--lead': lead()}} onKeyDown={arrowKeys(p)}>
        <For each={days()}>{d => <DayCell {...p} day={d} />}</For>
      </div>
    </div>
  );
}
