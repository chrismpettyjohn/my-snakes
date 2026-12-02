import {createHash} from 'node:crypto';

export const agentSource = () => Bun.file(`${import.meta.dir}/agent.ts`).text();

export const agentVersion = async () =>
  createHash('sha256')
    .update(await agentSource())
    .digest('hex')
    .slice(0, 12);
