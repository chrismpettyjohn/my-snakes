import {Climate} from './Climate';
import {sdk} from '../../lib/client';
import {useHome} from '../../lib/home';
import {plural} from '../../lib/format';
import {Fragment, useState} from 'react';
import {LoadCell} from '../../lib/LoadError';
import {toastDone, useAction} from '../../lib/toast';
import {DeviceTile, ZONE_GLYPH} from '../../lib/icons';
import {Accordion, AccordionGroup, Cell, Icon, ListSection, Sheet, SheetHero, useResource, vars} from '@ex-operato/design-kit';
import {ROLE_KIND, ROLE_LABEL, type Device, type DeviceChannel, type SensorRole, type Snake, type SnakeStatus} from '@snake/shared';

export type ZonePick = {s: SnakeStatus; role: SensorRole; homeId?: string; snake?: Snake};

export function ZonePicker(p: {pick: ZonePick | null; onClose: () => void; onChange: () => void}) {
  const current = useHome().homeId;
  const pickHome = p.pick ? (p.pick.homeId ?? current) : null;
  const data = useResource(pickHome && p.pick ? {homeId: pickHome, snakeId: p.pick.s.id, role: p.pick.role} : null, ({homeId}) =>
    sdk.homes.devices(homeId),
  );
  const {busy, run} = useAction();

  const kind = p.pick ? ROLE_KIND[p.pick.role] : undefined;
  const devices = (data.data?.devices ?? []).filter(d => d.kind === kind && d.channels.length);
  const chans = devices.flatMap(d => d.channels.map(c => ({d, c})));
  const isCurrent = (c: DeviceChannel) => !!p.pick && c.snakeIds.includes(p.pick.s.id) && c.role === p.pick.role;
  const linked = chans.some(({c}) => isCurrent(c));
  const herp = kind === 'herpstat';
  const sharedWith = (c: DeviceChannel) => {
    const others = c.snakeIds.filter(id => id !== p.pick?.s.id).length;
    return others ? `Also used by ${plural(others, 'other snake')}` : undefined;
  };
  const [showAll, setShowAll] = useState(false);
  const [pickedFor, setPickedFor] = useState(p.pick);
  if (pickedFor !== p.pick) {
    setPickedFor(p.pick);
    if (p.pick) setShowAll(false);
  }
  const visible = (c: DeviceChannel) => showAll || isCurrent(c) || !sharedWith(c);
  type Chan = {d: Device; c: DeviceChannel};
  const more = (cs: Chan[]) => {
    const hidden = cs.filter(({c}) => !visible(c)).length;
    return (
      (showAll || hidden > 0) && (
        <Cell className="acc-more" onClick={() => setShowAll(!showAll)} title={showAll ? 'Hide assigned' : `Show assigned (${hidden})`} />
      )
    );
  };
  const group = (key: string, kind: Device['kind'], name: string, cs: Chan[], title: (x: Chan) => string) => {
    const hit = cs.find(({c}) => isCurrent(c));
    return (
      <Accordion
        key={key}
        label={
          <span className="acc-lead">
            <DeviceTile kind={kind} />
            {name}
          </span>
        }
        value={hit && title(hit)}
      >
        {cs
          .filter(({c}) => visible(c))
          .map(({d, c}) => (
            <Fragment key={`${d.id}:${c.channel}`}>{row(d, c, title({d, c}))}</Fragment>
          ))}
        {more(cs)}
      </Accordion>
    );
  };
  const assign = (d: Device, c: DeviceChannel, snakeIds: string[], role: SensorRole | null) =>
    sdk.devices.assignSensor({deviceId: d.id, channel: c.channel, snakeIds, role: snakeIds.length ? role : null});

  const choose = (target: {d: Device; c: DeviceChannel} | null) =>
    run(async () => {
      const {s, role} = p.pick!;
      const taken = target && target.c.role !== role && sharedWith(target.c);
      if (taken && !confirm(`${taken} as ${target.c.role ? ROLE_LABEL[target.c.role] : 'another zone'}. Using it here unlinks it there. Continue?`))
        return;
      try {
        if (target && !isCurrent(target.c)) {
          const {d, c} = target;
          await assign(d, c, c.role === role ? [...new Set([...c.snakeIds, s.id])] : [s.id], role);
        }
        for (const {d, c} of chans) {
          if (isCurrent(c) && c !== target?.c)
            await assign(
              d,
              c,
              c.snakeIds.filter(id => id !== s.id),
              c.role,
            );
        }
      } catch (e) {
        void data.refetch();
        p.onChange();
        throw e;
      }
      if (!target) toastDone(`${ROLE_LABEL[role]} sensor unlinked from ${s.name}`);
      else if (!isCurrent(target.c)) toastDone(`${ROLE_LABEL[role]} sensor linked to ${s.name}`);
      p.onChange();
      p.onClose();
    });

  const row = (d: Device, c: DeviceChannel, title: string) => (
    <Cell
      className={isCurrent(c) ? 'on' : undefined}
      disabled={busy}
      onClick={() => void choose({d, c})}
      style={vars({'--c': `var(--zone-${p.pick!.role})`})}
      lead={<span className="chan-ic">{herp ? Icon.plug() : Icon.droplet()}</span>}
      title={title}
      detail={sharedWith(c)}
      checked={isCurrent(c)}
    />
  );

  const pk = p.pick;
  return (
    <Sheet open={!!pk} onClose={p.onClose} title="Sensor">
      {pk && (
        <div>
          <SheetHero
            art={
              <span className="pick-ic" style={vars({'--c': `var(--zone-${pk.role})`})}>
                {ZONE_GLYPH[pk.role]()}
              </span>
            }
            title={ROLE_LABEL[pk.role]}
            sub={
              <>
                {pk.s.name}
                {devices.length > 0 && <> · {herp ? 'Choose a Herpstat output' : 'Choose a Govee sensor'}</>}
              </>
            }
          />

          {pk.s.zones[pk.role] && <Climate snakeId={pk.s.id} species={pk.s.species} snake={pk.snake} zones={pk.s.zones} roles={[pk.role]} />}

          {!data.data && (
            <ListSection>
              <LoadCell what="sensors" error={data.error} onRetry={data.refetch} />
            </ListSection>
          )}

          {devices.length > 0 && (
            <AccordionGroup>
              <ListSection>
                {herp
                  ? devices.map(d =>
                      group(
                        d.id,
                        d.kind,
                        d.name,
                        d.channels.map(c => ({d, c})),
                        ({c}) => c.label ?? c.channel,
                      ),
                    )
                  : group('govee', 'govee', 'Govee', chans, ({d}) => d.name)}
              </ListSection>
            </AccordionGroup>
          )}

          <ListSection
            foot={
              <>
                Add or rename devices in{' '}
                <a href="/settings" onClick={p.onClose}>
                  Settings
                </a>
                .
              </>
            }
          >
            {linked && (
              <Cell danger disabled={busy} onClick={() => void choose(null)}>
                Unlink sensor
              </Cell>
            )}
          </ListSection>
        </div>
      )}
    </Sheet>
  );
}
