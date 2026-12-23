'use client';

import { DayTask, Fact, TaskState } from '@aquaflow/farm';
import { AddEntry, ChangeEntry, CheckEntry, ENTRY_TYPES, EntryType, SayWhy, useMayChange } from '../../../components/actions';
import { useFarmData } from '../../../components/data';
import { PondName, useNames } from '../../../components/domain';
import { useAuthor, useDescribe } from '../../../components/entries';
import { Badge, Card, Column, DataTable, PageHead, Section, Tone } from '../../../components/ui';
import { useView } from '../../../components/view';
import { useWork } from '../../../components/work';
import { clock } from '../../../lib/format';
import type { Key } from '../../../lib/i18n';

const TONE: Record<TaskState, Tone> = { due: 'none', late: 'critical', done: 'good', doneLate: 'warning' };

export default function Today() {
  const { t } = useView();
  const { data, farmId, today, can } = useFarmData();
  const { tasks, checks } = useWork();
  const names = useNames();
  const describe = useDescribe();
  const author = useAuthor();
  const mayChange = useMayChange();

  const taskName = ({ plan }: DayTask) => {
    const type = t(`e_${plan.type}` as Key);
    if (plan.type === 'water') return `${type} · ${t(`ses_${plan.slot}` as Key)}`;
    return plan.slot ? `${type} · ${t('meal')} ${plan.slot}` : type;
  };

  const row = (task: DayTask, checking = false) => {
    const about = `${task.pond.name} · ${taskName(task)}`;
    return (
      <li key={task.plan.id}>
        <span className="time">{task.plan.time}</span>
        <span className="what">
          <strong>{about}</strong>
          {task.record && <small>{[describe(task.record), author(task.record)].filter(Boolean).join(' · ')}</small>}
          {task.refused && <small className="short-cost">{t('wasRefused', { reason: task.refused })}</small>}
          {task.delayReason && <small>{t('delayGiven', { reason: task.delayReason })}</small>}
        </span>
        <Badge tone={TONE[task.state]}>
          {t(`ts_${task.state}`)}
          {task.record?.verifiedAt ? ` · ${t('checked')}` : ''}
        </Badge>
        <span className="buttons">
          {checking && task.record && (
            // The description already names the meal or the session.
            <CheckEntry record={task.record} about={`${task.pond.name} · ${t(`e_${task.plan.type}` as Key)} · ${describe(task.record)}`} />
          )}
          {!checking && !task.record && (
            <>
              <AddEntry type={task.plan.type as EntryType} task={task} label={t('recordIt')} primary />
              {task.state === 'late' && !task.delayReason && <SayWhy task={task} />}
            </>
          )}
        </span>
      </li>
    );
  };

  const entered = data.activeRecords
    .filter((r) => {
      if (r.localDate !== today || !r.cropId) return false;
      const pond = data.find('pond', data.find('crop', r.cropId)?.pondId);
      return !!pond && (!farmId || pond.farmId === farmId);
    })
    .reverse();
  const pondOf = (r: Fact) => data.find('pond', data.find('crop', r.cropId)!.pondId)!;
  const time = (r: Fact) => clock(new Date(r.occurredAt));
  const typeName = (r: Fact) => t(`e_${r.type}` as Key);
  const columns: Column<Fact>[] = [
    { key: 'time', label: t('time'), render: time, csv: time },
    {
      key: 'pond',
      label: t('pond'),
      render: (r) => <PondName pond={pondOf(r)} href={`/crops/${r.cropId}`} />,
      csv: (r) => names.pond(pondOf(r)),
    },
    { key: 'type', label: t('type'), render: typeName, csv: typeName },
    { key: 'details', label: t('details'), render: (r) => <span className="detail">{describe(r)}</span>, csv: describe },
    { key: 'by', label: t('enteredBy'), render: author, csv: author },
    ...(entered.some((r) => mayChange('record', r))
      ? [{ key: 'change', label: t('action'), fixed: true, render: (r: Fact) => <ChangeEntry record={r} about={`${pondOf(r).name} · ${typeName(r)} · ${describe(r)}`} /> }]
      : []),
  ];

  return (
    <>
      <PageHead title={t('navToday')} note={today}>
        {ENTRY_TYPES.map((type) => (
          <AddEntry key={type} type={type} />
        ))}
      </PageHead>

      {can('entry.correct') && checks.length > 0 && (
        <Section title={t('toCheck')} note={t('toCheckNote')}>
          <div className="card">
            <ol className="tasks">{checks.map((x) => row(x, true))}</ol>
          </div>
        </Section>
      )}

      <Section title={t('tasksToday')} note={tasks.length ? t('tasksNote') : undefined}>
        <div className="card">
          {tasks.length ? <ol className="tasks">{tasks.map((x) => row(x))}</ol> : <p className="empty">{t('noTasks')}</p>}
        </div>
      </Section>

      <Card title={t('enteredToday')}>
        <DataTable columns={columns} rows={entered} rowKey={(r) => r.id} file={`entries-${today}`} limit={20} empty={t('noEntries')} />
      </Card>
    </>
  );
}
