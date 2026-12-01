import {Icon} from './icons';
import {longDay} from './format';
import {addDays, isFuture, midnight, sameDay, weekOf} from './date';
import {createEffect, createMemo, createSignal, For, on} from 'solid-js';

const SWIPE_PX = 50;
const MAX_DOTS = 3;

export function WeekStrip(p: {selected: Date; onSelect: (d: Date) => void; dots?: (d: Date) => string[]; describe?: (d: Date) => string}) {
  const week = createMemo(() => weekOf(p.selected).getTime());
  const days = createMemo(() => Array.from({length: 7}, (_, i) => addDays(new Date(week()), i)));
  const [dir, setDir] = createSignal(0);
  createEffect(on(week, (w, prev) => prev != null && setDir(Math.sign(w - prev))));

  const atLatest = () => isFuture(addDays(new Date(week()), 7));
  const shift = (n: number) => {
    if (n > 0 && atLatest()) return;
    const next = addDays(p.selected, 7 * n);
    p.onSelect(isFuture(next) ? midnight(new Date()) : next);
  };

  let swipeX: number | null = null;
  let swiped = false;
  const down = (e: PointerEvent) => {
    swipeX = e.clientX;
    swiped = false;
  };
  const up = (e: PointerEvent) => {
    if (swipeX == null) return;
    const dx = e.clientX - swipeX;
    swipeX = null;
    if (Math.abs(dx) < SWIPE_PX) return;
    swiped = true;
    shift(dx > 0 ? -1 : 1);
  };
  const swallowClickAfterSwipe = {
    capture: true,
    handleEvent(e: MouseEvent) {
      if (!swiped) return;
      swiped = false;
      e.stopPropagation();
    },
  };

  const arrowKeys = (e: KeyboardEvent) => {
    const n = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (!n) return;
    e.preventDefault();
    const next = addDays(p.selected, n);
    if (isFuture(next)) return;
    const group = e.currentTarget as HTMLElement;
    p.onSelect(next);
    queueMicrotask(() => group.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());
  };

  return (
    <div class="week" onPointerDown={down} onPointerUp={up} onPointerCancel={() => (swipeX = null)} on:click={swallowClickAfterSwipe}>
      <button type="button" class="week-nav" aria-label="Previous week" onClick={() => shift(-1)}>
        {Icon.chevron()}
      </button>
      <div class="week-days" role="radiogroup" aria-label="Day" style={{'--dir': dir()}} onKeyDown={arrowKeys}>
        <For each={days()}>
          {d => {
            const picked = () => sameDay(p.selected, d);
            const extra = () => p.describe?.(d);
            return (
              <button
                type="button"
                role="radio"
                class="week-day"
                classList={{on: picked(), today: sameDay(new Date(), d)}}
                aria-checked={picked()}
                aria-label={extra() ? `${longDay(d)}, ${extra()}` : longDay(d)}
                tabindex={picked() ? 0 : -1}
                disabled={isFuture(d)}
                onClick={() => p.onSelect(d)}
              >
                <span class="week-dow">{d.toLocaleDateString(undefined, {weekday: 'narrow'})}</span>
                <span class="week-num">{d.getDate()}</span>
                <span class="week-dots">
                  <For each={p.dots?.(d).slice(0, MAX_DOTS)}>{c => <i style={{background: c}} />}</For>
                </span>
              </button>
            );
          }}
        </For>
      </div>
      <button type="button" class="week-nav next" aria-label="Next week" disabled={atLatest()} onClick={() => shift(1)}>
        {Icon.chevron()}
      </button>
    </div>
  );
}
