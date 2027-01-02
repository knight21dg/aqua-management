'use client';

import { useFarmData } from '../../../../components/data';
import { roleName } from '../../../../components/domain';
import { ActionButton } from '../../../../components/forms';
import { BackToSettings, Row, useMe } from '../../../../components/settings';
import { PageHead } from '../../../../components/ui';
import { useView } from '../../../../components/view';

export default function ProfilePage() {
  const { t } = useView();
  const { demo, role, company } = useFarmData();
  const { me, rename } = useMe();
  return (
    <>
      <BackToSettings />
      <PageHead title={t('setProfile')} />
      <ul className="set-rows card">
        <Row label={t('yourName')} value={me?.name ?? '–'} note={t('yourNameNote')}>
          <ActionButton
            label={t('changeName')}
            title={t('yourName')}
            note={t('yourNameNote')}
            blocked={demo ? t('why_demo') : undefined}
            fields={[{ name: 'name', label: t('yourName'), kind: 'text', max: 80, value: me?.name ?? '' }]}
            build={({ name }) => () => rename(name as string)}
          />
        </Row>
        <Row label={t('mobile')} value={me?.mobile ?? '–'} note={t('mobileFixed')} />
        <Row label={t('roleWord')} value={roleName(t, role)} note={role === 'owner' ? undefined : t('roleNote')} />
        <Row label={t('navCompany')} value={demo ? t('demoBadge') : company} />
      </ul>
    </>
  );
}
