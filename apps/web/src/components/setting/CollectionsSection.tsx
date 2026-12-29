import {useState} from 'react';
import {sdk} from '../../lib/client';
import {SettingSection} from './SettingSection';
import {CollectionTile, TILE} from '../../lib/icons';
import {FormSheet, toastDone} from '../../lib/toast';
import {Cell, formValue, Icon} from '@ex-operato/design-kit';
import {refetchHomes, selectHome, useHome} from '../../lib/home';

export function CollectionsSection() {
  const {homes, homeId} = useHome();
  const [adding, setAdding] = useState(false);
  return (
    <>
      <FormSheet
        open={adding}
        title="New Collection"
        onClose={() => setAdding(false)}
        onSubmit={async e => {
          const name = formValue(e, 'name');
          const h = await sdk.homes.create({name});
          toastDone(`${name} created`);
          await refetchHomes();
          selectHome(h.id);
          setAdding(false);
        }}
        foot="Use a separate collection for another location, like a breeding room."
      >
        <Cell>
          <input name="name" required placeholder="Name" data-autofocus />
        </Cell>
      </FormSheet>

      <SettingSection title="Collections" icon={Icon.house()} color={TILE.home}>
        {homes.map(h => (
          <Cell
            key={h.id}
            lead={<CollectionTile icon={h.icon} color={h.color} />}
            title={h.name}
            checked={h.id === homeId}
            onClick={() => selectHome(h.id)}
          />
        ))}
        <Cell action onClick={() => setAdding(true)}>
          New Collection…
        </Cell>
      </SettingSection>
    </>
  );
}
