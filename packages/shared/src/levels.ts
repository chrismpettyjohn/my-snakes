import {z} from 'zod';
import {findSpecies} from './feeding';

export const LEVELS = [
  'minTempF',
  'maxTempF',
  'minHumidity',
  'maxHumidity',
  'baskDay',
  'baskNight',
  'rhpDay',
  'rhpNight',
  'lowAlarm',
  'highAlarm',
] as const;
export type Level = (typeof LEVELS)[number];
export type Levels = Record<Level, number | null>;
export type LevelOverrides = Levels & {offLevels: Level[]};

const level = z.number().finite().nullable().optional();
export const LevelsInput = z.object({
  minTempF: level,
  maxTempF: level,
  minHumidity: level,
  maxHumidity: level,
  baskDay: level,
  baskNight: level,
  rhpDay: level,
  rhpNight: level,
  lowAlarm: level,
  highAlarm: level,
  offLevels: z.array(z.enum(LEVELS)).max(LEVELS.length).optional(),
});

const mapLevels = (get: (k: Level) => number | null | undefined) => Object.fromEntries(LEVELS.map(k => [k, get(k) ?? null])) as Levels;

export function speciesLevels(species: string | null | undefined): Levels {
  const sp = findSpecies(species);
  const all: Partial<Levels> = {...sp, ...sp?.herpstat};
  return mapLevels(k => all[k]);
}

export function levelsFor(snake: Partial<LevelOverrides> | undefined, species: string | null | undefined): Levels {
  const defaults = speciesLevels(species);
  return mapLevels(k => (snake?.offLevels?.includes(k) ? null : (snake?.[k] ?? defaults[k])));
}

export function withLevel(o: LevelOverrides, k: Level, v: number | null, species: string | null | undefined): LevelOverrides {
  const others = o.offLevels.filter(x => x !== k);
  return {...o, [k]: v === speciesLevels(species)[k] ? null : v, offLevels: v == null ? [...others, k] : others};
}

export const levelOverrides = (snake: Partial<LevelOverrides> | undefined): LevelOverrides => ({
  ...mapLevels(k => snake?.[k]),
  offLevels: snake?.offLevels ?? [],
});
