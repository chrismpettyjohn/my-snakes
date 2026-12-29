import {useState} from 'react';
import {ago} from '../../lib/format';
import {TILE} from '../../lib/icons';
import {BridgeLogs} from './BridgeLogs';
import {LoadCell} from '../../lib/LoadError';
import {api, useRealtime} from '../../lib/client';
import {toastDone, useAction} from '../../lib/toast';
import type {Bridge, CreatedBridge} from '@snake/shared';
import {ActionSheet, Cell, CopyCell, Icon, IconButton, IconTile, ListSection, Row, Sheet, StatusDot, useResource} from '@ex-operato/design-kit';

type LiveBridge = Bridge & {online: boolean};

export function BridgeSection(p: {onChange: () => void}) {
  const {data: bridges, error, refetch} = useResource(() => api<LiveBridge[]>('/bridges'));
  useRealtime('devices', () => void refetch());
  const [created, setCreated] = useState<CreatedBridge | null>(null);
  const [menu, setMenu] = useState<Bridge | null>(null);
  const [logs, setLogs] = useState<Bridge | null>(null);
  const name = (b: Bridge) => b.hostname ?? 'New bridge';
  const {busy, run: act} = useAction();

  const add = () =>
    act(async () => {
      setCreated(await api<CreatedBridge>('/bridges', {method: 'POST'}));
    });
  const remove = (b: Bridge) =>
    confirm(`Remove ${b.hostname ?? 'this bridge'}? Its Herpstats stop reporting until another bridge picks them up.`) &&
    act(async () => {
      await api(`/bridges/${b.id}`, {method: 'DELETE'});
      toastDone('Bridge removed');
      void refetch();
    });

  const scan = (b: Bridge) =>
    act(async () => {
      await api(`/bridge/bridges/${b.id}/scan`, {method: 'POST'});
      setLogs(b);
    });

  return (
    <>
      <ListSection
        collapse="setup-bridge"
        title={
          <Row gap={8}>
            <IconTile color={TILE.bridge}>{Icon.plug()}</IconTile>
            Bridge
          </Row>
        }
        foot={
          <>
            Herpstats can't send HTTPS, so a small bridge runs in Docker on a computer on the same network. When first installed, it finds every
            Herpstat with <b>/RAWSTATUS</b> enabled (<b>Admin → Show Advanced Status Integration Options</b>), forwards its status to that unit's
            webhook, and starts again on boot. Added a Herpstat or changed its address? Run Scan for Herpstats from the bridge menu.
          </>
        }
      >
        {!bridges && <LoadCell what="bridges" error={error} onRetry={refetch} />}
        {bridges?.map(b => (
          <Cell
            key={b.id}
            lead={
              <>
                <IconTile color={TILE.bridge}>{Icon.plug()}</IconTile>
                <StatusDot corner tone={b.online ? 'ok' : b.lastSeenAt ? 'bad' : 'idle'} label={b.online ? 'Online' : 'Offline'} />
              </>
            }
            title={name(b)}
            detail={!b.lastSeenAt ? 'Waiting for first check-in' : b.online ? 'Connected' : `Offline · last seen ${ago(b.lastSeenAt)}`}
            trailing={
              <IconButton label={`${name(b)} options`} disabled={busy} onClick={() => setMenu(b)}>
                {Icon.more()}
              </IconButton>
            }
          />
        ))}
        <Cell action disabled={busy} onClick={add}>
          Install Bridge…
        </Cell>
      </ListSection>

      <ActionSheet
        open={!!menu}
        onClose={() => setMenu(null)}
        title={menu ? name(menu) : undefined}
        actions={
          menu
            ? [
                {label: 'Scan for Herpstats', run: () => scan(menu)},
                {label: 'Logs', run: () => setLogs(menu)},
                {label: 'Remove Bridge', danger: true, run: () => remove(menu)},
              ]
            : []
        }
      />

      {logs && (
        <BridgeLogs
          path={`/bridge/bridges/${logs.id}/logs`}
          bridgeId={logs.id}
          title={`${name(logs)} Logs`}
          foot="Newest first. Every line the bridge logged while it could reach MySnakes, including lines it held while offline."
          empty="No logs yet. Bridges on an older version start sending logs once they update."
          onClose={() => setLogs(null)}
        />
      )}

      {created && (
        <Sheet
          open
          title="Install Bridge"
          onClose={() => {
            setCreated(null);
            void refetch();
            p.onChange();
          }}
        >
          <ListSection
            foot={
              <>
                Needs Docker. Run one of these on a computer that stays on and shares a network with your Herpstats. The command holds a secret token
                and is only shown once. It scans your network once when it first starts, and every Herpstat it finds is added here. If it finds none,
                you'll be told; fix the cause, then run Scan for Herpstats from the bridge menu.
              </>
            }
          >
            <CopyCell label="macOS / Linux" value={created.install.unix} />
            <CopyCell label="Windows (PowerShell)" value={created.install.windows} />
          </ListSection>
        </Sheet>
      )}
    </>
  );
}
