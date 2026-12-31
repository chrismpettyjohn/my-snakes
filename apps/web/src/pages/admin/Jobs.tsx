import {ago} from '../../lib/format';
import type {Job} from '@snake/shared';
import {LoadCell} from '../../lib/LoadError';
import {sdk, useRealtime} from '../../lib/client';
import {dateTime, JOB_STATUS, scheduleText} from '../../lib/admin';
import {Badge, Cell, ListSection, PageHead, useResource} from '@ex-operato/design-kit';

function detail(j: Job) {
  const next = j.nextRunAt && !j.last && `next run ${dateTime(j.nextRunAt)}`;
  const last = j.last && `last run ${ago(j.last.startedAt)}`;
  const day = j.last && `${j.day.succeeded} ok${j.day.failed ? `, ${j.day.failed} with problems` : ''} in 24h`;
  return [scheduleText(j), last, day, next].filter(Boolean).join(' · ');
}

export default function JobsPage() {
  const {data: jobs, error, refetch} = useResource(sdk.admin.jobs);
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
                trailing={status ? <Badge tone={JOB_STATUS[status].tone}>{JOB_STATUS[status].label}</Badge> : <Badge tone="neutral">Never Run</Badge>}
              />
            );
          })
        )}
      </ListSection>
    </>
  );
}
