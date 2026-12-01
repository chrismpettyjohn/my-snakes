import {createSignal, type JSX} from 'solid-js';

const REVEAL = 80;
const SLOP = 8;

export function SwipeRow(p: {open: boolean; onOpen: (open: boolean) => void; onDelete: () => void; busy?: boolean; children: JSX.Element}) {
  const [drag, setDrag] = createSignal<number | null>(null);
  let start: {x: number; y: number; base: number} | null = null;
  let horizontal = false;

  const offset = () => drag() ?? (p.open ? -REVEAL : 0);

  const down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    start = {x: e.clientX, y: e.clientY, base: p.open ? -REVEAL : 0};
    horizontal = false;
  };
  const move = (e: PointerEvent) => {
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (!horizontal) {
      if (Math.abs(dy) > SLOP && Math.abs(dy) > Math.abs(dx)) return void (start = null);
      if (Math.abs(dx) < SLOP) return;
      horizontal = true;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    const x = start.base + dx;
    setDrag(x < -REVEAL ? -REVEAL + (x + REVEAL) / 3 : Math.min(0, x));
  };
  const up = () => {
    const d = drag();
    if (start && !horizontal && p.open) p.onOpen(false);
    else if (d != null) p.onOpen(d < -REVEAL / 2);
    start = null;
    horizontal = false;
    setDrag(null);
  };

  return (
    <div class="cell swipe">
      <button type="button" class="swipe-delete" tabindex={p.open ? 0 : -1} disabled={p.busy} onClick={p.onDelete}>
        Delete
      </button>
      <div
        class="swipe-content"
        classList={{dragging: drag() != null}}
        style={{transform: `translateX(${offset()}px)`}}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        {p.children}
      </div>
    </div>
  );
}
