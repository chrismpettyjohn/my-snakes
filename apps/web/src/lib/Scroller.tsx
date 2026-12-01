import {dragScroll} from './dragScroll';
import {createSignal, onCleanup, onMount, type JSX} from 'solid-js';

const EDGE_PX = 2;

export function Scroller(p: {class: string; label: string; children: JSX.Element}) {
  let track!: HTMLDivElement;
  const [prev, setPrev] = createSignal(false);
  const [next, setNext] = createSignal(false);
  const measure = () => {
    setPrev(track.scrollLeft > EDGE_PX);
    setNext(track.scrollLeft + track.clientWidth < track.scrollWidth - EDGE_PX);
  };

  onMount(() => {
    dragScroll(track);
    track.querySelector('[aria-checked="true"]')?.scrollIntoView({block: 'nearest', inline: 'center'});
    const ro = new ResizeObserver(measure);
    ro.observe(track);
    onCleanup(() => ro.disconnect());
  });

  return (
    <div
      ref={track}
      classList={{scroller: true, [p.class]: true, 'fade-l': prev(), 'fade-r': next()}}
      role="radiogroup"
      aria-label={p.label}
      onScroll={measure}
    >
      {p.children}
    </div>
  );
}
