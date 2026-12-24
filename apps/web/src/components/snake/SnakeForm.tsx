import {api} from '../../lib/client';
import {homeId} from '../../lib/home';
import {SnakePic} from '../../lib/art';
import {toThumb} from '../../lib/image';
import {toLocalInput} from '../../lib/date';
import {useState, type FormEvent} from 'react';
import {Button, Cell, formValue, Icon, ListSection, Segmented, useAction} from '@ex-operato/design-kit';
import {findSpecies, SPECIES, type AlertRanges, type Sex, type Snake, type SpeciesPreset, type UpsertSnakeInput} from '@snake/shared';

const OTHER = '__other';
const SEXES = [
  {value: 'unknown', label: 'Unknown'},
  {value: 'male', label: 'Male'},
  {value: 'female', label: 'Female'},
] as const satisfies readonly {value: Sex; label: string}[];

const presetRanges = (p: SpeciesPreset): AlertRanges => ({
  minTempF: p.minTempF,
  maxTempF: p.maxTempF,
  minHumidity: p.minHumidity,
  maxHumidity: p.maxHumidity,
});

function RangeInput(p: {label: string; unit: '°F' | '%'; value: number | null; onInput: (v: number | null) => void}) {
  const temp = p.unit === '°F';
  return (
    <Cell
      title={p.label}
      trailing={
        <input
          className="narrow"
          aria-label={p.label}
          type="number"
          step={temp ? '0.1' : undefined}
          inputMode={temp ? 'decimal' : 'numeric'}
          placeholder={p.unit}
          value={p.value ?? ''}
          onChange={e => {
            const v = e.currentTarget.value;
            p.onInput(v === '' ? null : Number(v));
          }}
        />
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
  const [range, setRange] = useState<AlertRanges>({
    minTempF: a?.minTempF ?? null,
    maxTempF: a?.maxTempF ?? null,
    minHumidity: a?.minHumidity ?? null,
    maxHumidity: a?.maxHumidity ?? null,
  });
  const setBound = (k: keyof AlertRanges) => (v: number | null) => setRange(r => ({...r, [k]: v}));
  const [custom, setCustom] = useState(!!a?.species && !findSpecies(a.species));
  const [photo, setPhoto] = useState<string | null>(a?.photo ?? null);
  const {busy, error, setError, run} = useAction();
  const preset = findSpecies(species);

  const pickSpecies = (v: string) => {
    if (v === OTHER) {
      setCustom(true);
      setSpecies('');
      return;
    }
    setCustom(false);
    setSpecies(v);
    const preset = findSpecies(v);
    setMorph(preset?.morphs[0] ?? '');
    if (preset) setRange(presetRanges(preset));
  };

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const opt = (k: string) => formValue(e, k) || undefined;
    const body: UpsertSnakeInput = {
      name: formValue(e, 'name'),
      species: species.trim() || undefined,
      morph: morph.trim() || undefined,
      sex,
      hatchDate: opt('hatchDate') ?? null,
      notes: opt('notes'),
      photo,
      ...range,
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
                  setError("Couldn't read that image");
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
            <input
              className="end tint date-input"
              name="hatchDate"
              type="date"
              aria-label="Birthday"
              max={toLocalInput(new Date()).slice(0, 10)}
              defaultValue={a?.hatchDate ?? ''}
            />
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

      <details className="dk-list-section">
        <summary className="dk-list-title">
          <span className="dk-list-title-text">Alert ranges</span>
          {Icon.chevron()}
        </summary>
        <div className="dk-group">
          <RangeInput label="Min temperature" unit="°F" value={range.minTempF} onInput={setBound('minTempF')} />
          <RangeInput label="Max temperature" unit="°F" value={range.maxTempF} onInput={setBound('maxTempF')} />
          <RangeInput label="Min humidity" unit="%" value={range.minHumidity} onInput={setBound('minHumidity')} />
          <RangeInput label="Max humidity" unit="%" value={range.maxHumidity} onInput={setBound('maxHumidity')} />
        </div>
        <p className="dk-list-foot">
          Picking a species fills these in. You'll get an alert when a linked sensor reads outside them.
          {preset && (
            <>
              {' '}
              <button type="button" className="link" onClick={() => setRange(presetRanges(preset))}>
                Reset to {preset.name} defaults
              </button>
            </>
          )}
        </p>
      </details>

      {error && (
        <p className="dk-error" style={{marginBottom: '12px'}}>
          {error}
        </p>
      )}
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
