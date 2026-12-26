import {z} from 'zod';

export const Sex = z.enum(['male', 'female', 'unknown']);
export type Sex = z.infer<typeof Sex>;

export const UpsertSnakeInput = z.object({
  name: z.string().min(1).max(80),
  species: z.string().max(120).optional(),
  morph: z.string().max(200).optional(),
  sex: Sex.default('unknown'),
  hatchDate: z.string().date().nullable().optional(),
  notes: z.string().max(2000).optional(),
  photo: z.string().startsWith('data:image/').max(400_000).nullable().optional(),
  minTempF: z.number().nullable().optional(),
  maxTempF: z.number().nullable().optional(),
  minHumidity: z.number().nullable().optional(),
  maxHumidity: z.number().nullable().optional(),
});
export type UpsertSnakeInput = z.infer<typeof UpsertSnakeInput>;

export const ReorderSnakesInput = z.object({ids: z.array(z.string().uuid()).max(500)});
export type ReorderSnakesInput = z.infer<typeof ReorderSnakesInput>;

export const MoveSnakeInput = z.object({homeId: z.string().uuid()});
export type MoveSnakeInput = z.infer<typeof MoveSnakeInput>;

export interface AlertRanges {
  minTempF: number | null;
  maxTempF: number | null;
  minHumidity: number | null;
  maxHumidity: number | null;
}

export interface Snake extends AlertRanges {
  id: string;
  name: string;
  species: string | null;
  morph: string | null;
  sex: Sex;
  hatchDate: string | null;
  notes: string | null;
  photo: string | null;
}

export const LogEventType = z.enum(['attempted', 'feeding', 'refused', 'shed', 'poop', 'urates', 'water', 'weight', 'cleaning', 'note']);
export type LogEventType = z.infer<typeof LogEventType>;

const CLOCK_SKEW_MS = 60_000;
export const isFutureLog = (ms: number) => ms > Date.now() + CLOCK_SKEW_MS;

export const CreateLogInput = z
  .object({
    type: LogEventType,
    at: z
      .string()
      .datetime()
      .refine(v => !isFutureLog(Date.parse(v)), "Time can't be in the future")
      .optional(),
    value: z.number().nullable().optional(),
    notes: z.string().max(2000).optional(),
  })
  .refine(l => l.type !== 'weight' || (l.value != null && l.value > 0), {path: ['value'], message: 'Enter a weight in grams'});
export type CreateLogInput = z.infer<typeof CreateLogInput>;

export const LogRangeQuery = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});
export type LogRangeQuery = z.infer<typeof LogRangeQuery>;

export interface SnakeLog {
  id: string;
  snakeId: string;
  type: LogEventType;
  at: string;
  value: number | null;
  notes: string | null;
}
