import {date} from '@ex-operato/design-kit';
import {feedingPlan, type SnakeStatus} from '@snake/shared';

export const {ago, plural, longDay} = date;

export function since(iso: string) {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  return m < 60 ? `${m}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`;
}

export const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, {month: 'short', day: 'numeric'});

export const clock = (iso: string) => new Date(iso).toLocaleTimeString(undefined, {hour: 'numeric', minute: '2-digit'});

export function monthSpan(a: Date, b: Date) {
  const thisYear = a.getFullYear() === b.getFullYear() && b.getFullYear() === new Date().getFullYear();
  return new Intl.DateTimeFormat(undefined, {
    month: a.getMonth() === b.getMonth() ? 'long' : 'short',
    ...(thisYear ? {} : {year: 'numeric'}),
  }).formatRange(a, b);
}

export const subtitle = (a: {species: string | null; morph: string | null}) => [a.species, a.morph].filter(Boolean).join(' · ');

export const planFor = (s: SnakeStatus) => feedingPlan({species: s.species, hatchDate: s.hatchDate, weight: s.weight, lastFedAt: s.lastLog.feeding});

export const dueText = (days: number) => (days === 0 ? 'Due today' : days > 0 ? `Due in ${plural(days, 'day')}` : `${plural(-days, 'day')} overdue`);

export const everyText = (days: number) =>
  days === 30 ? 'Monthly' : days % 7 ? `Every ${days} days` : days === 7 ? 'Weekly' : `Every ${days / 7} weeks`;

export const ageText = (months: number) => (months < 24 ? `${plural(months, 'month')} old` : `${plural(Math.floor(months / 12), 'year')} old`);

export const dueShort = (days: number) => (days === 0 ? 'Due today' : days > 0 ? `Due in ${days}d` : `${-days}d overdue`);
