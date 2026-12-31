import {useCallback} from 'react';
import {useSearchParams} from 'wouter';
import type {JobSchedule, JobStatus} from '@snake/shared';

export type Params = Record<string, string | undefined>;

export function useFilters() {
  const [params, setParams] = useSearchParams();
  const set = useCallback(
    (key: string, value: string | undefined) =>
      setParams(
        prev => {
          const next = new URLSearchParams(prev);
          if (value) next.set(key, value);
          else next.delete(key);
          return next;
        },
        {replace: true},
      ),
    [setParams],
  );
  return {params, set};
}

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit'});

export function duration(ms: number) {
  if (ms < 1000) return `${Math.max(0, Math.round(ms))} ms`;
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} sec`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} hr` : `${Math.round(h / 24)} d`;
}

export function scheduleText({everyMs, dailyAt}: JobSchedule) {
  if (!dailyAt) return `Every ${duration(everyMs)}`;
  const zone = new Intl.DateTimeFormat('en-US', {timeZone: dailyAt.timeZone, timeZoneName: 'shortGeneric'}).formatToParts(new Date());
  return `Daily at ${dailyAt.hour % 12 || 12} ${dailyAt.hour < 12 ? 'AM' : 'PM'} ${zone.find(x => x.type === 'timeZoneName')?.value}`;
}

export const JOB_STATUS: Record<JobStatus, {label: string; tone: 'ok' | 'warn' | 'bad' | 'info' | 'neutral'}> = {
  running: {label: 'Running', tone: 'info'},
  succeeded: {label: 'Succeeded', tone: 'ok'},
  partial: {label: 'Partial', tone: 'warn'},
  failed: {label: 'Failed', tone: 'bad'},
  interrupted: {label: 'Interrupted', tone: 'neutral'},
};
