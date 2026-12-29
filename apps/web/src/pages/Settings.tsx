import {Fragment, useState} from 'react';
import {ago, plural} from '../lib/format';
import {LoadCell} from '../lib/LoadError';
import {DeviceHead} from '../components/setting/DeviceHead';
import {BridgeLogs} from '../components/setting/BridgeLogs';
import {FormSheet, toastDone, useAction} from '../lib/toast';
import {ChannelCell} from '../components/setting/ChannelCell';
import {CollectionTile, DeviceTile, TILE} from '../lib/icons';
import {refetchHomes, selectHome, useHome} from '../lib/home';
import {OptionsMenu} from '../components/setting/OptionsMenu';
import {useRealtime, api, logout, useAuth} from '../lib/client';
import {SyncMenuItem} from '../components/setting/SyncMenuItem';
import {BridgeSection} from '../components/setting/BridgeSection';
import {RawStatusSheet} from '../components/setting/RawStatusSheet';
import {AccountSection} from '../components/setting/AccountSection';
import {assignSensor, fetchDevices, resumeSync, setHost} from '../lib/device';
import {GOVEE_CHANNEL, type Device, type Member, type SensorRole} from '@snake/shared';
import {
  Avatar,
  Badge,
  Cell,
  formValue,
  Icon,
  IconTile,
  ListSection,
  MenuItem,
  MenuSeparator,
  PageHead,
  Row,
  StatusDot,
  useResource,
} from '@ex-operato/design-kit';

const ONLINE_MS = 5 * 60_000;
const GOVEE_ACCOUNT = 'govee-account';
const online = (d: Device) => !!d.lastSeenAt && Date.now() - new Date(d.lastSeenAt).getTime() < ONLINE_MS;
const hardware = (d: Device) => [d.model, d.firmware && `v${d.firmware}`].filter(Boolean).join(' - ') || null;
const updated = (d: Device, first: string | null) => [first, `updated ${ago(d.lastSeenAt)}`].filter(Boolean).join(' · ');

type SheetId = 'govee' | 'member' | 'home' | 'host';

