import {ago} from '../../lib/format';
import type {Job} from '@snake/shared';
import {LoadCell} from '../../lib/LoadError';
import {api, useRealtime} from '../../lib/client';
import {duration, JOB_STATUS} from '../../lib/admin';
import {Badge, Cell, ListSection, PageHead, useResource} from '@ex-operato/design-kit';

function detail(j: Job) {
  const last = j.last ? `last run ${ago(j.last.startedAt)}` : 'never run';
  const day = `${j.day.succeeded} ok${j.day.failed ? `, ${j.day.failed} with problems` : ''} in 24h`;
  return `Every ${duration(j.everyMs)} · ${last} · ${day}`;
}

export default function JobsPage() {
  const {data: jobs, error, refetch} = useResource(() => api<Job[]>('/admin/jobs'));
  useRealtime('jobs', () => void refetch());
  return (
    <>
      <PageHead title="Jobs" />
      <ListSection>
        {!jobs ? (
          <LoadCell what="jobs" error={error} onRetry={refetch} />
        ) : (
          jobs.map(j => {
            const status = j.current?.status ?? j.last?.status;
            return (
              <Cell
                key={j.key}
                href={`/admin/jobs/${j.key}`}
                chevron
                title={j.name}
                detail={detail(j)}
                trailing={status && <Badge tone={JOB_STATUS[status].tone}>{JOB_STATUS[status].label}</Badge>}
              />
            );
          })
        )}
      </ListSection>
    </>
  );
}
