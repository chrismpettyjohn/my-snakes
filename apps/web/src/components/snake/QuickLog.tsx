import {sdk} from '../../lib/client';
import {LOG_STYLE} from '../../lib/art';
import {LOG_GLYPH} from '../../lib/icons';
import {MenuFit} from '../../lib/MenuFit';
import type {LogEventType} from '@snake/shared';
import {toastDone, useAction} from '../../lib/toast';
import {Fragment, useEffect, useEffectEvent, useRef, useState, type ReactNode} from 'react';
import {Icon, IconButton, Menu, MenuItem, MenuLabel, MenuSeparator} from '@ex-operato/design-kit';

export const WEIGHT_GROUP = 'Weight';

export const QUICK_LOG: {group: string; icon: () => ReactNode; items: LogEventType[]}[] = [
  {
    group: 'Food',
    icon: LOG_GLYPH.utensils,
    items: ['ate', 'offered', 'refused'],
  },
  {
    group: 'Waste',
    icon: LOG_GLYPH.poop,
    items: ['shed', 'poop', 'urates'],
  },
  {
    group: 'Cleanup',
    icon: LOG_GLYPH.spray,
    items: ['water', 'cleaning'],
  },
  {group: WEIGHT_GROUP, icon: LOG_GLYPH.weight, items: ['weight']},
];

const MENU_GROUPS = QUICK_LOG.filter(g => g.group !== WEIGHT_GROUP);

const CONFIRM_MS = 650;

export function QuickLog(p: {snakeId: string; name: string; onLogged?: () => void; onWeigh: () => void; onEdit: () => void}) {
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
      await sdk.snakes.addLog(p.snakeId, {type});
      toastDone(`Logged for ${p.name}: ${LOG_STYLE[type].label}`);
      setDone(type);
      p.onLogged?.();
    });

  const item = (type: LogEventType) => (
    <MenuItem key={type} keepOpen disabled={locked} icon={done === type ? Icon.check() : LOG_STYLE[type].icon()} onSelect={() => void log(type)}>
      {LOG_STYLE[type].label}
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
              label={`Options for ${p.name}`}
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
        <MenuLabel>Tools</MenuLabel>
        <MenuItem disabled={locked} icon={LOG_GLYPH.pencil()} onSelect={p.onEdit}>
          Edit
        </MenuItem>
        <MenuItem disabled={locked} icon={LOG_GLYPH.weight()} onSelect={p.onWeigh}>
          Weight
        </MenuItem>
        <MenuSeparator />
        <MenuLabel>Activity Log</MenuLabel>
        {MENU_GROUPS.map(g => (
          <Fragment key={g.group}>
            <MenuItem
              keepOpen
              className="log-group-head"
              icon={g.icon()}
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
        ))}
      </Menu>
    </span>
  );
}
