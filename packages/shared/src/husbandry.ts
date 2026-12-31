import {z} from 'zod';
import {LevelsInput, type LevelOverrides} from './levels';

export const Gender = z.enum(['male', 'female']);
export type Gender = z.infer<typeof Gender>;

export const SnakeAvatar = z.enum([
  'ball-python',
  'mojave',
  'california-king',
  'mexican-black-king',
  'pueblan-milk',
  'hognose',
  'blue',
  'purple',
  'teal',
  'gold',
  'pink',
]);
export type SnakeAvatar = z.infer<typeof SnakeAvatar>;

export const UpsertSnakeInput = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(80),
  species: z.string().trim().max(120).nullable().optional(),
  gender: Gender.nullable().optional(),
  hatchDate: z.string().date().nullable().optional(),
  photo: z.string().startsWith('data:image/').max(400_000).nullable().optional(),
  avatar: SnakeAvatar.nullable().optional(),
  ...LevelsInput.shape,
});
export type UpsertSnakeInput = z.infer<typeof UpsertSnakeInput>;

export const ReorderSnakesInput = z.object({ids: z.array(z.string().uuid()).max(500)});
export type ReorderSnakesInput = z.infer<typeof ReorderSnakesInput>;

export const MoveSnakeInput = z.object({homeId: z.string().uuid()});
export type MoveSnakeInput = z.infer<typeof MoveSnakeInput>;

export interface Snake extends LevelOverrides {
  id: string;
  homeId: string;
  name: string;
  species: string | null;
  gender: Gender | null;
  hatchDate: string | null;
  photo: string | null;
  avatar: SnakeAvatar | null;
}

export const LogEventType = z.enum(['offered', 'ate', 'refused', 'shed', 'poop', 'urates', 'water', 'weight', 'cleaning', 'note']);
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
