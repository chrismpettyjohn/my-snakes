import {ago} from '../../lib/format';
import {api, useRealtime} from '../../lib/client';
import {Cell, ListSection, Sheet, useResource} from '@ex-operato/design-kit';
import {prettyRawStatus, type Device, type RawStatusUpload} from '@snake/shared';

export function RawStatusSheet(p: {device: Device; onClose: () => void}) {
  const id = p.device.id;
  const {data, loading, error, refetch} = useResource(id, () => api<RawStatusUpload>(`/devices/${id}/raw-status`));
  useRealtime('devices', () => void refetch());

  return (
    <Sheet open title={`${p.device.name} Status`} onClose={p.onClose} width={720}>
      <ListSection
        title="/RAWSTATUS"
        foot={data?.receivedAt ? `Latest status the bridge forwarded, received ${ago(data.receivedAt)}.` : 'The latest status the bridge forwarded.'}
      >
        {!!error && <div className="dk-cell dk-error">{error instanceof Error ? error.message : String(error)}</div>}
        {data?.body ? (
          <pre className="raw-status">{prettyRawStatus(data.body)}</pre>
        ) : (
          <Cell title={<span className="muted">{loading ? 'Loading…' : 'No status received from this Herpstat yet.'}</span>} />
        )}
      </ListSection>
    </Sheet>
  );
}
