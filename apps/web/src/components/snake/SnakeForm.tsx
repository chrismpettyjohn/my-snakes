import {api} from '../../lib/client';
import {homeId} from '../../lib/home';
import {DateInput} from './DateInput';
import {SnakePic} from '../../lib/art';
import {toThumb} from '../../lib/image';
import {toLocalInput} from '../../lib/date';
import {useState, type FormEvent} from 'react';
import {toastError, useAction} from '../../lib/toast';
import {Button, Cell, formValue, Icon, ListSection, Segmented} from '@ex-operato/design-kit';
import {
  findSpecies,
  levelOverrides,
  levelsFor,
  SPECIES,
  speciesLevels,
  type Sex,
  type Level,
  withLevel,
  type Snake,
  type UpsertSnakeInput,
} from '@snake/shared';

const OTHER = '__other';
const SEXES = [
  {value: 'unknown', label: 'Unknown'},
  {value: 'male', label: 'Male'},
  {value: 'female', label: 'Female'},
] as const satisfies readonly {value: Sex; label: string}[];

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

export function SnakeForm(p: {snake?: Snake; onDone: (deleted?: boolean) => void}) {
  const a = p.snake;
  const [species, setSpecies] = useState(a?.species ?? '');
  const [name, setName] = useState(a?.name ?? '');
  const [morph, setMorph] = useState(a?.morph ?? findSpecies(a?.species)?.morphs[0] ?? '');
  const morphs = findSpecies(species)?.morphs ?? [];
  const [sex, setSex] = useState<Sex>(a?.sex ?? 'unknown');
  const [overrides, setOverrides] = useState(() => levelOverrides(a));
  const levels = levelsFor(overrides, species.trim());
  const defaults = speciesLevels(species.trim());
  const setLevel = (k: Level) => (v: number | null) => setOverrides(o => withLevel(o, k, v, species.trim()));
  const resetLevels = (keys: Level[]) => setOverrides(o => keys.reduce((x, k) => withLevel(x, k, defaults[k], species.trim()), o));
  const [custom, setCustom] = useState(!!a?.species && !findSpecies(a.species));
  const [photo, setPhoto] = useState<string | null>(a?.photo ?? null);
  const {busy, run} = useAction();
  const preset = findSpecies(species);

  const pickSpecies = (v: string) => {
    if (v === OTHER) {
      setCustom(true);
      setSpecies('');
      return;
    }
    setCustom(false);
    setSpecies(v);
    setMorph(findSpecies(v)?.morphs[0] ?? '');
  };

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const crossed = LEVEL_PAIRS.find(({lo, hi}) => levels[lo] != null && levels[hi] != null && levels[lo] >= levels[hi]);
    if (crossed) {
      toastError(crossed.label);
      return;
    }
    const opt = (k: string) => formValue(e, k) || undefined;
    const body: UpsertSnakeInput = {
      name: formValue(e, 'name'),
      species: species.trim() || undefined,
      morph: morph.trim() || undefined,
      sex,
      hatchDate: opt('hatchDate') ?? null,
      notes: opt('notes'),
      photo,
      ...overrides,
    };
    void run(async () => {
      if (a) await api(`/snakes/${a.id}`, {method: 'PUT', body});
      else await api(`/homes/${homeId()}/snakes`, {body});
      p.onDone();
    });
  }

  function remove() {
    if (!a || !confirm(`Delete ${a.name} and its history?`)) return;
    void run(async () => {
      await api(`/snakes/${a.id}`, {method: 'DELETE'});
      p.onDone(true);
    });
  }

  return (
    <form onSubmit={save}>
      <div className="form-avatar">
        <label className="photo-pick">
          <SnakePic s={{name, species, morph, photo}} size={96} />
          <input
            type="file"
            accept="image/*"
            hidden
            onChange={async e => {
              const f = e.currentTarget.files?.[0];
              if (f) {
                try {
                  setPhoto(await toThumb(f));
                } catch {
                  toastError("Couldn't read that image");
                }
              }
            }}
          />
          <span className="photo-btn">{photo ? 'Change Photo' : 'Add Photo'}</span>
        </label>
        {photo && (
          <button type="button" className="link-btn" onClick={() => setPhoto(null)}>
            Remove photo
          </button>
        )}
      </div>
      <ListSection foot="Birthday sets how often to feed. An estimate is fine.">
        <Cell>
          <input
            name="name"
            required
            placeholder="Name"
            value={name}
            data-autofocus={!a || undefined}
            onChange={e => setName(e.currentTarget.value)}
          />
        </Cell>
        <Cell
          title="Species"
          trailing={
            <select aria-label="Species" value={custom ? OTHER : species} onChange={e => pickSpecies(e.currentTarget.value)}>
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
        {morphs.length > 1 && (
          <Cell label="Morph">
            <Segmented label="Morph" value={morph} options={morphs} onChange={setMorph} />
          </Cell>
        )}
        {morphs.length === 1 && <Cell title="Morph" value={morphs[0]} />}
        {custom && (
          <Cell>
            <input placeholder="Species name" aria-label="Species name" value={species} onChange={e => setSpecies(e.currentTarget.value)} />
          </Cell>
        )}
        <Cell
          title="Birthday"
          trailing={
            <DateInput label="Birthday" name="hatchDate" type="date" max={toLocalInput(new Date()).slice(0, 10)} defaultValue={a?.hatchDate ?? ''} />
          }
        />
      </ListSection>

      <details className="dk-list-section" open={!!a}>
        <summary className="dk-list-title">
          <span className="dk-list-title-text">Details</span>
          {Icon.chevron()}
        </summary>
        <div className="dk-group">
          {!morphs.length && (
            <Cell label="Morph">
              <input placeholder="Optional" aria-label="Morph" value={morph} onChange={e => setMorph(e.currentTarget.value)} />
            </Cell>
          )}
          <Cell label="Sex">
            <Segmented label="Sex" value={sex} options={SEXES} onChange={setSex} />
          </Cell>
          <Cell>
            <textarea name="notes" rows={2} placeholder="Notes" aria-label="Notes" defaultValue={a?.notes ?? ''} />
          </Cell>
        </div>
      </details>

      {LEVEL_GROUPS.map(g => (
        <details key={g.title} className="dk-list-section">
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

      <Button type="submit" block disabled={busy}>
        {a ? 'Save' : 'Add Snake'}
      </Button>
      {a && (
        <Button variant="gray" block className="destructive" style={{marginTop: '12px'}} disabled={busy} onClick={remove}>
          Delete Snake
        </Button>
      )}
    </form>
  );
}
