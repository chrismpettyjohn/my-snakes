import {daysSince, feedingPlan, poopDueInDays} from './feeding';
import {openOffer, type SnakeStatus, type SnakeWeight} from './status';

export type Health = 'ok' | 'warn' | 'bad';

const CARE = ['food', 'waste', 'water', 'soil'] as const;
export type Care = (typeof CARE)[number];
export interface CareDue {
  due?: number | null;
  tone?: Health;
}

const WATER_EVERY_DAYS = 7;
const SOIL_EVERY_DAYS = 14;
const WEIGH_EVERY_DAYS = 30;
const WEIGH_LATE_DAYS = 60;

const dueTone = (due: number, soon: number, grace: number): Health => (due < -grace ? 'bad' : due <= soon ? 'warn' : 'ok');

function upkeep(at: string | undefined, everyDays: number, now: Date): CareDue {
  if (!at) return {tone: 'bad'};
  const due = everyDays - daysSince(at, now);
  return {due, tone: dueTone(due, 1, 0)};
}

export function careDue(care: Care, s: SnakeStatus, now = new Date(), timeZone?: string): CareDue {
  const {ate, poop, urates, water, cleaning} = s.lastLog;
  if (care === 'water') return upkeep(water, WATER_EVERY_DAYS, now);
  if (care === 'soil') return upkeep(cleaning, SOIL_EVERY_DAYS, now);
  const schedule = feedingPlan({...s, lastFedAt: ate}, now, timeZone)?.schedule;
  if (!schedule) return {};
  if (care === 'food') {
    const due = schedule.dueInDays;
    return {due, tone: due == null || (due <= 0 && openOffer(s.lastLog)) ? undefined : dueTone(due, 0, schedule.everyDays)};
  }
  const fed = poop ? s.fedSincePoop : ate;
  if (!fed) return {tone: poop ? 'ok' : undefined};
  const due = poopDueInDays(fed, schedule.everyDays, now, timeZone);
  const tone = dueTone(due, 1, schedule.everyDays);
  return {due, tone: poop || urates || tone !== 'ok' ? tone : undefined};
}

export function weighHealth(weight: SnakeWeight | null, now = new Date()): Health {
  if (!weight) return 'bad';
  const days = daysSince(weight.at, now);
  return days >= WEIGH_LATE_DAYS ? 'bad' : days >= WEIGH_EVERY_DAYS ? 'warn' : 'ok';
}

export const needsCare = (s: SnakeStatus, now = new Date(), timeZone?: string) =>
  CARE.some(care => {
    const {due, tone} = careDue(care, s, now, timeZone);
    return tone === 'bad' || (tone === 'warn' && due != null && due <= 0);
  });
