import {z} from 'zod';

export const JobTrigger = z.enum(['schedule', 'manual']);
export type JobTrigger = z.infer<typeof JobTrigger>;

export const JobStatus = z.enum(['running', 'succeeded', 'partial', 'failed', 'interrupted']);
export type JobStatus = z.infer<typeof JobStatus>;

export interface JobEvent {
  level: 'info' | 'error';
  message: string;
  userId?: string;
  homeId?: string;
}

export type JobSummary = Record<string, number>;

export interface JobRun {
  id: string;
  job: string;
  trigger: JobTrigger;
  status: JobStatus;
  startedBy: string | null;
  startedAt: string;
  finishedAt: string | null;
  summary: JobSummary;
  events: JobEvent[];
  error: string | null;
}

export interface DailyAt {
  hour: number;
  timeZone: string;
}
export type JobSchedule = {everyMs: number; dailyAt?: undefined} | {dailyAt: DailyAt; everyMs?: undefined};

export type Job = JobSchedule & {
  key: string;
  name: string;
  description: string;
  nextRunAt: string | null;
  current: JobRun | null;
  last: JobRun | null;
  day: {succeeded: number; failed: number};
};

export const JobRunQuery = z.object({
  before: z.string().regex(/^\d+$/).optional(),
  status: JobStatus.optional(),
  trigger: JobTrigger.optional(),
});
export type JobRunQuery = z.infer<typeof JobRunQuery>;

export interface JobRunPage {
  items: JobRun[];
  before: string | null;
}
