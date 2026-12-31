type Entry = {depth?: number} | null;

let depth = 0;
let page = '';

const saved = () => (history.state as Entry)?.depth;

function save(next: number) {
  depth = next;
  page = window.location.href;
  if (saved() !== depth) history.replaceState({...(history.state as Entry), depth}, '');
}

export function trackHistory() {
  save(saved() ?? 0);
  window.addEventListener('pushState', () => save(window.location.href === page ? depth : depth + 1));
  window.addEventListener('replaceState', () => save(depth));
  window.addEventListener('popstate', () => save(saved() ?? 0));
}

export const canGoBack = () => depth > 0;
