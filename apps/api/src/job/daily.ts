import type {DailyAt} from '@snake/shared';

const DAY_MS = 24 * 60 * 60_000;

const wallClock = (ms: number, timeZone: string) => Date.parse(`${new Date(ms).toLocaleString('sv-SE', {timeZone}).replace(' ', 'T')}Z`);

export function nextDaily(after: number, {hour, timeZone}: DailyAt): number {
  const midnight = Math.floor(wallClock(after, timeZone) / DAY_MS) * DAY_MS;
  const onDay = (day: number) => {
    const wall = midnight + day * DAY_MS + hour * 60 * 60_000;
    return wall - (wallClock(wall, timeZone) - wall);
  };
  const today = onDay(0);
  return today > after ? today : onDay(1);
}
