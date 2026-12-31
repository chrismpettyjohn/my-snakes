import type {Levels, Zone} from '@snake/shared';

export type Health = 'ok' | 'warn' | 'bad';

export function rate(v: number | null, lo: number | null | undefined, hi: number | null | undefined, minMargin: number): Health | null {
  if (v == null || (lo == null && hi == null)) return null;
  if ((lo != null && v < lo) || (hi != null && v > hi)) return 'bad';
  const m = lo != null && hi != null ? Math.max(minMargin, (hi - lo) * 0.15) : minMargin;
  if ((lo != null && v < lo + m) || (hi != null && v > hi - m)) return 'warn';
  return 'ok';
}

export function zoneHealth(z: Zone | undefined, r: Levels): Health | null {
  if (!z || z.stale || z.tempF == null) return null;
  if (z.bad) return 'bad';
  if (z.role === 'hot' || z.role === 'cold') return rate(z.tempF, r.minTempF, r.maxTempF, 2);
  if (z.setpointF == null) return null;
  const drift = Math.abs(z.tempF - z.setpointF);
  return drift > 5 ? 'bad' : drift > 2 ? 'warn' : 'ok';
}
