import {DateCell} from './DateCell';
import {sdk} from '../../lib/client';
import {SpeciesCells} from './SpeciesCells';
import {currentHomeId} from '../../lib/home';
import {LevelSections} from './LevelSections';
import {SnakePicPicker} from './SnakePicPicker';
import {ConfirmAlert} from '../../lib/ConfirmAlert';
import {useEffect, useState, type FormEvent} from 'react';
import {toastDone, toastError, useAction} from '../../lib/toast';
import {Button, Cell, ListSection, Segmented} from '@ex-operato/design-kit';
import {levelOverrides, levelsFor, type Gender, type Level, type Snake, type UpsertSnakeInput} from '@snake/shared';

const GENDERS = [
  {value: 'male', label: 'Male'},
  {value: 'female', label: 'Female'},
] as const satisfies readonly {value: Gender; label: string}[];

const LEVEL_PAIRS: {lo: Level; hi: Level; label: string}[] = [
  {lo: 'minTempF', hi: 'maxTempF', label: 'Min temperature must be below max temperature'},
  {lo: 'minHumidity', hi: 'maxHumidity', label: 'Min humidity must be below max humidity'},
  {lo: 'lowAlarm', hi: 'highAlarm', label: 'Low alarm must be below high alarm'},
];

export function SnakeForm(p: {snake?: Snake; onDone: (deleted?: boolean) => void; onDirty?: (dirty: boolean) => void}) {
  const {snake, onDirty} = p;
  const [species, setSpecies] = useState(snake?.species ?? '');
  const [name, setName] = useState(snake?.name ?? '');
  const [gender, setGender] = useState<Gender | null>(snake?.gender ?? null);
  const [birthday, setBirthday] = useState(snake?.hatchDate ?? '');
  const [overrides, setOverrides] = useState(() => levelOverrides(snake));
  const [pic, setPic] = useState<Pick<Snake, 'photo' | 'avatar'>>({photo: snake?.photo ?? null, avatar: snake?.avatar ?? null});
  const [section, setSection] = useState<string | null>(null);
  const isOpen = (id: string) => section === id;
  const toggle = (id: string, open: boolean) => setSection(now => (open ? id : now === id ? null : now));
  const [deleting, setDeleting] = useState(false);
  const {busy, run} = useAction();

  const current = JSON.stringify([name, species, gender, birthday, overrides, pic]);
  const [initial, setInitial] = useState(current);
  const dirty = current !== initial;
  useEffect(() => onDirty?.(dirty), [onDirty, dirty]);

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!name.trim()) return toastError('Enter a name');
    const levels = levelsFor(overrides, species.trim());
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
      <SnakePicPicker s={{name, species, ...pic}} open={isOpen('picture')} onToggle={o => toggle('picture', o)} onChange={setPic} />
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
        <SpeciesCells species={species} onChange={setSpecies} />
        <DateCell
          startView="years"
          title="Birthday"
          clearable
          value={birthday}
          open={isOpen('birthday')}
          onToggle={o => toggle('birthday', o)}
          onChange={setBirthday}
        />
        <Cell
          title="Gender"
          trailing={<Segmented<Gender | ''> label="Gender" value={gender ?? ''} options={GENDERS} onChange={v => setGender(v || null)} />}
        />
      </ListSection>

      <LevelSections species={species.trim()} overrides={overrides} isOpen={isOpen} onToggle={toggle} onChange={setOverrides} />

      <div className="form-actions">
        {snake && (
          <Button variant="danger" block disabled={busy} onClick={() => setDeleting(true)}>
            Delete Snake
          </Button>
        )}
        <Button type="submit" block disabled={busy || (!!snake && !dirty)}>
          {snake ? 'Save' : 'Add Snake'}
        </Button>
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
