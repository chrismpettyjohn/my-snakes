import {toast, Toaster} from 'sonner';
import {createPortal} from 'react-dom';
import {useEffect, useState, type ComponentProps} from 'react';
import {FormSheet as KitFormSheet, useAction as useKitAction, useSheetStack} from '@ex-operato/design-kit';

const TOP_SHEET = 'dialog.dk-sheet[open]:not(.covered)';
const INSET_TOP = 'env(safe-area-inset-top, 0px)';
const INSET_RIGHT = 'env(safe-area-inset-right, 0px)';

const OFFLINE = /^(Failed to fetch|Load failed|NetworkError|The network connection was lost)/;

function readable(msg: string) {
  if (OFFLINE.test(msg)) return "Couldn't reach MySnakes. Check your connection, then try again.";
  if (!msg.startsWith('{')) return msg;
  try {
    return Object.values(JSON.parse(msg) as Record<string, string[]>)
      .flat()
      .join('. ');
  } catch {
    return msg;
  }
}

export function toastError(e: unknown) {
  const msg = readable(e instanceof Error ? e.message : String(e));
  if (msg) toast.error(msg, {id: msg});
}

export function toastDone(msg: string) {
  toast.success(msg, {id: msg});
}

export function useAction() {
  const {busy, run} = useKitAction(toastError);
  return {busy, run};
}

export function FormSheet(p: ComponentProps<typeof KitFormSheet>) {
  return <KitFormSheet {...p} onSubmit={e => p.onSubmit(e).catch(toastError)} />;
}

function createHost() {
  const el = document.createElement('div');
  el.className = 'toast-host';
  el.popover = 'manual';
  return el;
}

export function Toasts() {
  const [host] = useState(createHost);
  const sheets = useSheetStack(s => s.entries);

  useEffect(() => {
    const parent = document.querySelector(TOP_SHEET) ?? document.body;
    if (host.parentElement !== parent) parent.append(host);
    if (!host.matches(':popover-open')) host.showPopover();
  }, [host, sheets]);

  useEffect(() => () => host.remove(), [host]);

  return createPortal(
    <Toaster
      richColors
      closeButton
      theme="system"
      position="top-right"
      offset={{top: `calc(${INSET_TOP} + 24px)`, right: `calc(${INSET_RIGHT} + 24px)`}}
      mobileOffset={{top: `calc(${INSET_TOP} + 16px)`, right: 16, left: 16}}
    />,
    host,
  );
}
