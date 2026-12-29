import {toast} from 'sonner';
import {sdk} from '../../lib/client';
import {useEffect, useState} from 'react';
import {errorMessage} from '@snake/shared';
import {Icon, MenuItem} from '@ex-operato/design-kit';

const SYNCED_MS = 2_500;

type SyncState = {phase: 'idle' | 'busy' | 'done'};

export function SyncMenuItem(p: {deviceId: string; name: string; onSynced: () => void}) {
  const [s, setS] = useState<SyncState>({phase: 'idle'});

  useEffect(() => {
    if (s.phase !== 'done') return;
    const t = setTimeout(() => setS({phase: 'idle'}), SYNCED_MS);
    return () => clearTimeout(t);
  }, [s]);

  const sync = async () => {
    setS({phase: 'busy'});
    try {
      await sdk.devices.sync(p.deviceId);
      setS({phase: 'done'});
      p.onSynced();
    } catch (e) {
      setS({phase: 'idle'});
      toast.error(`Couldn’t sync ${p.name}`, {id: `sync:${p.deviceId}`, description: errorMessage(e)});
    }
  };

  if (s.phase === 'busy')
    return (
      <MenuItem keepOpen disabled aria-busy className="menu-sync" icon={<span className="menu-spin">{Icon.rotate()}</span>}>
        Syncing…
      </MenuItem>
    );
  return (
    <MenuItem keepOpen className="menu-sync" icon={s.phase === 'done' ? Icon.check() : undefined} onSelect={() => void sync()}>
      {s.phase === 'done' ? 'Synced' : 'Sync'}
    </MenuItem>
  );
}
