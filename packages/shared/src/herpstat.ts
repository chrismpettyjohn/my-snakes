export interface RawStatusSystem {
  mac: string;
  nickname?: string;
  ip?: string;
  firmware?: number | string;
  clock?: string;
  numberofoutputs?: number;
  powerresets?: number;
  safetyrelay?: string;
}

export interface RawStatusOutput {
  outputnickname?: string;
  outputmode?: string;
  probereadingTEMP?: number;
  probereadingTEMPMAX?: number;
  probereadingTEMPMIN?: number;
  probereadingRH?: number;
  probereadingRHMAX?: number;
  probereadingRHMIN?: number;
  currentsetting?: number;
  ramping?: string;
  endoframpsetting?: number;
  poweroutput?: number;
  poweroutputLIMIT?: number;
  enablehighlowalarm?: number;
  highalarm?: number;
  lowalarm?: number;
  errorcode?: number;
  errorcodedescription?: string;
}

export interface RawStatus {
  system: RawStatusSystem;
  [output: `output${number}`]: RawStatusOutput | undefined;
}

interface RawStatusQuirk {
  name: string;
  pattern: RegExp;
  fix: (match: string, ...groups: string[]) => string;
}

export const RAW_STATUS_QUIRKS: readonly RawStatusQuirk[] = [
  {
    name: 'firmware 25.4 sends system.clock unquoted, e.g. "clock": 09:12:05 P',
    pattern: /("clock"\s*:\s*)(?![\s"])([^,}]*?)(\s*)(?=[,}])/g,
    fix: (_match, key, value, space) => `${key}${JSON.stringify(value!.trim())}${space}`,
  },
];

export const applyRawStatusQuirks = (text: string) =>
  RAW_STATUS_QUIRKS.reduce((out, q) => out.replace(q.pattern, (m: string, ...g: string[]) => q.fix(m, ...g)), text);

export function parseJsonLenient(text: string): {json: string; data: unknown} | undefined {
  const json = applyRawStatusQuirks(text);
  try {
    return {json, data: JSON.parse(json)};
  } catch {
    return undefined;
  }
}

export const isRawStatus = (data: unknown): data is RawStatus => typeof (data as RawStatus | null)?.system?.mac === 'string';

export function parseRawStatus(text: string): {json: string; status: RawStatus} | undefined {
  const parsed = parseJsonLenient(text);
  return parsed && isRawStatus(parsed.data) ? {json: parsed.json, status: parsed.data} : undefined;
}

export const firmwareOf = (s: RawStatus) => (s.system.firmware != null && s.system.firmware !== '' ? String(s.system.firmware) : undefined);

export interface RawUpload {
  id: string;
  deviceId: string | null;
  contentType: string | null;
  headers: unknown;
  body: string;
  receivedAt: string;
}

export interface WebhookReceipt {
  ok: true;
  readings: number;
}

export interface RawStatusUpload {
  body: string;
  receivedAt: string;
}

export function prettyRawStatus(text: string) {
  const parsed = parseJsonLenient(text);
  return parsed ? JSON.stringify(parsed.data, null, 2) : text;
}
