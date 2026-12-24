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

export interface FeedingPlan {
  schedule: {stage: LifeStage; everyDays: number; dueAt: Date | null; dueInDays: number | null} | null;
  food: FoodSize | null;
}

export function feedingPlan(
  s: {species: string | null; hatchDate: string | null; weight: SnakeWeight | null; lastFedAt?: string},
  now = new Date(),
): FeedingPlan | null {
  const guide = findSpecies(s.species)?.feeding;
  if (!guide) return null;
  const grams = s.weight?.grams;
  const food = grams == null ? null : guide.food.find(f => f.underGrams === null || grams < f.underGrams)!;
  if (!s.hatchDate) return {schedule: null, food};

  const months = ageInMonths(s.hatchDate, now);
  const {stage, everyDays} = guide.schedule.find(x => x.underMonths === null || months < x.underMonths)!;
  if (!s.lastFedAt) return {schedule: {stage, everyDays, dueAt: null, dueInDays: null}, food};
  const fed = new Date(s.lastFedAt);
  const dueAt = new Date(fed.getFullYear(), fed.getMonth(), fed.getDate() + everyDays);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return {schedule: {stage, everyDays, dueAt, dueInDays: Math.round((dueAt.getTime() - today.getTime()) / DAY_MS)}, food};
}
