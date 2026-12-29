import {useLayoutEffect, useRef} from 'react';

const EDGE = 8;

export function MenuFit() {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const pop = ref.current?.closest<HTMLElement>('.dk-menu-pop');
    const anchor = pop?.parentElement;
    if (!pop || !anchor) return;
    const fit = () => {
      const {top, bottom} = anchor.getBoundingClientRect();
      const need = pop.offsetHeight + EDGE * 2;
      pop.classList.toggle('up', window.innerHeight - bottom < need && top >= need);
      pop.scrollIntoView({block: 'nearest'});
    };
    fit();
    const seen = new ResizeObserver(fit);
    seen.observe(pop);
    return () => seen.disconnect();
  }, []);
  return <span ref={ref} hidden />;
}
