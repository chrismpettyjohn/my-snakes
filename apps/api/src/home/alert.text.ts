import type {Levels, SensorRole, Zone} from '@snake/shared';

export type Feeling = 'too hot' | 'too cold';

const PLACE: Record<SensorRole, string> = {
  hot: 'warm side',
  cold: 'cold side',
  bask: 'basking spot',
  rhp: 'radiant heat panel',
};
export const placeName = (role: SensorRole) => `The ${PLACE[role]}`;

const MIN_OFF_F = 1;
const tidy = (n: number) => String(Number(n.toFixed(1)));

export function sideProblem({role, tempF}: Zone, {minTempF, maxTempF}: Levels): {feeling: Feeling; text: string} | null {
  if (tempF == null) return null;
  const problem = (feeling: Feeling, by: number) => ({feeling, text: `${placeName(role)} is ${Math.round(by)}° ${feeling} (${tidy(tempF)}°).`});
  if (maxTempF != null && tempF - maxTempF >= MIN_OFF_F) return problem('too hot', tempF - maxTempF);
  if (minTempF != null && minTempF - tempF >= MIN_OFF_F) return problem('too cold', minTempF - tempF);
  return null;
}

export function heaterText(role: SensorRole, tempF: number, setpointF: number) {
  const off = tempF - setpointF;
  return `${placeName(role)} is ${Math.round(Math.abs(off))}° ${off > 0 ? 'too hot' : 'too cold'} (${tidy(tempF)}°).`;
}

export const quietText = (role: SensorRole, gap: string) => `No ${PLACE[role]} readings for ${gap}.`;

export function gapText(ms: number) {
  const min = Math.round(ms / 60_000);
  return min < 120 ? `${min} min` : `${Math.round(min / 60)} hours`;
}

export const alertTitle = (name: string, feeling?: Feeling) => (feeling ? `${name} is ${feeling}` : `Check on ${name}`);