export default function Settings() {
  const {homes, homeId, current, isOwner} = useHome();
  const {data, error, refetch} = useResource(homeId, fetchDevices);
  useRealtime('devices', () => void refetch());
  const {data: members, error: membersError, refetch: refetchMembers} = useResource(homeId, id => api<Member[]>(`/homes/${id}/members`));
  useRealtime('homes', () => void refetchMembers());
  const herpstats = data?.devices.filter(d => d.kind === 'herpstat') ?? [];
  const govees = data?.devices.filter(d => d.kind === 'govee') ?? [];
  const govee = data?.govee;

  const {busy, run: runAction} = useAction();
  const run = (fn: () => Promise<unknown>, done: string) =>
    runAction(async () => {
      await fn();
      toastDone(done);
      void refetch();
    });

  const me = useAuth(s => s.me);
  const removeMember = (m: Member) => {
    const leaving = m.id === me?.id;
    const ask = leaving
      ? `Leave ${current?.name}? You won't see its snakes unless you're added again.`
      : `Remove ${m.displayName} from ${current?.name}? They'll stop seeing its snakes and alerts.`;
    if (!confirm(ask)) return;
    return runAction(async () => {
      await api(`/homes/${homeId}/members/${m.id}`, {method: 'DELETE'});
      toastDone(leaving ? `You left ${current?.name}` : `${m.displayName} removed`);
      if (leaving) await refetchHomes();
      else await refetchMembers();
    });
  };

  const [sheet, setSheet] = useState<SheetId | null>(null);
  const [activity, setActivity] = useState<Device | null>(null);
  const [rawStatus, setRawStatus] = useState<Device | null>(null);
  const [hostDevice, setHostDevice] = useState<Device | null>(null);
  const submit = async (fn: () => Promise<unknown>, done: string) => {
    await fn();
    toastDone(done);
    void refetch();
    setSheet(null);
  };

  const deviceMenu = (d: Device) => {
    const bridged = d.kind === 'herpstat' && !!d.externalId;
    return (
      <OptionsMenu label={`${d.name} options`}>
        {bridged && <MenuItem onSelect={() => setRawStatus(d)}>Status</MenuItem>}
        {bridged && <MenuItem onSelect={() => setActivity(d)}>Activity</MenuItem>}
        {bridged && <MenuSeparator />}
        {bridged && (
          <MenuItem
            onSelect={() => {
              setHostDevice(d);
              setSheet('host');
            }}
          >
            Edit
          </MenuItem>
        )}
        {bridged && !d.syncPausedAt && <SyncMenuItem deviceId={d.id} name={d.name} onSynced={() => void refetch()} />}
        {d.syncPausedAt && <MenuItem onSelect={() => run(() => resumeSync(d.id), `${d.name} syncing resumed`)}>Resume Syncing</MenuItem>}
        <MenuItem
          danger
          onSelect={() => confirm(`Delete ${d.name} and its history?`) && run(() => api(`/devices/${d.id}`, {method: 'DELETE'}), `${d.name} deleted`)}
        >
          Delete
        </MenuItem>
      </OptionsMenu>
    );
  };
  const syncGovee = async () => {
    await api('/govee/refresh', {method: 'POST'});
    const fresh = homeId ? await fetchDevices(homeId) : null;
    if (!fresh?.govee?.lastError) return;
    void refetch();
    throw new Error(fresh.govee.lastError);
  };
  const goveeMenu = (
    <OptionsMenu label="Govee options">
      <MenuItem onSelect={() => run(syncGovee, 'Govee synced')}>Sync Now</MenuItem>
      <MenuItem onSelect={() => setSheet('govee')}>Replace API Key</MenuItem>
      <MenuSeparator />
      <MenuItem danger onSelect={() => confirm('Disconnect Govee?') && run(() => api('/govee', {method: 'DELETE'}), 'Govee disconnected')}>
        Disconnect Govee
      </MenuItem>
    </OptionsMenu>
  );

  const [expanded, setExpanded] = useState(new Set<string>());
  const toggle = (id: string) =>
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const channel = (p: {d: Device; c: Device['channels'][number]; title?: string; detail?: string; menu?: boolean}) => (
    <ChannelCell
      key={`${p.d.id}:${p.c.channel}`}
      d={p.d}
      c={p.c}
      snakes={data?.snakes ?? []}
      busy={busy}
      title={p.title}
      detail={p.detail}
      menu={p.menu && isOwner ? deviceMenu(p.d) : undefined}
      onAssign={(snakeId, role: SensorRole | null) =>
        run(
          () => assignSensor({deviceId: p.d.id, channel: p.c.channel, snakeIds: snakeId ? [snakeId] : [], role}),
          snakeId ? `Sensor linked to ${data?.snakes.find(s => s.id === snakeId)?.name ?? 'snake'}` : 'Sensor unlinked',
        )
      }
    />
  );

  return (
    <>
      <PageHead title="Settings" sub={current?.name} />

      <AccountSection />

      <ListSection
        collapse="setup-herpstat"
        title={
          <Row gap={8}>
            <DeviceTile kind="herpstat" />
            Herpstat
          </Row>
        }
        foot={<>Units show up here once a bridge finds them. Assign each output to a snake's basking bulb or RHP.</>}
      >
        {herpstats.map(d => (
          <Fragment key={d.id}>
            <DeviceHead
              expanded={expanded.has(d.id)}
              onToggle={() => toggle(d.id)}
              tile={
                <>
                  <DeviceTile kind={d.kind} />
                  <StatusDot corner tone={d.lastError ? 'bad' : online(d) ? 'ok' : 'idle'} />
                </>
              }
              title={d.name}
              detail={
                d.syncPausedAt
                  ? (d.lastError ?? `Sync paused ${ago(d.syncPausedAt)}`)
                  : d.lastSeenAt
                    ? updated(d, hardware(d))
                    : 'Waiting for a bridge to find it'
              }
              badge={d.syncPausedAt ? <Badge tone="bad">Paused</Badge> : undefined}
              menu={isOwner ? deviceMenu(d) : undefined}
            />
            {d.syncPausedAt && isOwner && (
              <Cell action onClick={() => !busy && run(() => resumeSync(d.id), `${d.name} syncing resumed`)}>
                Resume Syncing {d.name}
              </Cell>
            )}
            {expanded.has(d.id) && d.channels.map(c => channel({d, c}))}
          </Fragment>
        ))}
        {!data && <LoadCell what="Herpstats" error={error} onRetry={refetch} />}
        {data && !herpstats.length && <Cell title={<span className="muted">No Herpstats yet. Install a bridge to find them.</span>} />}
      </ListSection>

      {isOwner && <BridgeSection onChange={() => void refetch()} />}

      <ListSection
        collapse="setup-govee"
        title={
          <Row gap={8}>
            <DeviceTile kind="govee" />
            Govee
          </Row>
        }
        foot={
          !data || govee?.configured ? undefined : (
            <>
              Get a key in the Govee Home app under <b>Profile → Settings → Apply for API Key</b>. Assign each sensor to a snake's hot or cold side.
            </>
          )
        }
      >
        {!data ? (
          <LoadCell what="Govee" error={error} onRetry={refetch} />
        ) : govee?.configured ? (
          <>
            <DeviceHead
              expanded={expanded.has(GOVEE_ACCOUNT)}
              onToggle={() => toggle(GOVEE_ACCOUNT)}
              tile={<IconTile color={TILE.govee}>{Icon.cloud()}</IconTile>}
              title={govee.email ?? 'Govee account'}
              detail={govee.lastError ?? `${plural(govees.length, 'sensor')} · synced ${ago(govee.lastSyncAt)}`}
              badge={<Badge tone={govee.lastError ? 'bad' : 'ok'}>{govee.lastError ? 'Error' : 'Connected'}</Badge>}
              menu={isOwner ? goveeMenu : undefined}
            />
            {expanded.has(GOVEE_ACCOUNT) &&
              govees.map(d =>
                channel({
                  d,
                  c: d.channels.find(c => c.channel === GOVEE_CHANNEL) ?? {channel: GOVEE_CHANNEL, label: null, snakeIds: [], role: null},
                  title: d.name,
                  menu: true,
                  detail: d.lastError ?? updated(d, d.model),
                }),
              )}
          </>
        ) : isOwner ? (
          <Cell action onClick={() => setSheet('govee')}>
            Connect Govee Account…
          </Cell>
        ) : (
          <Cell title={<span className="muted">Not connected</span>} />
        )}
      </ListSection>

      <ListSection
        collapse="setup-people"
        title={
          <Row gap={8}>
            <IconTile color={TILE.people}>{Icon.people()}</IconTile>
            People
          </Row>
        }
        foot="Everyone here sees these snakes and sensors. Only owners can change devices."
      >
        {!members && <LoadCell what="people" error={membersError} onRetry={refetchMembers} />}
        {members?.map(m => (
          <Cell
            key={m.id}
            lead={<Avatar name={m.displayName} />}
            title={m.displayName}
            detail={m.email}
            value={<span className="member-role">{m.role}</span>}
            trailing={
              m.role === 'member' &&
              (isOwner || m.id === me?.id) && (
                <OptionsMenu label={`${m.displayName} options`}>
                  <MenuItem danger onSelect={() => void removeMember(m)}>
                    {m.id === me?.id ? 'Leave Collection' : 'Remove from Collection'}
                  </MenuItem>
                </OptionsMenu>
              )
            }
          />
        ))}
        {isOwner && (
          <Cell action onClick={() => setSheet('member')}>
            Add Person…
          </Cell>
        )}
      </ListSection>

      <ListSection
        collapse="setup-collections"
        title={
          <Row gap={8}>
            <IconTile color={TILE.home}>{Icon.house()}</IconTile>
            Collections
          </Row>
        }
      >
        {homes.map(h => (
          <Cell
            key={h.id}
            lead={<CollectionTile icon={h.icon} color={h.color} />}
            title={h.name}
            checked={h.id === homeId}
            onClick={() => selectHome(h.id)}
          />
        ))}
        <Cell action onClick={() => setSheet('home')}>
          New Collection…
        </Cell>
      </ListSection>

      <ListSection>
        <Cell danger style={{justifyContent: 'center'}} onClick={logout}>
          Sign Out
        </Cell>
      </ListSection>

      {activity && (
        <BridgeLogs
          path={`/bridge/devices/${activity.id}/logs`}
          title={`${activity.name} Activity`}
          foot="Newest first. Everything the bridge logged about this Herpstat: failed reads, pauses, recoveries and discovery."
          empty="Nothing logged for this Herpstat yet."
          onClose={() => setActivity(null)}
        />
      )}
      {rawStatus && <RawStatusSheet device={rawStatus} onClose={() => setRawStatus(null)} />}

      <FormSheet
        open={sheet === 'govee'}
        title="Govee"
        onClose={() => setSheet(null)}
        onSubmit={e => {
          const body = {email: formValue(e, 'email'), apiKey: formValue(e, 'apiKey')};
          return submit(() => api('/govee', {method: 'PUT', body}), 'Govee account saved');
        }}
        foot={
          <>
            In the Govee Home app: <b>Profile → Settings → Apply for API Key</b>. Sensors appear here after the first sync.
          </>
        }
      >
        <Cell>
          <input
            key={govee?.email ?? ''}
            name="email"
            type="email"
            required
            placeholder="Govee account email"
            defaultValue={govee?.email ?? ''}
            data-autofocus
          />
        </Cell>
        <Cell>
          <input name="apiKey" type="password" required placeholder="API key" />
        </Cell>
      </FormSheet>

      <FormSheet
        open={sheet === 'host'}
        title={`Edit ${hostDevice?.name ?? 'Herpstat'}`}
        onClose={() => setSheet(null)}
        onSubmit={e => {
          const host = formValue(e, 'host');
          return hostDevice ? submit(() => setHost(hostDevice.id, host), `${hostDevice.name} saved`) : Promise.resolve();
        }}
        foot={
          <>
            The address {hostDevice?.name ?? 'the Herpstat'} has on your network. Find it on the unit under <b>ADMIN</b> or in your router. The bridge
            switches to it right away.
          </>
        }
      >
        <Cell>
          <input
            key={hostDevice?.id ?? ''}
            name="host"
            required
            inputMode="decimal"
            autoComplete="off"
            pattern="^((25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(25[0-5]|2[0-4]\d|1?\d?\d)$"
            title="An IPv4 address like 192.168.1.50"
            placeholder="IP Address"
            defaultValue={hostDevice?.host ?? ''}
            data-autofocus
          />
        </Cell>
      </FormSheet>

      <FormSheet
        open={sheet === 'member'}
        title="Add Person"
        onClose={() => setSheet(null)}
        onSubmit={async e => {
          const email = formValue(e, 'email');
          await api(`/homes/${homeId}/members`, {body: {email}});
          toastDone(`${email} added`);
          void refetchMembers();
          setSheet(null);
        }}
        foot="They need a MySnakes account first. Use the email they sign in with."
      >
        <Cell>
          <input name="email" type="email" required maxLength={254} placeholder="Email" autoCapitalize="off" autoComplete="off" data-autofocus />
        </Cell>
      </FormSheet>

      <FormSheet
        open={sheet === 'home'}
        title="New Collection"
        onClose={() => setSheet(null)}
        onSubmit={async e => {
          const name = formValue(e, 'name');
          const h = await api<{id: string}>('/homes', {body: {name}});
          toastDone(`${name} created`);
          await refetchHomes();
          selectHome(h.id);
          setSheet(null);
        }}
        foot="Use a separate collection for another location, like a breeding room."
      >
        <Cell>
          <input name="name" required placeholder="Name" data-autofocus />
        </Cell>
      </FormSheet>
    </>
  );
}
