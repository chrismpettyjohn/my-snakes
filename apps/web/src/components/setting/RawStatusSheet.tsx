import {api} from '../../lib/client';
import {SnakePic} from '../../lib/art';
import {Cell, ListSection, Sheet, useResource} from '@ex-operato/design-kit';
import {prettyRawStatus, type Device, type RawStatusUpload} from '@snake/shared';

const time = (iso: string) => new Date(iso).toLocaleTimeString(undefined, {hour: 'numeric', minute: '2-digit', second: '2-digit'});

export function RawStatusSheet(p: {device: Device; onClose: () => void}) {
  const id = p.device.id;
  const {data, loading, error, refetch} = useResource(id, () => api<RawStatusUpload>(`/bridge/devices/${id}/raw-status`));

  return (
    <Sheet open title={`${p.device.name} Status`} onClose={p.onClose} width={720}>
      <ListSection foot={data ? `Read from the unit at ${time(data.receivedAt)}.` : undefined}>
        {!!error && !loading && (
          <>
            <div className="dk-cell dk-error">{error instanceof Error ? error.message : String(error)}</div>
            <Cell action onClick={() => void refetch()}>
              Try Again
            </Cell>
          </>
        )}
        {data ? (
          <pre className="raw-status">{prettyRawStatus(data.body)}</pre>
        ) : (
          loading && (
            <div className="raw-loading" role="status">
              <SnakePic s={{name: p.device.name, species: null}} size={72} className="raw-loading-snake" />
              <div className="muted">
                Peeking at {p.device.name}
                <span className="raw-loading-dots">
                  <span>.</span>
                  <span>.</span>
                  <span>.</span>
                </span>
              </div>
            </div>
          )
        )}
      </ListSection>
    </Sheet>
  );
}
