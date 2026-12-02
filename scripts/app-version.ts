import {execFileSync} from 'node:child_process';

export function appVersion(root: string, override?: string): string | undefined {
  if (override) return override;
  try {
    return (
      execFileSync('git', ['log', '-1', '--format=%h', '--', 'apps/web', 'packages/shared', 'bun.lock'], {cwd: root, encoding: 'utf8'}).trim() ||
      undefined
    );
  } catch {
    return undefined;
  }
}
