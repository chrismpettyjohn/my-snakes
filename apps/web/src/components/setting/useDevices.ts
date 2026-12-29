import {sdk, useRealtime} from '../../lib/client';
import {useResource} from '@ex-operato/design-kit';
import {toastDone, useAction} from '../../lib/toast';

export function useDevices(homeId: string | null) {
  const {data, error, refetch} = useResource(homeId, sdk.homes.devices);
  useRealtime('devices', () => void refetch());
  const {busy, run: runAction} = useAction();

  const save = async (fn: () => Promise<unknown>, done: string) => {
    await fn();
    toastDone(done);
    void refetch();
  };
  const run = (fn: () => Promise<unknown>, done: string) => runAction(() => save(fn, done));

  return {data, error, refetch, busy, run, save};
}

export type Devices = ReturnType<typeof useDevices>;
