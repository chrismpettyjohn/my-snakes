import {api} from '../../lib/client';
import {LOG_STYLE} from '../../lib/art';
import {MenuFit} from '../../lib/MenuFit';
import type {LogEventType} from '@snake/shared';
import {toastDone, useAction} from '../../lib/toast';
import {Fragment, useEffect, useEffectEvent, useRef, useState} from 'react';
import {Icon, IconButton, Menu, MenuItem, MenuLabel} from '@ex-operato/design-kit';

export type LogItem = {label: string; type: LogEventType};

export const WEIGHT_GROUP = 'Weight';

export const QUICK_LOG: {group: string; emoji: string; items: LogItem[]}[] = [
  {
    group: 'Food',
    emoji: '🍽️',
    items: [
      {label: 'Ate', type: 'ate'},
      {label: 'Refused', type: 'refused'},
      {label: 'Offered', type: 'offered'},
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
  {group: WEIGHT_GROUP, emoji: '⚖️', items: [{label: 'Weigh-in', type: 'weight'}]},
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

export function QuickLog(p: {snakeId: string; name: string; onLogged?: () => void; onWeigh: () => void}) {
  const [group, setGroup] = useState<string | null>(null);
  const {busy, run} = useAction();
  const [done, setDone] = useState<LogEventType | null>(null);
  const menu = useRef<{open: boolean; toggle: () => void} | undefined>(undefined);
  const finish = useEffectEvent(() => {
    setDone(null);
    setGroup(null);
    if (menu.current?.open) menu.current.toggle();
  });
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(finish, CONFIRM_MS);
    return () => clearTimeout(t);
  }, [done]);

  const locked = busy || !!done;
  const log = (type: LogEventType) =>
    run(async () => {
      await api(`/snakes/${p.snakeId}/logs`, {body: {type}});
      toastDone(`Logged for ${p.name}: ${LOG_STYLE[type].label}`);
      setDone(type);
      p.onLogged?.();
    });

  const item = (it: LogItem) =>
    it.type === 'weight' ? (
      <MenuItem key={it.type} disabled={locked} icon={LOG_STYLE.weight.emoji} onSelect={p.onWeigh}>
        {it.label}…
      </MenuItem>
    ) : (
      <MenuItem key={it.type} keepOpen disabled={locked} icon={done === it.type ? '✓' : LOG_STYLE[it.type].emoji} onSelect={() => void log(it.type)}>
        {it.label}
      </MenuItem>
    );

  return (
    <span className="log-menu" onPointerDown={e => e.stopPropagation()}>
      <Menu
        minWidth={200}
        trigger={t => {
          menu.current = t;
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
        <MenuFit />
        <MenuLabel>Activity Log</MenuLabel>
        {QUICK_LOG.map(g =>
          g.items.length === 1 ? (
            item(g.items[0]!)
          ) : (
            <Fragment key={g.group}>
              <MenuItem
                keepOpen
                className="log-group-head"
                icon={g.emoji}
                aria-expanded={group === g.group}
                onSelect={() => setGroup(group === g.group ? null : g.group)}
              >
                {g.group}
                {Icon.chevron()}
              </MenuItem>
              {group === g.group && (
                <div className="log-group-items" role="group" aria-label={g.group}>
                  {g.items.map(item)}
                </div>
              )}
            </Fragment>
          ),
        )}
      </Menu>
    </span>
  );
}
