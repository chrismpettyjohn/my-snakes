import {useState} from 'react';
import {Cell} from '@ex-operato/design-kit';
import {findSpecies, SPECIES} from '@snake/shared';

const OTHER = '__other';

export function SpeciesCells(p: {species: string; onChange: (species: string) => void}) {
  const [custom, setCustom] = useState(!!p.species && !findSpecies(p.species));

  const pickSpecies = (v: string) => {
    if (v === OTHER) {
      setCustom(true);
      p.onChange('');
      return;
    }
    setCustom(false);
    p.onChange(v);
  };

  return (
    <>
      <Cell
        title="Species"
        trailing={
          <select
            aria-label="Species"
            className={custom || p.species ? 'chosen' : undefined}
            value={custom ? OTHER : p.species}
            onChange={e => pickSpecies(e.currentTarget.value)}
          >
            <option value="">Not set</option>
            {SPECIES.map(sp => (
              <option key={sp.name} value={sp.name}>
                {sp.name}
              </option>
            ))}
            <option value={OTHER}>Other…</option>
          </select>
        }
      />
      {custom && (
        <Cell
          title="Species Name"
          trailing={
            <input
              className="text-value"
              aria-label="Species name"
              placeholder="Not set"
              value={p.species}
              onChange={e => p.onChange(e.currentTarget.value)}
            />
          }
        />
      )}
    </>
  );
}
