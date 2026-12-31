'use client';

/** Pond visits: planning them, writing down what was found, and how each plan stands. */
import { Fact, Pond, StoredAlert, visitDates, visitDays, VisitDay, VisitPlan, visitsOver } from '@aquaflow/farm';
import Link from 'next/link';
import { newId, op, optional } from '../lib/ops';
import { useFarmData } from './data';
import { roleName, useNames } from './domain';
import { ActionButton, FieldSpec } from './forms';
import { Badge, Tone } from './ui';
import { useView } from './view';

/** A person by name, or by role and the end of their number; "You" for the viewer. */
export function useWho() {
  const { t } = useView();
  const { userId } = useFarmData();
  return (id: string, person?: Fact['author']) => {
    const named = person ? (person.name ?? [person.role && roleName(t, person.role), person.ref].filter(Boolean).join(' ')) : '–';
    return id === userId ? t('visitYou') : named;
  };
}

export function PlanVisits({ pond, alert, reason, primary }: { pond?: Pond; alert?: StoredAlert; reason?: string; primary?: boolean }) {
  const { t } = useView();
  const { data, visitors, farmId, can, today, send, userId } = useFarmData();
  const names = useNames();
  const who = useWho();
  if (!can('visit.manage')) return null;
  const ponds = pond ? [pond] : data.ponds.filter((p) => !farmId || p.farmId === farmId);
  const people = visitors.filter((v) => v.ponds.some((id) => ponds.some((p) => p.id === id)));
  if (!ponds.length) return null;
  const fields: FieldSpec[] = [
    ...(pond ? [] : [{ name: 'pondId', label: t('pond'), kind: 'select', options: ponds.map((p) => [p.id, names.pond(p)]) } satisfies FieldSpec]),
    { name: 'reason', label: t('visitReason'), kind: 'text', max: 200, value: reason, hint: t('visitReasonHint') },
    {
      name: 'personId',
      label: t('visitPerson'),
      kind: 'select',
      options: people.map((v) => [v.id, v.id === userId ? who(v.id) : `${who(v.id, v)}${v.name ? ` · ${roleName(t, v.role)}` : ''}`]),
    },
    { name: 'startDate', label: t('visitStart'), kind: 'date', ahead: true, value: today },
    { name: 'days', label: t('visitLength'), kind: 'number', scale: 1, min: 1, max: 60, value: '3' },
    {
      name: 'every',
      label: t('visitEvery'),
      kind: 'select',
      options: [1, 2, 3, 7].map((n) => [String(n), n === 1 ? t('visitDaily') : t('visitEveryN', { n })]),
    },
  ];
  return (
    <ActionButton
      label={t('planVisits')}
      title={pond ? `${t('planVisits')} · ${names.pond(pond)}` : t('planVisits')}
      note={alert ? t('visitAlertNote') : undefined}
      primary={primary}
      blocked={people.length ? undefined : t('visitNobody')}
      fields={fields}
      submit={t('planVisits')}
      build={(v) => {
        const pondId = pond?.id ?? String(v.pondId);
        if (String(v.startDate) < today) return { field: 'startDate', error: t('visitStartPast') };
        if (!people.find((p) => p.id === v.personId)?.ponds.includes(pondId)) return { field: 'personId', error: t('why_person_no_access') };
        const change = op('visit.plan', {
          id: newId(),
          pondId,
          alertId: alert?.id,
          reason: v.reason,
          personId: v.personId,
          startDate: v.startDate,
          days: v.days,
          every: Number(v.every),
        });
        return () => send(change);
      }}
    />
  );
}

/** Beside an alert: the visits planned because of it, or the button to plan them. */
export function AlertVisits({ pond, alert, reason }: { pond: Pond; alert: StoredAlert; reason: string }) {
  const { t } = useView();
  const { data } = useFarmData();
  const who = useWho();
  const plan = data.visits.find((p) => p.alertId === alert.id && p.status === 'open');
  if (plan) return <Link href="/visits">{t('visitsPlanned', { who: who(plan.personId, plan.person) })}</Link>;
  return <PlanVisits pond={pond} alert={alert} reason={reason} />;
}

const noteFields = (t: ReturnType<typeof useView>['t'], found?: string, advice?: string | null): FieldSpec[] => [
  { name: 'found', label: t('visitFound'), kind: 'text', max: 1000, long: true, value: found, hint: t('visitFoundHint') },
  { name: 'advice', label: t('visitAdvice'), kind: 'text', max: 1000, long: true, optional: true, value: advice ?? '' },
];

