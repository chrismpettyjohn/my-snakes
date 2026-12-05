import {date} from '@ex-operato/design-kit';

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
