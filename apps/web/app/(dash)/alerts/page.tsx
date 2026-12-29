'use client';

import { DEATH_LIMITS, limitsOf, PARAMETERS } from '@aquaflow/farm';
import { useFarmData } from '../../../components/data';
import { AttentionList, useNames } from '../../../components/domain';
import { AddTask, EditLimits, RemoveTask, useLimitRows, useTaskName } from '../../../components/manage-actions';
import { Card, PageHead, Section } from '../../../components/ui';
import { useView } from '../../../components/view';

/** What raises an alert on each farm, what each pond is asked for every day, and what is alerting now. */
export default function AlertsPage() {
  const { t } = useView();
  const { data, farmId, attention, can } = useFarmData();
  const names = useNames();
  const rows = useLimitRows();
  const taskName = useTaskName();
  const farms = data.farms.filter((f) => !farmId || f.id === farmId);
  const alerts = attention.filter((i) => i.kind === 'water' || i.kind === 'deaths');

  return (
    <>
      <PageHead title={t('navAlerts')} note={t('alertsNote')} />
      <Section title={t('alertsNow')}>
        <div className="card">{alerts.length ? <AttentionList items={alerts} /> : <p className="empty">{t('noAlerts')}</p>}</div>
        <p className="note">{t('deathRule', { warning: DEATH_LIMITS.warning, critical: DEATH_LIMITS.critical })}</p>
      </Section>
      {farms.length === 0 && <p className="empty">{t('noFarmsYet')}</p>}
      {farms.map((farm) => {
        const limits = limitsOf(data, farm.id);
        const set = rows.filter((r) => limits[r.key] !== undefined);
        const unset = PARAMETERS.filter((p) => ![p.critical, p.min, p.max].some((name) => name && limits[name] !== undefined));
        const reminder = data.settings(farm.id)?.reminderTime;
        const ponds = data.ponds.filter((p) => p.farmId === farm.id);
        return (
          <Card key={farm.id} title={farm.name} note={data.settings(farm.id) ? undefined : t('usualLimits')}>
            <h3>{t('safeLimits')}</h3>
            {set.length ? (
              <ul className="plain">
                {set.map((r) => (
                  <li key={r.key}>
                    {r.label}: <strong>{limits[r.key]}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty">{t('noLimits')}</p>
            )}
            {unset.length > 0 && (
              <p className="warning-note">{t('limitsUnset', { list: unset.map((p) => t(`p_${p.key}`)).join(', ') })}</p>
            )}
            {reminder && (
              <p className="note">
                {t('reminderTime')}: {reminder}
              </p>
            )}
            {can('limits.manage') && (
              <div className="buttons">
                <EditLimits farm={farm} />
              </div>
            )}
            <h3>{t('dailySchedule')}</h3>
            {ponds.length === 0 && <p className="empty">{t('noPondsHere')}</p>}
            {ponds.map((pond) => {
              const plans = data.plans.filter((p) => p.pondId === pond.id);
              return (
                <div key={pond.id}>
                  <h4>{names.pond(pond)}</h4>
                  {plans.length ? (
                    <ol className="tasks">
                      {plans.map((plan) => (
                        <li key={plan.id}>
                          <span className="time">{plan.time}</span>
                          <span className="what">
                            <strong>{taskName(plan)}</strong>
                            <small>
                              {t('graceWords', { minutes: plan.graceMinutes })}
                              {plan.needsCheck && ` · ${t('needsCheck')}`}
                            </small>
                          </span>
                          <span />
                          <span className="buttons">
                            <RemoveTask plan={plan} />
                          </span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="empty">{t('noSchedule')}</p>
                  )}
                  <div className="buttons">
                    <AddTask pond={pond} />
                  </div>
                </div>
              );
            })}
          </Card>
        );
      })}
    </>
  );
}
