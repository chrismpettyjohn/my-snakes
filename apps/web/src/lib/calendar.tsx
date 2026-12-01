import {longDay} from './format';
import {addDays, isFuture, sameDay} from './date';
import {createEffect, createSignal, For, on, Show} from 'solid-js';

const SWIPE_PX = 50;
const MAX_DOTS = 3;
const STEP: Record<string, number> = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7};

export type DayPicker = {selected: Date; onSelect: (d: Date) => void; dots?: (d: Date) => string[]; describe?: (d: Date) => string};

export function createSlide(page: () => number) {
  const [dir, setDir] = createSignal(0);
  createEffect(on(page, (n, prev) => prev != null && setDir(Math.sign(n - prev))));
  return dir;
}

export function createSwipe(onSwipe: (step: 1 | -1) => void) {
  let x: number | null = null;
  let swiped = false;
  return {
    down: (e: PointerEvent) => {
      x = e.clientX;
      swiped = false;
    },
    up: (e: PointerEvent) => {
      if (x == null) return;
      const dx = e.clientX - x;
      x = null;
      if (Math.abs(dx) < SWIPE_PX) return;
      swiped = true;
      onSwipe(dx > 0 ? -1 : 1);
    },
    cancel: () => (x = null),
    swallowClick: {
      capture: true,
      handleEvent(e: MouseEvent) {
        if (!swiped) return;
        swiped = false;
        e.stopPropagation();
      },
    },
  };
}

export const arrowKeys = (p: DayPicker) => (e: KeyboardEvent) => {
  const n = STEP[e.key];
  if (!n) return;
  e.preventDefault();
  const next = addDays(p.selected, n);
  if (isFuture(next)) return;
  const group = e.currentTarget as HTMLElement;
  p.onSelect(next);
  queueMicrotask(() => group.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());
};

export function DayCell(p: DayPicker & {day: Date; dow?: boolean}) {
  const picked = () => sameDay(p.selected, p.day);
  const extra = () => p.describe?.(p.day);
  return (
    <button
      type="button"
      role="radio"
      class="cal-day"
      classList={{on: picked(), today: sameDay(new Date(), p.day)}}
      aria-checked={picked()}
      aria-label={extra() ? `${longDay(p.day)}, ${extra()}` : longDay(p.day)}
      tabindex={picked() ? 0 : -1}
      disabled={isFuture(p.day)}
      onClick={() => p.onSelect(p.day)}
    >
      <Show when={p.dow}>
        <span class="cal-dow">{weekday(p.day)}</span>
      </Show>
      <span class="cal-num">{p.day.getDate()}</span>
      <span class="cal-dots">
        <For each={p.dots?.(p.day).slice(0, MAX_DOTS)}>{c => <i style={{background: c}} />}</For>
      </span>
    </button>
  );
}

export const weekday = (d: Date) => d.toLocaleDateString(undefined, {weekday: 'narrow'});

export const TodayPill = (p: {hidden: boolean; onClick: () => void}) => (
  <button type="button" class="today-pill" disabled={p.hidden} aria-hidden={p.hidden} onClick={() => p.onClick()}>
    Today
  </button>
);
