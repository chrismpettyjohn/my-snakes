import {ago} from '../../lib/format';
import {useEffect, useState} from 'react';
import {LoadCell} from '../../lib/LoadError';
import {sdk, useRealtime} from '../../lib/client';
import {toastDone, useAction} from '../../lib/toast';
import {FilterMenu, type Filter} from '../../components/admin/FilterMenu';
import {JobStatus, type Job, type JobRun, type JobRunPage} from '@snake/shared';
import {dateTime, duration, JOB_STATUS, scheduleText, useFilters, type Params} from '../../lib/admin';
import {Accordion, Badge, Button, Cell, ListSection, PageHead, StatusDot, useResource} from '@ex-operato/design-kit';

const FILTERS: Filter[] = [
  {key: 'status', label: 'Status', options: JobStatus.options.map(value => ({value, label: JOB_STATUS[value].label}))},
  {
    key: 'trigger',
    label: 'Started By',
    options: [
      {value: 'schedule', label: 'Schedule'},
      {value: 'manual', label: 'Run Now'},
    ],
  },
];

function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

const startedBy = (r: JobRun) => (r.trigger === 'schedule' ? 'Schedule' : `Run by ${r.startedBy ?? 'an admin'}`);

function NextRun({job}: {job: Job}) {
  const now = useNow();
  const {current, nextRunAt} = job;
  return (
    <>
      <Cell
        label="Now"
        value={current ? `Running for ${duration(now - Date.parse(current.startedAt))}` : 'Idle'}
        trailing={<StatusDot tone={current ? 'ok' : 'idle'} />}
      />
      <Cell label="Next run" value={nextRunAt ? `in ${duration(Math.max(1000, Date.parse(nextRunAt) - now))}` : '—'} />
    </>
  );
}

export default function JobPage({jobKey}: {jobKey: string}) {
  const {params, set} = useFilters();
  const {busy, run} = useAction();
  const {data: jobs, error, refetch} = useResource(sdk.admin.jobs);
  useRealtime('jobs', e => {
    if (e.type === 'ready' || e.job === jobKey) void refetch();
  });
  const job = jobs?.find(j => j.key === jobKey);
  if (!job)
    return (
      <ListSection>
        {jobs ? <Cell detail="There is no job with this name." /> : <LoadCell what="this job" error={error} onRetry={refetch} />}
      </ListSection>
    );

  const runNow = () =>
    run(async () => {
      await sdk.admin.runJob(jobKey);
      toastDone(`${job.name} started`);
    });
  const query: Params = {};
  for (const f of FILTERS) query[f.key] = params.get(f.key) ?? undefined;

  return (
    <>
      <PageHead title={job.name} sub={job.description}>
        <Button size="sm" disabled={busy || !!job.current} onClick={runNow}>
          Run Now
        </Button>
      </PageHead>
      <ListSection title="Current">
        <NextRun job={job} />
        <Cell label="Schedule" value={scheduleText(job)} />
      </ListSection>
      <div className="admin-filters">
        <div className="admin-filter-row">
          {FILTERS.map(f => (
            <FilterMenu key={f.key} filter={f} value={params.get(f.key)} onChange={v => set(f.key, v)} />
          ))}
        </div>
      </div>
      <Runs key={JSON.stringify(query)} jobKey={jobKey} neverRan={!job.last && !job.current} query={query} />
    </>
  );
}

function Runs(p: {jobKey: string; neverRan: boolean; query: Params}) {
  const load = (before?: string) => sdk.admin.jobRuns(p.jobKey, {...p.query, before});
  const {data, error, refetch} = useResource(() => load());
  const [older, setOlder] = useState<JobRunPage | null>(null);
  const {busy, run} = useAction();
  useRealtime('jobs', e => {
    if (e.type === 'ready' || e.job === p.jobKey) void refetch();
  });
  if (!data)
    return (
      <ListSection title="Runs">
        <LoadCell what="runs" error={error} onRetry={refetch} />
      </ListSection>
    );
  const seen = new Set(data.items.map(r => r.id));
  const runs = [...data.items, ...(older?.items.filter(r => !seen.has(r.id)) ?? [])];
  const before = older ? older.before : data.before;
  const loadOlder = (from: string) =>
    run(async () => {
      const next = await load(from);
      setOlder(prev => ({items: [...(prev?.items ?? data.items), ...next.items], before: next.before}));
    });
  return (
    <ListSection title="Runs" className="job-runs">
      {runs.length ? runs.map(r => <Run key={r.id} run={r} />) : <Cell detail={p.neverRan ? 'This job has never run.' : 'No runs match.'} />}
      {before && (
        <Cell action disabled={busy} onClick={() => loadOlder(before)}>
          Load Older
        </Cell>
      )}
    </ListSection>
  );
}

function Run({run: r}: {run: JobRun}) {
  const {label, tone} = JOB_STATUS[r.status];
  return (
    <Accordion
      label={
        <span className="job-run">
          <span>{dateTime(r.startedAt)}</span>
          <span className="muted">{startedBy(r)}</span>
        </span>
      }
      value={<Badge tone={tone}>{label}</Badge>}
    >
      <Cell label="Started" value={ago(r.startedAt)} />
      {r.finishedAt && <Cell label="Took" value={duration(Date.parse(r.finishedAt) - Date.parse(r.startedAt))} />}
      {Object.entries(r.summary).map(([name, n]) => (
        <Cell key={name} label={name[0]!.toUpperCase() + name.slice(1)} value={n} />
      ))}
      {r.error && <Cell title="Error" detail={r.error} />}
      {r.events.map((e, i) => (
        <Cell
          key={i}
          href={e.userId ? `/admin/users/${e.userId}` : e.homeId ? `/admin/snakes?collection=${e.homeId}` : undefined}
          chevron={!!(e.userId || e.homeId)}
          lead={<StatusDot tone={e.level === 'error' ? 'bad' : 'ok'} label={e.level === 'error' ? 'Error' : 'Info'} />}
          title={e.message}
        />
      ))}
    </Accordion>
  );
}
