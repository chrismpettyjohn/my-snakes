import {ago} from '../../lib/format';
import type {Device} from '@snake/shared';

const ONLINE_MS = 5 * 60_000;

export const isOnline = (d: Device) => !!d.lastSeenAt && Date.now() - new Date(d.lastSeenAt).getTime() < ONLINE_MS;

export const updatedText = (d: Device, first: string | null) => [first, `updated ${ago(d.lastSeenAt)}`].filter(Boolean).join(' · ');
