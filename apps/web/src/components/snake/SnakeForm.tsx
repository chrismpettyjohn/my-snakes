import {api} from '../../lib/api';
import {homeId} from '../../lib/home';
import {SnakePic} from '../../lib/art';
import {toThumb} from '../../lib/image';
import {createSignal, For, Show} from 'solid-js';
import {findSpecies, SPECIES, type SpeciesPreset} from '../../lib/species';
import type {AlertRanges, Sex, Snake, UpsertSnakeInput} from '@snake/shared';
import {Button, Cell, createAction, formValue, Icon, ListSection, Segmented} from '@ex-operato/design-kit';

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
          class="narrow"
          aria-label={p.label}
          type="number"
          step={temp ? '0.1' : undefined}
          inputmode={temp ? 'decimal' : 'numeric'}
          placeholder={p.unit}
          value={p.value ?? ''}
          onInput={e => {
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
  const [species, setSpecies] = createSignal(a?.species ?? '');
  const [name, setName] = createSignal(a?.name ?? '');
  const [morph, setMorph] = createSignal(a?.morph ?? findSpecies(a?.species)?.morphs[0] ?? '');
  const morphs = () => findSpecies(species())?.morphs ?? [];
  const [sex, setSex] = createSignal<Sex>(a?.sex ?? 'unknown');
  const [range, setRange] = createSignal<AlertRanges>({
    minTempF: a?.minTempF ?? null,
    maxTempF: a?.maxTempF ?? null,
    minHumidity: a?.minHumidity ?? null,
    maxHumidity: a?.maxHumidity ?? null,
  });
  const setBound = (k: keyof AlertRanges) => (v: number | null) => setRange({...range(), [k]: v});
  const [custom, setCustom] = createSignal(!!a?.species && !findSpecies(a.species));
  const [photo, setPhoto] = createSignal<string | null>(a?.photo ?? null);
  const {busy, error, setError, run} = createAction();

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

  function save(e: SubmitEvent) {
    e.preventDefault();
    const opt = (k: string) => formValue(e, k) || undefined;
    const body: UpsertSnakeInput = {
      name: formValue(e, 'name'),
      species: species().trim() || undefined,
      morph: morph().trim() || undefined,
      sex: sex(),
      hatchDate: opt('hatchDate') ?? null,
      notes: opt('notes'),
      photo: photo(),
      ...range(),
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
      <div class="form-avatar">
        <label class="photo-pick">
          <SnakePic s={{name: name(), species: species(), morph: morph(), photo: photo()}} size={96} />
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
          <span class="photo-btn">{photo() ? 'Change Photo' : 'Add Photo'}</span>
        </label>
        <Show when={photo()}>
          <button type="button" class="link-btn" onClick={() => setPhoto(null)}>
            Remove photo
          </button>
        </Show>
      </div>
      <ListSection>
        <Cell>
          <input name="name" required placeholder="Name" value={a?.name ?? ''} autofocus={!a} onInput={e => setName(e.currentTarget.value)} />
        </Cell>
        <Cell
          title="Species"
          trailing={
            <select aria-label="Species" value={custom() ? OTHER : species()} onChange={e => pickSpecies(e.currentTarget.value)}>
              <option value="">Not set</option>
              <For each={SPECIES}>{sp => <option value={sp.name}>{sp.name}</option>}</For>
              <option value={OTHER}>Other…</option>
            </select>
          }
        />
        <Show when={morphs().length > 1}>
          <Cell label="Morph">
            <Segmented label="Morph" value={morph()} options={morphs()} onChange={setMorph} />
          </Cell>
        </Show>
        <Show when={morphs().length === 1}>
          <Cell title="Morph" value={morphs()[0]} />
        </Show>
        <Show when={custom()}>
          <Cell>
            <input placeholder="Species name" aria-label="Species name" value={species()} onInput={e => setSpecies(e.currentTarget.value)} />
          </Cell>
        </Show>
      </ListSection>

      <details class="dk-list-section" open={!!a}>
        <summary class="dk-list-title">
          <span class="dk-list-title-text">Details</span>
          {Icon.chevron()}
        </summary>
        <div class="dk-group">
          <Show when={!morphs().length}>
            <Cell label="Morph">
              <input placeholder="Optional" aria-label="Morph" value={morph()} onInput={e => setMorph(e.currentTarget.value)} />
            </Cell>
          </Show>
          <Cell label="Sex">
            <Segmented label="Sex" value={sex()} options={SEXES} onChange={setSex} />
          </Cell>
          <Cell label="Hatched">
            <input name="hatchDate" type="date" aria-label="Hatched" value={a?.hatchDate ?? ''} />
          </Cell>
          <Cell>
            <textarea name="notes" rows="2" placeholder="Notes" aria-label="Notes">
              {a?.notes ?? ''}
            </textarea>
          </Cell>
        </div>
      </details>

      <details class="dk-list-section">
        <summary class="dk-list-title">
          <span class="dk-list-title-text">Alert ranges</span>
          {Icon.chevron()}
        </summary>
        <div class="dk-group">
          <RangeInput label="Min temperature" unit="°F" value={range().minTempF} onInput={setBound('minTempF')} />
          <RangeInput label="Max temperature" unit="°F" value={range().maxTempF} onInput={setBound('maxTempF')} />
          <RangeInput label="Min humidity" unit="%" value={range().minHumidity} onInput={setBound('minHumidity')} />
          <RangeInput label="Max humidity" unit="%" value={range().maxHumidity} onInput={setBound('maxHumidity')} />
        </div>
        <p class="dk-list-foot">
          Picking a species fills these in. You'll get an alert when a linked sensor reads outside them.
          <Show when={findSpecies(species())}>
            {sp => (
              <>
                {' '}
                <button type="button" class="link" onClick={() => setRange(presetRanges(sp()))}>
                  Reset to {sp().name} defaults
                </button>
              </>
            )}
          </Show>
        </p>
      </details>

      <Show when={error()}>
        <p class="dk-error" style={{'margin-bottom': '12px'}}>
          {error()}
        </p>
      </Show>
      <Button type="submit" block disabled={busy()}>
        {a ? 'Save' : 'Add Snake'}
      </Button>
      <Show when={a}>
        <Button variant="gray" block class="destructive" style={{'margin-top': '12px'}} disabled={busy()} onClick={remove}>
          Delete Snake
        </Button>
      </Show>
    </form>
  );
}
