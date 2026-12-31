import {Cell, Icon} from '@ex-operato/design-kit';
import type {Dispatch, SetStateAction} from 'react';
import {findSpecies, levelsFor, speciesLevels, withLevel, type Level, type LevelOverrides} from '@snake/shared';

interface LevelField {
  key: Level;
  label: string;
  unit: '°F' | '%';
}

const LEVEL_GROUPS: {title: string; foot: string; fields: LevelField[]}[] = [
  {
    title: 'Alert ranges',
    foot: "You'll get an alert when the warm or cold side's temperature goes outside these. Humidity only changes color in the app.",
    fields: [
      {key: 'minTempF', label: 'Min temperature', unit: '°F'},
      {key: 'maxTempF', label: 'Max temperature', unit: '°F'},
      {key: 'minHumidity', label: 'Min humidity', unit: '%'},
      {key: 'maxHumidity', label: 'Max humidity', unit: '%'},
    ],
  },
  {
    title: 'Herpstat program',
    foot: "For reference when you program the Herpstat. Changing these doesn't change the device.",
    fields: [
      {key: 'baskDay', label: 'Basking day', unit: '°F'},
      {key: 'baskNight', label: 'Basking night', unit: '°F'},
      {key: 'rhpDay', label: 'RHP day', unit: '°F'},
      {key: 'rhpNight', label: 'RHP night', unit: '°F'},
      {key: 'lowAlarm', label: 'Low alarm', unit: '°F'},
      {key: 'highAlarm', label: 'High alarm', unit: '°F'},
    ],
  },
];

function LevelInput(p: {label: string; unit: '°F' | '%'; value: number | null; fallback: number | null; onInput: (v: number | null) => void}) {
  const temp = p.unit === '°F';
  return (
    <Cell
      title={p.label}
      detail={p.fallback != null && p.value !== p.fallback ? `Default ${p.fallback}${p.unit}` : undefined}
      trailing={
        <label className="unit-field">
          <input
            className="narrow"
            aria-label={`${p.label} (${p.unit})`}
            type="number"
            step={temp ? '0.1' : '1'}
            inputMode={temp ? 'decimal' : 'numeric'}
            placeholder="Off"
            value={p.value ?? ''}
            onChange={e => {
              const v = e.currentTarget.value;
              p.onInput(v === '' ? null : Number(v));
            }}
          />
          <span aria-hidden="true">{p.unit}</span>
        </label>
      }
    />
  );
}

export function LevelSections(p: {
  species: string;
  overrides: LevelOverrides;
  isOpen: (title: string) => boolean;
  onToggle: (title: string, open: boolean) => void;
  onChange: Dispatch<SetStateAction<LevelOverrides>>;
}) {
  const levels = levelsFor(p.overrides, p.species);
  const defaults = speciesLevels(p.species);
  const preset = findSpecies(p.species);
  const reset = (keys: Level[]) => p.onChange(o => keys.reduce((x, k) => withLevel(x, k, defaults[k], p.species), o));
  return (
    <>
      {LEVEL_GROUPS.map(g => (
        <details key={g.title} className="dk-list-section" open={p.isOpen(g.title)} onToggle={e => p.onToggle(g.title, e.currentTarget.open)}>
          <summary className="dk-list-title">
            <span className="dk-list-title-text">{g.title}</span>
            {Icon.chevron()}
          </summary>
          <div className="dk-group">
            {g.fields.map(f => (
              <LevelInput
                key={f.key}
                label={f.label}
                unit={f.unit}
                value={levels[f.key]}
                fallback={defaults[f.key]}
                onInput={v => p.onChange(o => withLevel(o, f.key, v, p.species))}
              />
            ))}
          </div>
          <p className="dk-list-foot">
            {g.foot}
            {preset && g.fields.some(f => levels[f.key] !== defaults[f.key]) && (
              <>
                {' '}
                <button type="button" className="link" onClick={() => reset(g.fields.map(f => f.key))}>
                  Reset to {preset.name} defaults
                </button>
              </>
            )}
          </p>
        </details>
      ))}
    </>
  );
}
