import {date} from '@ex-operato/design-kit';

export const {addDays, addMonths, dayKey, daysInMonth, isFuture, midnight, monthOf, sameDay, weekday, weekOf} = date;

const pad = (n: number) => String(n).padStart(2, '0');

export const toLocalInput = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

export function onDay(day: Date, clock = new Date()) {
  const d = new Date(day.getFullYear(), day.getMonth(), day.getDate(), clock.getHours(), clock.getMinutes());
  return date.isFuture(d) ? new Date() : d;
}
