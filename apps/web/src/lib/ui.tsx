import {Icon} from './icons';
import {storage} from './storage';
import {createAction} from './action';
import {createContext, createEffect, createSignal, For, onCleanup, onMount, Show, useContext, type JSX} from 'solid-js';

// Open sheets, bottom to top. A sheet opened over another replaces it visually
// (the lower one is hidden, not layered) and gets a Back button instead of Close.
type StackEntry = {close: () => void};
const [sheetStack, setSheetStack] = createSignal<StackEntry[]>([]);

export function Sheet(p: {
  open: boolean;
  onClose: () => void;
  onCancel?: () => void;
  title?: string;
  done?: JSX.Element;
  closeButton?: boolean;
  children: JSX.Element;
}) {
  let el!: HTMLDialogElement;
  const entry: StackEntry = {close: () => p.onClose()};
  const depth = () => sheetStack().indexOf(entry);
  const nested = () => depth() > 0;
  const covered = () => depth() >= 0 && depth() < sheetStack().length - 1;
  const [popped, setPopped] = createSignal(false);
  createEffect(() => {
    if (p.open && !el.open) {
      setSheetStack(s => [...s, entry]);
      el.showModal();
    } else if (!p.open && el.open) {
      setSheetStack(s => s.filter(e => e !== entry));
      el.close();
    }
  });
  createEffect<boolean>(was => {
    const now = covered();
    if (was && !now) setPopped(true);
    return now;
  }, false);
  onCleanup(() => setSheetStack(s => s.filter(e => e !== entry)));
  // Clicking outside dismisses the whole stack, top-down.
  const dismissAll = () => [...sheetStack()].reverse().forEach(e => e.close());
  return (
    <dialog
      ref={el}
      class="sheet"
      classList={{nested: nested(), covered: covered(), popped: popped()}}
      onAnimationEnd={e => e.target === el && setPopped(false)}
      onClose={() => p.open && p.onClose()}
      onClick={e => e.target === el && dismissAll()}
    >
      <Show when={p.open}>
        <header class="sheet-bar">
          <Show
            when={nested()}
            fallback={
              <Show when={p.closeButton !== false} fallback={<div />}>
                <button type="button" onClick={() => (p.onCancel ?? p.onClose)()}>
                  {p.done ? 'Cancel' : 'Close'}
                </button>
              </Show>
            }
          >
            <button type="button" class="sheet-back" onClick={() => (p.onCancel ?? p.onClose)()}>
              {Icon.chevron()}
              Back
            </button>
          </Show>
          <h2>{p.title}</h2>
          <div>{p.done}</div>
        </header>
        <div class="sheet-body">{p.children}</div>
      </Show>
    </dialog>
  );
}

export type Action = {label: string; danger?: boolean} & ({run: () => void; expand?: never} | {expand: () => JSX.Element; run?: never});

export function ActionSheet(p: {open: boolean; onClose: () => void; title?: string; actions: Action[]}) {
  const [openLabel, setOpenLabel] = createSignal<string | null>(null);
  createEffect(() => {
    if (!p.open) setOpenLabel(null);
  });
  return (
    <Sheet open={p.open} onClose={p.onClose} title={p.title} closeButton={false}>
      <div class="group">
        <For each={p.actions}>
          {a => (
            <>
              <button
                type="button"
                class={`cell action ${a.danger ? 'danger' : ''}`}
                aria-expanded={a.expand ? openLabel() === a.label : undefined}
                onClick={() => {
                  if (a.expand) setOpenLabel(openLabel() === a.label ? null : a.label);
                  else {
                    p.onClose();
                    a.run();
                  }
                }}
              >
                {a.label}
              </button>
              <Show when={a.expand && openLabel() === a.label}>{a.expand!()}</Show>
            </>
          )}
        </For>
      </div>
    </Sheet>
  );
}

type AccordionItem = {el: HTMLDetailsElement; body: () => HTMLElement | undefined; isOpen: () => boolean; close: (ms?: number) => void};
type AccordionLink = Set<AccordionItem>;
const AccordionLinkContext = createContext<AccordionLink | undefined>();

const ACC_MS = 380;
const ACC_MS_MAX = 700;
const ACC_GAP = 12;
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const duration = (px: number) => (reducedMotion() ? 0 : Math.min(ACC_MS_MAX, ACC_MS + Math.sqrt(Math.max(0, px - 100)) * 10));

function tween(ms: number, frame: (k: number, t: number) => void, done?: () => void) {
  if (ms <= 0) {
    frame(1, 1);
    done?.();
    return;
  }
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / ms);
    frame(easeOut(t), t);
    if (t < 1) requestAnimationFrame(step);
    else done?.();
  };
  requestAnimationFrame(step);
}

const othersOpen = (link: AccordionLink | undefined, el: HTMLDetailsElement) =>
  link ? [...link].filter(o => o.el !== el && o.isOpen() && !o.el.contains(el)) : [];

