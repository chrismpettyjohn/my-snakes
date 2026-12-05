import {api} from '../../lib/api';
import {ago} from '../../lib/format';
import {TILE} from '../../lib/icons';
import {onRealtime} from '../../lib/realtime';
import type {Bridge, CreatedBridge} from '@snake/shared';
import {createResource, createSignal, For, Show} from 'solid-js';
import {Cell, CopyCell, createAction, Icon, IconButton, IconTile, ListSection, Row, Sheet, StatusDot} from '@ex-operato/design-kit';

const ONLINE_MS = 15 * 60_000;
const online = (b: Bridge) => !!b.lastSeenAt && Date.now() - new Date(b.lastSeenAt).getTime() < ONLINE_MS;

export function BridgeSection(p: {onChange: () => void; onError: (msg: string) => void}) {
  const [bridges, {refetch}] = createResource(() => api<Bridge[]>('/bridges'));
  onRealtime('devices', () => void refetch());
  const [created, setCreated] = createSignal<CreatedBridge | null>(null);
  const {busy, run: act} = createAction(p.onError);

  const add = () =>
    act(async () => {
      setCreated(await api<CreatedBridge>('/bridges', {method: 'POST'}));
    });
  const remove = (b: Bridge) =>
    confirm(`Remove ${b.hostname ?? 'this bridge'}? Its Herpstats stop reporting until another bridge picks them up.`) &&
    act(async () => {
      await api(`/bridges/${b.id}`, {method: 'DELETE'});
      void refetch();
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
            Herpstats can't send HTTPS, so a small bridge runs in Docker on a computer on the same network. It finds every Herpstat with{' '}
            <b>/RAWSTATUS</b> enabled (<b>Admin → Show Advanced Status Integration Options</b>), forwards its status to that unit's webhook, and
            starts again on boot.
          </>
        }
      >
        <For each={bridges()}>
          {b => (
            <Cell
              lead={
                <>
                  <IconTile color={TILE.bridge}>{Icon.plug()}</IconTile>
                  <StatusDot corner tone={online(b) ? 'ok' : 'idle'} />
                </>
              }
              title={b.hostname ?? 'New bridge'}
              detail={b.lastSeenAt ? `checked in ${ago(b.lastSeenAt)}` : 'Waiting for first check-in'}
              trailing={
                <IconButton label="Remove bridge" disabled={busy()} onClick={() => remove(b)}>
                  {Icon.more()}
                </IconButton>
              }
            />
          )}
        </For>
        <Cell action disabled={busy()} onClick={add}>
          Install Bridge…
        </Cell>
      </ListSection>

      <Show when={created()}>
        {c => (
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
                  Needs Docker. Run one of these on a computer that stays on and shares a network with your Herpstats. The command holds a secret
                  token and is only shown once. Every Herpstat it finds is added here automatically.
                </>
              }
            >
              <CopyCell label="macOS / Linux" value={c().install.unix} />
              <CopyCell label="Windows (PowerShell)" value={c().install.windows} />
            </ListSection>
          </Sheet>
        )}
      </Show>
    </>
  );
}
