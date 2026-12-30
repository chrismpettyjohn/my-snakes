import {toast} from 'sonner';
import {sdk} from '../../lib/client';
import {useEffect, useState} from 'react';
import {errorMessage} from '@snake/shared';
import {Icon, MenuItem} from '@ex-operato/design-kit';

const SYNCED_MS = 2_500;

type Phase = 'idle' | 'busy' | 'done';

export function SyncMenuItem(p: {deviceId: string; name: string; onSynced: () => void}) {
  const [phase, setPhase] = useState<Phase>('idle');

  useEffect(() => {
    if (phase !== 'done') return;
    const t = setTimeout(() => setPhase('idle'), SYNCED_MS);
    return () => clearTimeout(t);
  }, [phase]);

  const sync = async () => {
    setPhase('busy');
    try {
      await sdk.devices.sync(p.deviceId);
      setPhase('done');
      p.onSynced();
    } catch (e) {
      setPhase('idle');
      toast.error(`Couldn’t sync ${p.name}`, {id: `sync:${p.deviceId}`, description: errorMessage(e)});
    }
  };

  if (phase === 'busy')
    return (
      <MenuItem keepOpen disabled aria-busy className="menu-sync" icon={<span className="menu-spin">{Icon.rotate()}</span>}>
        Syncing…
      </MenuItem>
    );
  return (
    <MenuItem keepOpen className="menu-sync" icon={phase === 'done' ? Icon.check() : undefined} onSelect={() => void sync()}>
      {phase === 'done' ? 'Synced' : 'Sync'}
    </MenuItem>
  );
}
