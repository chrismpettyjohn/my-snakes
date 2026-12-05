import {api} from '../../lib/api';
import {LOG_STYLE} from '../../lib/art';
import type {LogEventType} from '@snake/shared';
import {createSignal, For, Show} from 'solid-js';
import {Icon, IconButton, Menu, MenuItem, MenuLabel} from '@ex-operato/design-kit';

export type LogItem = {label: string; type: LogEventType};

export const QUICK_LOG: {group: string; emoji: string; items: LogItem[]}[] = [
  {
    group: 'Food',
    emoji: '🍽️',
    items: [
      {label: 'Ate', type: 'feeding'},
      {label: 'Rejected', type: 'refused'},
    ],
  },
  {
    group: 'Waste',
    emoji: '💩',
    items: [
      {label: 'Pooped', type: 'poop'},
      {label: 'Urates', type: 'urates'},
    ],
  },
  {group: 'Body', emoji: '✨', items: [{label: 'Shed', type: 'shed'}]},
  {
    group: 'Cleanup',
    emoji: '🧽',
    items: [
      {label: 'Water changed', type: 'water'},
      {label: 'Cleanup performed', type: 'cleaning'},
    ],
  },
];

const CONFIRM_MS = 650;

export function QuickLog(p: {snakeId: string; name: string; onLogged?: () => void}) {
  const [group, setGroup] = createSignal<string | null>(null);
  const [done, setDone] = createSignal<LogEventType | null>(null);
  let menu: {open: boolean; toggle: () => void} | undefined;
  const close = () => {
    setGroup(null);
    if (menu?.open) menu.toggle();
  };

  async function log(type: LogEventType) {
    await api(`/snakes/${p.snakeId}/logs`, {body: {type}});
    setDone(type);
    p.onLogged?.();
    setTimeout(() => {
      setDone(null);
      close();
    }, CONFIRM_MS);
  }

  const item = (it: LogItem) => (
    <MenuItem keepOpen disabled={!!done()} icon={done() === it.type ? '✓' : LOG_STYLE[it.type].emoji} onSelect={() => void log(it.type)}>
      {it.label}
    </MenuItem>
  );

  return (
    <span class="log-menu" onPointerDown={e => e.stopPropagation()}>
      <Menu
        minWidth={200}
        trigger={t => {
          menu = t;
          return (
            <IconButton
              size={36}
              label={`Log for ${p.name}`}
              aria-haspopup="menu"
              aria-expanded={t.open}
              onClick={() => {
                if (t.open) setGroup(null);
                t.toggle();
              }}
            >
              {Icon.more()}
            </IconButton>
          );
        }}
      >
        <MenuLabel>Activity Log</MenuLabel>
        <For each={QUICK_LOG}>
          {g =>
            g.items.length === 1 ? (
              item(g.items[0]!)
            ) : (
              <>
                <MenuItem
                  keepOpen
                  class="log-group-head"
                  icon={g.emoji}
                  aria-expanded={group() === g.group}
                  onSelect={() => setGroup(group() === g.group ? null : g.group)}
                >
                  {g.group}
                  {Icon.chevron()}
                </MenuItem>
                <Show when={group() === g.group}>
                  <div class="log-group-items" role="group" aria-label={g.group}>
                    <For each={g.items}>{item}</For>
                  </div>
                </Show>
              </>
            )
          }
        </For>
      </Menu>
    </span>
  );
}
