import {date} from '@ex-operato/design-kit';
import {daysSince, feedingPlan, type SnakeStatus} from '@snake/shared';

export const {ago, plural, longDay} = date;

const hoursSince = (iso: string) => Math.floor((Date.now() - Date.parse(iso)) / 3_600_000);

export function since(iso: string) {
  const hours = hoursSince(iso);
  return hours < 1 ? 'now' : hours < 24 ? `${hours}h` : `${daysSince(iso)}d`;
}

const formatter = (options: Intl.DateTimeFormatOptions) => (iso: string) => new Date(iso).toLocaleString(undefined, options);

const DATE = {month: 'short', day: 'numeric'} as const;
const TIME = {hour: 'numeric', minute: '2-digit'} as const;
const SECONDS = {second: '2-digit'} as const;

export const day = formatter(DATE);

export const clock = formatter(TIME);

export const clockSeconds = formatter({...TIME, ...SECONDS});

export const dateTime = formatter({...DATE, ...TIME});

export const dateTimeSeconds = formatter({...DATE, ...TIME, ...SECONDS});

export function monthSpan(a: Date, b: Date) {
  if (a.getFullYear() !== b.getFullYear()) return [a, b].map(d => d.toLocaleDateString(undefined, {month: 'short'})).join(' – ');
  const thisYear = b.getFullYear() === new Date().getFullYear();
  return new Intl.DateTimeFormat(undefined, {
    month: a.getMonth() === b.getMonth() ? 'long' : 'short',
    ...(thisYear ? {} : {year: 'numeric'}),
  }).formatRange(a, b);
}

export const planFor = (s: SnakeStatus) => feedingPlan({species: s.species, hatchDate: s.hatchDate, weight: s.weight, lastFedAt: s.lastLog.ate});

export const dueText = (days: number) => (days === 0 ? 'Due today' : days > 0 ? `Due in ${plural(days, 'day')}` : `${plural(-days, 'day')} overdue`);

export const everyText = (days: number) =>
  days === 30 ? 'Monthly' : days % 7 ? `Every ${days} days` : days === 7 ? 'Weekly' : `Every ${days / 7} weeks`;

export const ageText = (months: number) => (months < 24 ? `${plural(months, 'month')} old` : `${plural(Math.floor(months / 12), 'year')} old`);

export const dueShort = (days: number) => (days === 0 ? 'Due today' : days > 0 ? `Due in ${days}d` : `${-days}d overdue`);
