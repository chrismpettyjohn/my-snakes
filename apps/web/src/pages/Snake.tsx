import {useLocation} from 'wouter';
import {SnakePic} from '../lib/art';
import {sdk, useRealtime} from '../lib/client';
import {useLayoutEffect, useState} from 'react';
import {ZoneList} from '../components/snake/Zones';
import {Climate} from '../components/snake/Climate';
import {Feeding} from '../components/snake/Feeding';
import {PageBar} from '../components/snake/PageBar';
import {ZonePicker} from '../components/snake/ZonePicker';
import type {LogEventType, SensorRole} from '@snake/shared';
import {LevelDetails} from '../components/snake/LevelDetails';
import {ActivityLog, AddActivityForm, ADD_ACTIVITY_FORM} from '../components/snake/ActivityLog';
import {AccordionGroup, Alert, Icon, ListSection, Sheet, SheetHero, useResource, LoadError} from '@ex-operato/design-kit';

async function load(id: string) {
  const snake = await sdk.snakes.get(id);
  const status = (await sdk.homes.status(snake.homeId)).find(s => s.id === id);
  if (!status) throw new Error("Couldn't load this snake");
  return {snake, status};
}

export default function SnakePage(p: {id: string}) {
  const {data, error, loading, refetch} = useResource(p.id, load);
  const [adding, setAdding] = useState<{day: Date; type?: LogEventType} | null>(null);
  const [logged, setLogged] = useState<{day?: Date; count: number}>({count: 0});
  const [role, setRole] = useState<SensorRole | null>(null);
  const [, nav] = useLocation();
  const refresh = () => void refetch();
  useRealtime('status', e => {
    if (e.type === 'ready' || e.homeId === data?.snake.homeId) refresh();
  });
  useLayoutEffect(() => {
    window.scrollTo({top: 0, behavior: 'instant'});
  }, []);

  if (!data)
    return error ? (
      <LoadError title="Couldn't load this snake" busy={loading} onRetry={refetch}>
        <a href="/dashboard">Back to snakes</a>
      </LoadError>
    ) : null;
  const {snake, status: s} = data;
  const edit = `/snakes/${s.id}/edit`;

  return (
    <>
      <PageBar back={`/dashboard?snake=${s.id}`} backLabel="Back to snakes">
        <a className="page-bar-action" href={edit}>
          Edit
        </a>
      </PageBar>
      <SheetHero art={<SnakePic s={s} size={88} sad={s.alerts.length > 0} className="hero-avatar" />} title={s.name} sub={s.species}>
        {s.alerts.length > 0 && (
          <div className="dk-alerts hero-alerts" role="alert">
            {s.alerts.map(a => (
              <Alert key={a} icon={Icon.alert()}>
                {a}
              </Alert>
            ))}
          </div>
        )}
      </SheetHero>
      <AccordionGroup>
        <ListSection>
          <ZoneList s={s} snake={snake} onPick={setRole} />
        </ListSection>
        <Feeding s={s} onWeigh={() => setAdding({day: new Date(), type: 'weight'})} onEdit={() => nav(edit)} />
        {Object.keys(s.zones).length > 0 && <Climate snakeId={s.id} species={s.species} snake={snake} zones={s.zones} openFirst={false} />}
        <ActivityLog key={logged.count} snakeId={s.id} initialDay={logged.day} onAdd={day => setAdding({day})} onChange={refresh} />
        <LevelDetails snake={snake} species={s.species} />
      </AccordionGroup>

      <Sheet
        open={!!adding}
        onClose={() => setAdding(null)}
        title={adding?.type === 'weight' ? 'Weight' : 'Add Activity'}
        done={
          <button type="submit" form={ADD_ACTIVITY_FORM}>
            Add
          </button>
        }
      >
        {adding && (
          <AddActivityForm
            {...adding}
            snakeId={s.id}
            snakeName={s.name}
            onAdded={at => {
              setLogged(l => ({day: adding.type ? undefined : at, count: l.count + 1}));
              setAdding(null);
              refresh();
            }}
          />
        )}
      </Sheet>
      <ZonePicker pick={role && {s, role, homeId: snake.homeId, snake}} onClose={() => setRole(null)} onChange={refresh} />
    </>
  );
}
