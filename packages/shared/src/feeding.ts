import type {SnakeWeight} from './status';
import {SPECIES, type FoodSize, type LifeStage} from './species';

const DAY_MS = 86_400_000;

export const findSpecies = (s: string | null | undefined) =>
  s ? SPECIES.find(p => p.name.toLowerCase() === s.toLowerCase() || p.latin.toLowerCase() === s.toLowerCase()) : undefined;

export function ageInMonths(hatchDate: string, now = new Date()) {
  const [y, m, d] = hatchDate.split('-').map(Number) as [number, number, number];
  const months = (now.getFullYear() - y) * 12 + now.getMonth() + 1 - m - (now.getDate() < d ? 1 : 0);
  return Math.max(0, months);
}

export function daysSince(iso: string, now = new Date()) {
  const hours = Math.floor((now.getTime() - Date.parse(iso)) / 3_600_000);
  return hours < 24 ? 0 : Math.round(hours / 24);
}

const dayNumber = (d: Date, timeZone?: string) => Date.parse(d.toLocaleDateString('sv-SE', {timeZone})) / DAY_MS;

function dueAfter(iso: string, days: number, now: Date, timeZone?: string) {
  const from = new Date(iso);
  const dueAt = new Date(from.getFullYear(), from.getMonth(), from.getDate() + days);
  return {dueAt, dueInDays: dayNumber(from, timeZone) + days - dayNumber(now, timeZone)};
}

const POOP_AFTER_FEEDINGS = 2;
export const poopDueInDays = (fedSincePoop: string, everyDays: number, now = new Date(), timeZone?: string) =>
  dueAfter(fedSincePoop, everyDays * POOP_AFTER_FEEDINGS, now, timeZone).dueInDays;

export interface FeedingPlan {
  schedule: {stage: LifeStage; everyDays: number; dueAt: Date | null; dueInDays: number | null} | null;
  food: FoodSize | null;
}

export function feedingPlan(
  s: {species: string | null; hatchDate: string | null; weight: SnakeWeight | null; lastFedAt?: string},
  now = new Date(),
  timeZone?: string,
): FeedingPlan | null {
  const guide = findSpecies(s.species)?.feeding;
  if (!guide) return null;
  const grams = s.weight?.grams;
  const food = grams == null ? null : guide.food.find(f => f.underGrams === null || grams < f.underGrams)!;
  if (!s.hatchDate) return {schedule: null, food};

  const months = ageInMonths(s.hatchDate, now);
  const {stage, everyDays} = guide.schedule.find(x => x.underMonths === null || months < x.underMonths)!;
  if (!s.lastFedAt) return {schedule: {stage, everyDays, dueAt: null, dueInDays: null}, food};
  return {schedule: {stage, everyDays, ...dueAfter(s.lastFedAt, everyDays, now, timeZone)}, food};
}
