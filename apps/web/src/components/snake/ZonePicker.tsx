import {A} from '@solidjs/router';
import {Climate} from './Climate';
import {homeId} from '../../lib/home';
import {plural} from '../../lib/format';
import {DeviceTile, ZONE_GLYPH} from '../../lib/icons';
import {assignSensor, fetchDevices} from '../../lib/device';
import {createEffect, createResource, createSignal, For, Show} from 'solid-js';
import {Accordion, AccordionGroup, Cell, createAction, Icon, ListSection, Sheet, SheetHero} from '@ex-operato/design-kit';
import {ROLE_KIND, ROLE_LABEL, type Device, type DeviceChannel, type SensorRole, type Snake, type SnakeStatus} from '@snake/shared';

export type ZonePick = {s: SnakeStatus; role: SensorRole; homeId?: string; snake?: Snake};

export function ZonePicker(p: {pick: ZonePick | null; onClose: () => void; onChange: () => void}) {
  const [data] = createResource(
    () => p.pick && {id: p.pick.homeId ?? homeId(), pick: p.pick},
    ({id}) => fetchDevices(id!),
  );
  const {busy, error, setError, run} = createAction();

  const kind = () => (p.pick ? ROLE_KIND[p.pick.role] : undefined);
  const devices = () => (data()?.devices ?? []).filter(d => d.kind === kind() && d.channels.length);
  const chans = () => devices().flatMap(d => d.channels.map(c => ({d, c})));
  const isCurrent = (c: DeviceChannel) => !!p.pick && c.snakeIds.includes(p.pick.s.id) && c.role === p.pick.role;
  const linked = () => chans().some(({c}) => isCurrent(c));
  const herp = () => kind() === 'herpstat';
  const sharedWith = (c: DeviceChannel) => {
    const others = c.snakeIds.filter(id => id !== p.pick?.s.id).length;
    return others ? `Also used by ${plural(others, 'other snake')}` : undefined;
  };
  const [showAll, setShowAll] = createSignal(false);
  createEffect(() => {
    if (p.pick) setShowAll(false);
  });
  const visible = (c: DeviceChannel) => showAll() || isCurrent(c) || !sharedWith(c);
  type Chan = {d: Device; c: DeviceChannel};
  const more = (cs: Chan[]) => {
    const hidden = () => cs.filter(({c}) => !visible(c)).length;
    return (
      <Show when={showAll() || hidden()}>
        <Cell class="acc-more" onClick={() => setShowAll(!showAll())} title={showAll() ? 'Hide assigned' : `Show assigned (${hidden()})`} />
      </Show>
    );
  };
  const group = (kind: Device['kind'], name: string, cs: Chan[], title: (x: Chan) => string) => (
    <Accordion
      label={
        <span class="acc-lead">
          <DeviceTile kind={kind} />
          {name}
        </span>
      }
      value={<Show when={cs.find(({c}) => isCurrent(c))}>{hit => title(hit())}</Show>}
    >
      <For each={cs.filter(({c}) => visible(c))}>{({d, c}) => row(d, c, title({d, c}))}</For>
      {more(cs)}
    </Accordion>
  );
  const assign = (d: Device, c: DeviceChannel, snakeIds: string[], role: SensorRole | null) =>
    assignSensor({deviceId: d.id, channel: c.channel, snakeIds, role: snakeIds.length ? role : null});

  const choose = (target: {d: Device; c: DeviceChannel} | null) =>
    run(async () => {
      const {s, role} = p.pick!;
      for (const {d, c} of chans()) {
        if (isCurrent(c) && c !== target?.c)
          await assign(
            d,
            c,
            c.snakeIds.filter(id => id !== s.id),
            c.role,
          );
      }
      if (target && !isCurrent(target.c)) {
        const {d, c} = target;
        await assign(d, c, c.role === role ? [...new Set([...c.snakeIds, s.id])] : [s.id], role);
      }
      p.onChange();
      p.onClose();
    });

  const row = (d: Device, c: DeviceChannel, title: string) => (
    <Cell
      class={isCurrent(c) ? 'on' : undefined}
      disabled={busy()}
      onClick={() => choose({d, c})}
      style={{'--c': `var(--zone-${p.pick!.role})`}}
      lead={<span class="chan-ic">{herp() ? Icon.plug() : Icon.droplet()}</span>}
      title={title}
      detail={sharedWith(c)}
      checked={isCurrent(c)}
    />
  );

  return (
    <Sheet
      open={!!p.pick}
      onClose={() => {
        setError('');
        p.onClose();
      }}
      title="Sensor"
    >
      <Show when={p.pick}>
        {pk => (
          <div>
            <SheetHero
              art={
                <span class="pick-ic" style={{'--c': `var(--zone-${pk().role})`}}>
                  {ZONE_GLYPH[pk().role]()}
                </span>
              }
              title={ROLE_LABEL[pk().role]}
              sub={
                <>
                  {pk().s.name}
                  <Show when={devices().length}> · {herp() ? 'Choose a Herpstat output' : 'Choose a Govee sensor'}</Show>
                </>
              }
            />

            <Show when={pk().s.zones[pk().role]}>
              <Climate snakeId={pk().s.id} species={pk().s.species} snake={pk().snake} roles={[pk().role]} />
            </Show>

            <Show when={devices().length}>
              <AccordionGroup>
                <ListSection>
                  <Show when={herp()} fallback={group('govee', 'Govee', chans(), ({d}) => d.name)}>
                    <For each={devices()}>
                      {d =>
                        group(
                          d.kind,
                          d.name,
                          d.channels.map(c => ({d, c})),
                          ({c}) => c.label ?? c.channel,
                        )
                      }
                    </For>
                  </Show>
                </ListSection>
              </AccordionGroup>
            </Show>

            <ListSection
              foot={
                error() ? (
                  <span class="dk-error">{error()}</span>
                ) : (
                  <>
                    Add or rename devices in{' '}
                    <A href="/settings" onClick={p.onClose}>
                      Settings
                    </A>
                    .
                  </>
                )
              }
            >
              <Show when={linked()}>
                <Cell danger disabled={busy()} onClick={() => choose(null)}>
                  Unlink sensor
                </Cell>
              </Show>
            </ListSection>
          </div>
        )}
      </Show>
    </Sheet>
  );
}
