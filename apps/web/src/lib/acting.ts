import type {LoginAsResponse} from '@snake/shared';
import {storage} from '@ex-operato/api-kit/client';

const ACTING_KEY = 'snake.acting';
const prefixFor = (id: string) => `snake.as.${id}`;

const actingId = sessionStorage.getItem(ACTING_KEY);
export const acting = actingId !== null;
export const STORAGE_PREFIX = actingId ? prefixFor(actingId) : 'snake';

export function startActing({id, token}: LoginAsResponse) {
  storage.set(`${prefixFor(id)}.token`, token);
  sessionStorage.setItem(ACTING_KEY, id);
  location.assign('/');
}

let leaving = false;

export function leaveActing(userId?: string) {
  if (leaving) return;
  leaving = true;
  for (const key of Object.keys(localStorage)) if (key.startsWith(`${STORAGE_PREFIX}.`)) storage.set(key, null);
  sessionStorage.removeItem(ACTING_KEY);
  location.assign(userId ? `/admin/users/${userId}` : '/admin/users');
}
