'use client';

import { useCallback, useEffect, useState } from 'react';
import { Sent, useFarmData } from '../../../../components/data';
import { ActionButton } from '../../../../components/forms';
import { BackToSettings, Row } from '../../../../components/settings';
import { Badge, PageHead, Section } from '../../../../components/ui';
import { useView } from '../../../../components/view';
import { change } from '../../../../lib/company';

interface Device {
  id: string;
  kind: 'browser' | 'phone';
  signedInAt: string;
  usedAt: string;
  current: boolean;
}

const FIRST = 5;

export default function SecurityPage() {
  const { t, language } = useView();
  const { demo } = useFarmData();
  const [devices, setDevices] = useState<Device[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [all, setAll] = useState(false);

  const load = useCallback(async () => {
    if (demo) {
      const now = new Date().toISOString();
      return setDevices([{ id: 'sample', kind: 'browser', signedInAt: now, usedAt: now, current: true }]);
    }
    const response = await fetch('/api/me/devices', { cache: 'no-store' }).catch(() => null);
    setFailed(!response?.ok);
    if (response?.ok) setDevices(((await response.json()) as { devices: Device[] }).devices);
  }, [demo]);

  useEffect(() => {
    void load();
  }, [load]);

  const blocked = demo ? t('why_demo') : undefined;
  const format = (value: string, time: boolean) =>
    new Date(value).toLocaleString(`${language}-IN`, { dateStyle: 'medium', ...(time ? { timeStyle: 'short' } : {}) });

  const signOut = (id: string) => async (): Promise<Sent> => {
    const sent = await change('/api/me/devices', { id });
    await load();
    return sent;
  };

  const everywhere = async (): Promise<Sent> => {
    const sent = await change('/api/auth/logout-all', {});
    // A full load drops everything held in memory.
    if (sent.ok) window.location.assign('/login');
    return sent;
  };

  return (
    <>
      <BackToSettings />
      <PageHead title={t('setSecurity')} />
      <ul className="set-rows card">
        <Row label={t('loginWay')} value={t('loginOtp')} note={t('noPassword')} />
      </ul>
      <Section title={t('devices')} note={t('devicesNote')}>
        {failed && (
          <p className="warning-note" role="alert">
            {t('errReach')}{' '}
            <button type="button" className="link" onClick={() => void load()}>
              {t('retry')}
            </button>
          </p>
        )}
        {!devices && !failed && <p role="status">{t('loading')}</p>}
        {devices && (
          <ul className="set-rows card">
            {(all ? devices : devices.slice(0, FIRST)).map((d) => (
              <Row
                key={d.id}
                label={t(d.kind === 'browser' ? 'devBrowser' : 'devPhone')}
                value={d.current ? <Badge tone="good">{t('thisDevice')}</Badge> : undefined}
                note={`${t('lastActive', { time: format(d.usedAt, true) })} · ${t('signedInOn', { date: format(d.signedInAt, false) })}`}
              >
                {!d.current && (
                  <ActionButton
                    label={t('signOutDevice')}
                    title={`${t('signOutDevice')}: ${t(d.kind === 'browser' ? 'devBrowser' : 'devPhone')}`}
                    note={t('signOutDeviceNote')}
                    submit={t('signOutDevice')}
                    blocked={blocked}
                    build={() => signOut(d.id)}
                  />
                )}
              </Row>
            ))}
          </ul>
        )}
        <div className="buttons">
          {devices && !all && devices.length > FIRST && (
            <button type="button" onClick={() => setAll(true)}>
              {t('showAllDevices', { n: devices.length })}
            </button>
          )}
          <ActionButton label={t('signOutAll')} note={t('signOutAllNote')} submit={t('signOutAll')} blocked={blocked} build={() => everywhere} />
        </div>
      </Section>
    </>
  );
}
