import type {BridgeLogKind} from '@snake/shared';

interface RawLine {
  id: number;
  at: Date;
  message: string;
}

export interface ActivityLine extends RawLine {
  kind: BridgeLogKind;
}

interface State {
  status?: 'failing' | 'ok' | 'paused';
  discovered?: boolean;
  firmware?: string;
  host?: string;
  name?: string;
}

type Change = {kind: BridgeLogKind; message: string};

const REASONS: [RegExp, string][] = [
  [/timed out/i, 'it took too long to answer'],
  [/ECONNREFUSED/i, 'it refused the connection'],
  [/ECONNRESET|closed unexpectedly/i, 'the connection dropped'],
  [/JSON|unrecognized response|too large/i, 'it sent unreadable data'],
];

const because = (error: string) => {
  const reason = REASONS.find(([pattern]) => pattern.test(error))?.[1];
  return reason ? `: ${reason}` : '';
};

function firmwareChange(s: State, firmware: string): Change[] {
  const prev = s.firmware;
  if (prev === firmware) return [];
  s.firmware = firmware;
  return [{kind: 'update', message: prev ? `Firmware changed from ${prev} to ${firmware}` : `Firmware is ${firmware}`}];
}

function answered(s: State): Change[] {
  const wasFailing = s.status === 'failing';
  if (s.status !== 'paused') s.status = 'ok';
  return wasFailing ? [{kind: 'connection', message: 'Responding again'}] : [];
}

function paused(s: State, kind: BridgeLogKind, message: string): Change[] {
  if (s.status === 'paused') return [];
  s.status = 'paused';
  return [{kind, message}];
}

function changesIn(s: State, message: string): Change[] {
  let m = /^Found Herpstat .+ at (\S+?)(?:, (v\S+|unknown firmware))?$/.exec(message);
  if (m) {
    const changes: Change[] = s.discovered ? [] : [{kind: 'discovery', message: 'Herpstat discovered'}];
    s.discovered = true;
    s.host = m[1];
    if (m[2]?.startsWith('v')) changes.push(...firmwareChange(s, m[2]));
    return [...changes, ...answered(s)];
  }

  m = /^Herpstat \S+ moved \S+ → (\S+)( \(set from the dashboard\))?$/.exec(message);
  if (m) {
    const same = s.host === m[1];
    s.host = m[1];
    const changes: Change[] = same ? [] : [{kind: 'discovery', message: 'Network address changed'}];
    if (!m[2]) return [...changes, ...answered(s)];
    if (s.status === 'failing') s.status = undefined;
    return changes;
  }

  m = /^Herpstat \S+ firmware v\S+ → (v\S+)$/.exec(message) ?? /^Herpstat \S+ at \S+ is on (v\S+)$/.exec(message);
  if (m) return [...firmwareChange(s, m[1]!), ...answered(s)];

  m = /^[0-9A-F:-]+ → "(.*)"$/i.exec(message);
  if (m) {
    const prev = s.name;
    s.name = m[1];
    return prev && prev !== m[1] ? [{kind: 'discovery', message: `Renamed from ${prev} to ${m[1]}`}] : [];
  }

  m = /^Herpstat \S+ at \S+: (.*); retry \d+\/\d+ in \d+s$/s.exec(message);
  if (m) {
    if (s.status === 'failing') return [];
    s.status = 'failing';
    return [{kind: 'crash', message: `Stopped responding${because(m[1]!)}`}];
  }

  if (/^Herpstat \S+ recovered at /.test(message)) return answered(s);

  m = /^Pausing Herpstat \S+ at \S+ after (\d+) failed reads/.exec(message);
  if (m) return paused(s, 'crash', `Syncing paused after ${m[1]} failed tries`);
  if (/^Pausing Herpstat /.test(message)) return paused(s, 'crash', 'Syncing paused: the /RAWSTATUS page is turned off on the Herpstat');
  if (/ is paused on the dashboard/.test(message)) return paused(s, 'sync', 'Syncing paused');

  if (/ resumed from the dashboard$/.test(message)) {
    if (s.status === 'ok') return [];
    s.status = 'ok';
    return [{kind: 'sync', message: 'Syncing resumed'}];
  }

  return [];
}

export function herpstatActivity(oldestFirst: RawLine[]): ActivityLine[] {
  const state: State = {};
  return oldestFirst.flatMap(l => {
    const changes = changesIn(state, l.message);
    return changes.length ? [{id: l.id, at: l.at, kind: changes[0]!.kind, message: changes.map(c => c.message).join('. ')}] : [];
  });
}