function WriteVisit({ plan, days }: { plan: VisitPlan; days: VisitDay[] }) {
  const { t } = useView();
  const { send } = useFarmData();
  // Today first, then the days that were missed.
  const open = days.filter((d) => d.state === 'today' || d.state === 'missed').reverse();
  if (!open.length) return null;
  return (
    <ActionButton
      label={t('writeVisit')}
      primary
      fields={[
        { name: 'date', label: t('visitDay'), kind: 'select', options: open.map((d) => [d.date, d.state === 'today' ? `${d.date} · ${t('vs_today')}` : d.date]) },
        ...noteFields(t),
      ]}
      build={(v) => {
        const change = op('visit.done', {
          id: plan.id,
          date: v.date,
          found: v.found,
          advice: optional(v.advice as string | undefined),
          doneAt: new Date().toISOString(),
        });
        return () => send(change);
      }}
    />
  );
}

function ExtendVisits({ plan }: { plan: VisitPlan }) {
  const { t } = useView();
  const { send, today } = useFarmData();
  const room = 60 - plan.days;
  if (room < 1) return null;
  return (
    <ActionButton
      label={t('extendVisits')}
      note={t('extendNote', { date: visitDates(plan).at(-1)! })}
      fields={[{ name: 'more', label: t('moreDays'), kind: 'number', scale: 1, min: 1, max: room, value: String(Math.min(3, room)) }]}
      build={(v) => {
        const days = plan.days + Number(v.more);
        const dates = visitDates({ ...plan, days });
        // Every other day needs two more days for one more visit; a plan long over needs more still.
        if (dates.length === visitDates(plan).length || dates.at(-1)! < today) return { field: 'more', error: t('extendTooShort') };
        const change = op('visit.extend', { id: plan.id, days });
        return () => send(change);
      }}
    />
  );
}

function CloseVisits({ plan, outcome }: { plan: VisitPlan; outcome: 'solved' | 'cancelled' }) {
  const { t } = useView();
  const { send, today } = useFarmData();
  const label = t(outcome === 'solved' ? 'visitsSolved' : 'cancelVisits');
  return (
    <ActionButton
      label={label}
      note={t(outcome === 'solved' ? 'visitsSolvedNote' : 'cancelVisitsNote')}
      submit={label}
      build={() => {
        const change = op('visit.close', { id: plan.id, outcome, date: today });
        return () => send(change);
      }}
    />
  );
}

const DAY_TONE: Record<VisitDay['state'], Tone> = { done: 'good', today: 'warning', missed: 'critical', planned: 'none' };

export function VisitCard({ plan }: { plan: VisitPlan }) {
  const { t } = useView();
  const { data, can, today, userId, send } = useFarmData();
  const names = useNames();
  const who = useWho();
  const pond = data.find('pond', plan.pondId);
  const days = visitDays(plan, today);
  const open = plan.status === 'open';
  const over = visitsOver(plan, today);
  const planner = can('visit.manage');
  const crop = data.activeCrop(plan.pondId);
  return (
    <section className="card" id={plan.id}>
      <h3>
        {pond ? names.pond(pond) : '–'} · {plan.reason}
      </h3>
      <p className="note">
        {t('visitBy', { who: who(plan.personId, plan.person) })} ·{' '}
        {plan.every === 1 ? t('visitDaily') : t('visitEveryN', { n: plan.every })} · {t('visitFrom', { date: plan.startDate })}
      </p>
      <p>
        <Badge tone={plan.status === 'solved' ? 'good' : over ? 'warning' : 'none'}>
          {over ? t('visitsOver') : t(`vp_${plan.status}`)}
        </Badge>
      </p>
      <ol className="tasks">
        {days.map((d) => (
          <li key={d.date}>
            <span className="time">{d.date}</span>
            <span className="what">
              {d.done && (
                <>
                  <strong>{d.done.found}</strong>
                  {d.done.advice && <span>{t('adviceWas', { advice: d.done.advice })}</span>}
                  <small>{who(d.done.doneBy, d.done.author)}</small>
                </>
              )}
            </span>
            <Badge tone={DAY_TONE[d.state]}>{t(`vs_${d.state}`)}</Badge>
            <span className="buttons">
              {d.done && d.done.doneBy === userId && (planner || can('entry.create')) && (
                <ActionButton
                  label={t('changeNote')}
                  fields={noteFields(t, d.done.found, d.done.advice)}
                  build={(v) => {
                    const change = op('visit.done', { id: plan.id, date: d.date, found: v.found, advice: optional(v.advice as string | undefined), doneAt: d.done!.doneAt });
                    return () => send(change);
                  }}
                />
              )}
            </span>
          </li>
        ))}
      </ol>
      <div className="buttons">
        {open && (planner || (plan.personId === userId && can('entry.create'))) && <WriteVisit plan={plan} days={days} />}
        {open && planner && (
          <>
            <CloseVisits plan={plan} outcome="solved" />
            <ExtendVisits plan={plan} />
            <CloseVisits plan={plan} outcome="cancelled" />
          </>
        )}
        {crop && <Link href={`/crops/${crop.id}`}>{t('openCrop')}</Link>}
      </div>
    </section>
  );
}
