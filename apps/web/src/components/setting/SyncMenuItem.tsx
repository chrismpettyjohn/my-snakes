import {syncNow} from '../../lib/device';
import {useEffect, useState} from 'react';
import {Cell, Icon, ListSection, MenuItem, Sheet, svgIcon} from '@ex-operato/design-kit';

const SYNCED_MS = 2_500;

type SyncState = {phase: 'idle' | 'busy' | 'done'} | {phase: 'error'; message: string};

const info = () =>
  svgIcon(
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" />
    </>,
  );

export function SyncMenuItem(p: {deviceId: string; onSynced: () => void; onWhy: (message: string) => void}) {
  const [s, setS] = useState<SyncState>({phase: 'idle'});

  useEffect(() => {
    if (s.phase !== 'done') return;
    const t = setTimeout(() => setS({phase: 'idle'}), SYNCED_MS);
    return () => clearTimeout(t);
  }, [s]);

  const sync = async () => {
    setS({phase: 'busy'});
    try {
      await syncNow(p.deviceId);
      setS({phase: 'done'});
      p.onSynced();
    } catch (e) {
      setS({phase: 'error', message: e instanceof Error ? e.message : String(e)});
    }
  };

  if (s.phase === 'busy')
    return (
      <MenuItem keepOpen disabled aria-busy className="menu-sync" icon={<span className="menu-spin">{Icon.rotate()}</span>}>
        Syncing…
      </MenuItem>
    );
  if (s.phase === 'error')
    return (
      <div className="menu-split">
        <MenuItem keepOpen className="menu-sync-failed" icon={Icon.alert()} onSelect={() => void sync()}>
          Sync Failed
        </MenuItem>
        <MenuItem className="menu-info" aria-label="Why the sync failed" title="Why the sync failed" onSelect={() => p.onWhy(s.message)}>
          {info()}
        </MenuItem>
      </div>
    );
  return (
    <MenuItem keepOpen className="menu-sync" icon={s.phase === 'done' ? Icon.check() : undefined} onSelect={() => void sync()}>
      {s.phase === 'done' ? 'Synced' : 'Sync'}
    </MenuItem>
  );
}

export function SyncErrorSheet(p: {open: boolean; name: string; message: string; onClose: () => void}) {
  return (
    <Sheet open={p.open} title="Sync Failed" onClose={p.onClose}>
      <ListSection title={p.name} foot="Check the unit is on and on the same network as the bridge, then try again.">
        <Cell title={p.message} />
      </ListSection>
    </Sheet>
  );
}