function scroller(el: HTMLElement) {
  for (let n = el.parentElement; n; n = n.parentElement) {
    const y = getComputedStyle(n).overflowY;
    if ((y === 'auto' || y === 'scroll') && n.scrollHeight > n.clientHeight) return n;
  }
  return document.scrollingElement as HTMLElement;
}

function scrollAlongside(el: HTMLElement, closed: {el: HTMLElement; height: number}[], ms: number) {
  const before = closed.filter(
    c => c.el.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING && !closed.some(o => o !== c && o.el.contains(c.el)),
  );
  const shrink = before.reduce((sum, c) => sum + c.height, 0);
  const sc = scroller(el);
  const top = sc === document.scrollingElement ? 0 : sc.getBoundingClientRect().top;
  const from = sc.scrollTop;
  const to = Math.max(0, from + el.getBoundingClientRect().top - top - shrink - ACC_GAP);
  if (Math.abs(to - from) < 1) return;
  tween(ms, k => (sc.scrollTop = from + (to - from) * k));
}

export function Accordion(p: {label: JSX.Element; open?: boolean; onToggle?: (open: boolean) => void; children: JSX.Element}) {
  const link = useContext(AccordionLinkContext);
  let el!: HTMLDetailsElement;
  let body: HTMLDivElement | undefined;
  let run = 0;
  const [shown, setShown] = createSignal(!!p.open);
  const [target, setTarget] = createSignal(!!p.open);

  const prepareOpen = () => {
    if (!shown()) {
      el.open = true;
      setShown(true);
      if (!body?.isConnected) return 0;
      body.style.height = '0px';
      body.style.overflow = 'hidden';
      body.style.opacity = '0';
    }
    return body?.isConnected ? body.scrollHeight - body.offsetHeight : 0;
  };

  const animate = (open: boolean, ms?: number) => {
    if (open === target()) return;
    const token = ++run;
    setTarget(open);
    p.onToggle?.(open);
    if (open) prepareOpen();
    const b = body;
    if (!b?.isConnected) return;
    const from = b.offsetHeight;
    const to = open ? b.scrollHeight : 0;
    const fadeFrom = Number(b.style.opacity || (open ? 0 : 1));
    const fadeTo = open ? 1 : 0;
    b.style.height = `${from}px`;
    b.style.overflow = 'hidden';
    tween(
      ms ?? duration(Math.abs(to - from)),
      (k, t) => {
        if (token !== run) return;
        b.style.height = `${from + (to - from) * k}px`;
        b.style.opacity = String(fadeFrom + (fadeTo - fadeFrom) * (open ? t : k));
      },
      () => {
        if (token !== run) return;
        b.style.height = '';
        b.style.overflow = '';
        b.style.opacity = '';
        if (!open) {
          el.open = false;
          setShown(false);
        }
      },
    );
  };

  const item: AccordionItem = {el: undefined!, body: () => body, isOpen: target, close: ms => animate(false, ms)};
  onMount(() => {
    item.el = el;
    link?.add(item);
  });
  onCleanup(() => link?.delete(item));

  const onClick = (e: MouseEvent) => {
    e.preventDefault();
    if (target()) return animate(false);
    const others = othersOpen(link, el);
    const closed = others.map(o => ({el: o.el, height: o.body()?.offsetHeight ?? 0}));
    const ms = duration(Math.max(prepareOpen(), ...closed.map(c => c.height)));
    others.forEach(o => o.close(ms));
    animate(true, ms);
    scrollAlongside(el, closed, ms);
  };
  const onToggle = () => {
    if (!el.open) return;
    othersOpen(link, el).forEach(o => o.close());
    if (!target()) {
      setTarget(true);
      setShown(true);
      p.onToggle?.(true);
    }
  };
  return (
    <details ref={el} class="more acc" classList={{closing: !target()}} open={p.open} onToggle={onToggle}>
      <summary class="cell" onClick={onClick}>
        {p.label}
        {Icon.chevron()}
      </summary>
      <Show when={shown()}>
        <div ref={body} class="acc-body">
          {p.children}
        </div>
      </Show>
    </details>
  );
}

export function AccordionGroup(
  p: {type: 'linked'; children: JSX.Element} | {type: 'visual'; title?: JSX.Element; foot?: JSX.Element; children: JSX.Element},
) {
  if (p.type === 'linked') {
    const link = useContext(AccordionLinkContext) ?? new Set<AccordionItem>();
    return <AccordionLinkContext.Provider value={link}>{p.children}</AccordionLinkContext.Provider>;
  }
  return (
    <Section title={p.title} foot={p.foot}>
      {p.children}
    </Section>
  );
}

