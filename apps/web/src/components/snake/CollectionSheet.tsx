import {useMemo} from 'react';
import {sdk} from '../../lib/client';
import {SnakePic} from '../../lib/art';
import {plural} from '../../lib/format';
import {refetchHomes, useHome} from '../../lib/home';
import {CollectionActivity} from './CollectionActivity';
import {CollectionIconPicker} from './CollectionIconPicker';
import {FormSheet, toastDone, toastError} from '../../lib/toast';
import {CollectionColor, CollectionIcon, type Snake} from '@snake/shared';
import {Cell, confirmAction, formValue, ListSection} from '@ex-operato/design-kit';

export function CollectionSheet(p: {open: boolean; snakes: Snake[]; onClose: () => void; onMoved: () => void; onLogChange: () => void}) {
  const {homes, homeId, current, isOwner} = useHome();
  const names = useMemo(() => new Map(p.snakes.map(a => [a.id, a.name])), [p.snakes]);
  const otherHomes = homes.filter(h => h.id !== homeId);
  async function move(snake: Snake, toId: string) {
    const to = otherHomes.find(h => h.id === toId);
    if (!to || !(await confirmAction({message: `Move ${snake.name} to ${to.name}?`, action: 'Move', danger: false}))) return false;
    await sdk.snakes.move(snake.id, {homeId: to.id});
    toastDone(`${snake.name} moved to ${to.name}`);
    p.onMoved();
    return true;
  }

  return (
    <FormSheet
      open={p.open}
      title="Collection"
      onClose={p.onClose}
      onSubmit={async e => {
        if (!isOwner || !homeId) return p.onClose();
        await sdk.homes.update(homeId, {
          name: formValue(e, 'name'),
          icon: CollectionIcon.parse(formValue(e, 'icon')),
          color: CollectionColor.parse(formValue(e, 'color')),
        });
        toastDone('Collection saved');
        await refetchHomes();
        p.onClose();
      }}
      after={
        <>
          {p.open && homeId && <CollectionActivity homeId={homeId} names={names} onChange={p.onLogChange} />}
          <ListSection
            title={plural(p.snakes.length, 'Snake')}
            foot={otherHomes.length ? undefined : 'Create another collection in Settings to move snakes between them.'}
          >
            {p.snakes.length ? (
              p.snakes.map(sn => (
                <Cell key={sn.id} lead={<SnakePic s={sn} size={32} />} title={sn.name} detail={sn.species || 'Species not set'}>
                  {otherHomes.length > 0 && (
                    <select
                      aria-label={`Move ${sn.name} to another collection`}
                      defaultValue=""
                      onChange={e => {
                        const el = e.currentTarget;
                        move(sn, el.value).then(
                          ok => {
                            if (!ok) el.value = '';
                          },
                          (err: unknown) => {
                            el.value = '';
                            toastError(err);
                          },
                        );
                      }}
                    >
                      <option value="">Move to…</option>
                      {otherHomes.map(h => (
                        <option key={h.id} value={h.id}>
                          {h.name}
                        </option>
                      ))}
                    </select>
                  )}
                </Cell>
              ))
            ) : (
              <Cell title={<span className="dk-quiet">No snakes yet</span>} />
            )}
          </ListSection>
        </>
      }
    >
      <CollectionIconPicker
        key={`${current?.icon}|${current?.color}`}
        readOnly={!isOwner}
        name={current?.name}
        icon={current?.icon}
        color={current?.color}
      />
    </FormSheet>
  );
}
