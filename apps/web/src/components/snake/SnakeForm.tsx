import {DateCell} from './DateCell';
import {sdk} from '../../lib/client';
import {currentHomeId} from '../../lib/home';
import {SnakePicPicker} from './SnakePicPicker';
import {ConfirmAlert} from '../../lib/ConfirmAlert';
import {useEffect, useState, type FormEvent} from 'react';
import {toastDone, toastError, useAction} from '../../lib/toast';
import {Button, Cell, Icon, ListSection, Segmented} from '@ex-operato/design-kit';
import {
  findSpecies,
  levelOverrides,
  levelsFor,
  SPECIES,
  speciesLevels,
  type Gender,
  type Level,
  withLevel,
  type Snake,
  type UpsertSnakeInput,
} from '@snake/shared';

const OTHER = '__other';
const GENDERS = [
  {value: 'male', label: 'Male'},
  {value: 'female', label: 'Female'},
] as const satisfies readonly {value: Gender; label: string}[];

interface LevelField {
  key: Level;
  label: string;
  unit: '°F' | '%';
}

const LEVEL_GROUPS: {title: string; foot: string; fields: LevelField[]}[] = [
  {
    title: 'Alert ranges',
    foot: "You'll get an alert when the ambient average goes outside these.",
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

const LEVEL_PAIRS: {lo: Level; hi: Level; label: string}[] = [
  {lo: 'minTempF', hi: 'maxTempF', label: 'Min temperature must be below max temperature'},
  {lo: 'minHumidity', hi: 'maxHumidity', label: 'Min humidity must be below max humidity'},
  {lo: 'lowAlarm', hi: 'highAlarm', label: 'Low alarm must be below high alarm'},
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

export function SnakeForm(p: {snake?: Snake; onDone: (deleted?: boolean) => void; onDirty?: (dirty: boolean) => void}) {
  const {snake, onDirty} = p;
  const [species, setSpecies] = useState(snake?.species ?? '');
  const [name, setName] = useState(snake?.name ?? '');
  const [gender, setGender] = useState<Gender | null>(snake?.gender ?? null);
  const [birthday, setBirthday] = useState(snake?.hatchDate ?? '');
  const [overrides, setOverrides] = useState(() => levelOverrides(snake));
  const levels = levelsFor(overrides, species.trim());
  const defaults = speciesLevels(species.trim());
  const setLevel = (k: Level) => (v: number | null) => setOverrides(o => withLevel(o, k, v, species.trim()));
  const resetLevels = (keys: Level[]) => setOverrides(o => keys.reduce((x, k) => withLevel(x, k, defaults[k], species.trim()), o));
  const [custom, setCustom] = useState(!!snake?.species && !findSpecies(snake.species));
  const [pic, setPic] = useState<Pick<Snake, 'photo' | 'avatar'>>({photo: snake?.photo ?? null, avatar: snake?.avatar ?? null});
  const [deleting, setDeleting] = useState(false);
  const {busy, run} = useAction();
  const preset = findSpecies(species.trim());

  const current = JSON.stringify([name, species, gender, birthday, overrides, pic]);
  const [initial, setInitial] = useState(current);
  const dirty = current !== initial;
  useEffect(() => onDirty?.(dirty), [onDirty, dirty]);

  const pickSpecies = (v: string) => {
    if (v === OTHER) {
      setCustom(true);
      setSpecies('');
      return;
    }
    setCustom(false);
    setSpecies(v);
  };

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!name.trim()) return toastError('Enter a name');
    const crossed = LEVEL_PAIRS.find(({lo, hi}) => levels[lo] != null && levels[hi] != null && levels[lo] >= levels[hi]);
    if (crossed) {
      toastError(crossed.label);
      return;
    }
    const body: UpsertSnakeInput = {
      name: name.trim(),
      species: species.trim() || null,
      gender,
      hatchDate: birthday || null,
      ...pic,
      ...overrides,
    };
    void run(async () => {
      if (snake) await sdk.snakes.update(snake.id, body);
      else await sdk.homes.createSnake(currentHomeId(), body);
      toastDone(snake ? `${body.name} saved` : `${body.name} added`);
      setInitial(current);
      p.onDone();
    });
  }

  function remove() {
    if (!snake) return;
    void run(async () => {
      await sdk.snakes.remove(snake.id);
      toastDone(`${snake.name} deleted`);
      p.onDone(true);
    });
  }

  return (
    <form className="snake-form" onSubmit={save}>
      <SnakePicPicker s={{name, species, ...pic}} onChange={setPic} />
      <ListSection foot="Birthday sets how often to feed. An estimate is fine.">
        <Cell
          title="Name"
          trailing={
            <input
              className="text-value"
              name="name"
              aria-label="Name"
              required
              placeholder="Required"
              value={name}
              data-autofocus={!snake || undefined}
              onChange={e => setName(e.currentTarget.value)}
            />
          }
        />
        <Cell
          title="Species"
          trailing={
            <select
              aria-label="Species"
              className={custom || species ? 'chosen' : undefined}
              value={custom ? OTHER : species}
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
                value={species}
                onChange={e => setSpecies(e.currentTarget.value)}
              />
            }
          />
        )}
        <DateCell title="Birthday" clearable value={birthday} onChange={setBirthday} />
        <Cell
          title="Gender"
          trailing={<Segmented<Gender | ''> label="Gender" value={gender ?? ''} options={GENDERS} onChange={v => setGender(v || null)} />}
        />
      </ListSection>

      {LEVEL_GROUPS.map(g => (
        <details key={g.title} name="snake-levels" className="dk-list-section">
          <summary className="dk-list-title">
            <span className="dk-list-title-text">{g.title}</span>
            {Icon.chevron()}
          </summary>
          <div className="dk-group">
            {g.fields.map(f => (
              <LevelInput key={f.key} label={f.label} unit={f.unit} value={levels[f.key]} fallback={defaults[f.key]} onInput={setLevel(f.key)} />
            ))}
          </div>
          <p className="dk-list-foot">
            {g.foot}
            {preset && g.fields.some(f => levels[f.key] !== defaults[f.key]) && (
              <>
                {' '}
                <button type="button" className="link" onClick={() => resetLevels(g.fields.map(f => f.key))}>
                  Reset to {preset.name} defaults
                </button>
              </>
            )}
          </p>
        </details>
      ))}

      <div className="form-actions">
        <Button type="submit" block disabled={busy || (!!snake && !dirty)}>
          {snake ? 'Save' : 'Add Snake'}
        </Button>
        {snake && (
          <Button variant="danger" block disabled={busy} onClick={() => setDeleting(true)}>
            Delete Snake
          </Button>
        )}
      </div>
      {snake && (
        <ConfirmAlert
          open={deleting}
          message={`Delete ${snake.name} and its history? This can't be undone.`}
          action="Delete"
          onConfirm={remove}
          onClose={() => setDeleting(false)}
        />
      )}
    </form>
  );
}