export function Section(p: {title?: JSX.Element; foot?: JSX.Element; collapse?: string; children: JSX.Element}) {
  if (p.collapse) {
    const key = `section:${p.collapse}`;
    const open = storage.get(key) !== 'closed';
    const onToggle = (e: Event) => storage.set(key, (e.currentTarget as HTMLDetailsElement).open ? 'open' : 'closed');
    return (
      <details class="section more" open={open} onToggle={onToggle}>
        <summary class="section-title">
          <span class="section-head">{p.title}</span>
          {Icon.chevron()}
        </summary>
        <div class="group">{p.children}</div>
        <Show when={p.foot}>
          <p class="section-foot">{p.foot}</p>
        </Show>
      </details>
    );
  }
  return (
    <section class="section">
      <Show when={p.title}>
        <div class="section-title">{p.title}</div>
      </Show>
      <div class="group">{p.children}</div>
      <Show when={p.foot}>
        <p class="section-foot">{p.foot}</p>
      </Show>
    </section>
  );
}

export function PageHead(p: {title?: JSX.Element; small?: boolean; sub?: JSX.Element; lead?: JSX.Element; children?: JSX.Element}) {
  const text = () => (
    <>
      <Show when={p.title}>
        <h1>{p.title}</h1>
      </Show>
      <Show when={p.sub}>
        <p>{p.sub}</p>
      </Show>
    </>
  );
  return (
    <header class={`page-head ${p.small ? 'small' : ''}`}>
      <Show when={p.lead} fallback={<div>{text()}</div>}>
        <div class="page-head-lead">
          <span class="lead">{p.lead}</span>
          <div>{text()}</div>
        </div>
      </Show>
      {p.children}
    </header>
  );
}

export function Segmented<T extends string>(p: {value: T; options: readonly T[]; onChange: (v: T) => void}) {
  return (
    <div class="segmented" role="radiogroup">
      <For each={p.options}>
        {o => (
          <button type="button" role="radio" aria-checked={p.value === o} class={p.value === o ? 'on' : ''} onClick={() => p.onChange(o)}>
            {o}
          </button>
        )}
      </For>
    </div>
  );
}

async function copyText(text: string, host: HTMLElement): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {}
  const area = document.createElement('textarea');
  area.value = text;
  area.readOnly = true;
  area.style.cssText = 'position:fixed;top:0;left:0;opacity:0;';
  host.append(area);
  area.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    area.remove();
  }
}

export function CopyCell(p: {label: string; value: string; extra?: JSX.Element}) {
  const [done, setDone] = createSignal(false);
  return (
    <div class="cell copy-cell">
      <button
        type="button"
        class="copy-hit"
        onClick={async e => {
          if (await copyText(p.value, e.currentTarget)) {
            setDone(true);
            setTimeout(() => setDone(false), 1500);
          }
        }}
      >
        <span class="grow">
          <span class="title">{p.label}</span>
          <span class="detail mono">{p.value}</span>
        </span>
        <span class="value" style={{color: 'var(--tint)'}}>
          {done() ? 'Copied' : 'Copy'}
        </span>
      </button>
      {p.extra}
    </div>
  );
}

export function Avatar(p: {name: string; src?: string | null; size?: number}) {
  const hue = () => [...p.name].reduce((h, ch) => h + ch.charCodeAt(0) * 37, 0) % 360;
  return (
    <span
      class="person"
      style={{
        background: `hsl(${hue()} 70% 60%)`,
        ...(p.size ? {width: `${p.size}px`, height: `${p.size}px`, 'font-size': `${Math.round(p.size * 0.44)}px`} : {}),
      }}
    >
      {p.src ? <img src={p.src} alt="" /> : p.name.slice(0, 1).toUpperCase()}
    </span>
  );
}

export const onActivate = (fn: () => void) => (e: KeyboardEvent) => {
  if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    fn();
  }
};

export const formValue = (e: SubmitEvent, name: string) => String(new FormData(e.currentTarget as HTMLFormElement).get(name) ?? '').trim();

export function FormSheet(p: {
  open: boolean;
  title: string;
  onClose: () => void;
  onSubmit: (e: SubmitEvent) => Promise<unknown>;
  foot?: JSX.Element;
  after?: JSX.Element;
  children: JSX.Element;
}) {
  const {busy, error, setError, run} = createAction();
  let form!: HTMLFormElement;
  return (
    <Sheet
      open={p.open}
      title={p.title}
      onClose={() => {
        setError('');
        p.onClose();
      }}
      done={
        <button type="button" disabled={busy()} onClick={() => form.requestSubmit()}>
          Done
        </button>
      }
    >
      <form
        ref={form}
        onSubmit={e => {
          e.preventDefault();
          void run(() => p.onSubmit(e));
        }}
      >
        <Section foot={error() ? <span class="error">{error()}</span> : p.foot}>{p.children}</Section>
        <button hidden />
      </form>
      {p.after}
    </Sheet>
  );
}
