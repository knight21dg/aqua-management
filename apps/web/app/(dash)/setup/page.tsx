'use client';

import { Pond, SQ_M_PER_ACRE } from '@aquaflow/farm';
import Link from 'next/link';
import { AddFarm, AddPond, RecordStocking, StartCrop } from '../../../components/crop-actions';
import { useFarmData } from '../../../components/data';
import { useNames } from '../../../components/domain';
import { EditFarm, EditPond } from '../../../components/manage-actions';
import { Card, PageHead } from '../../../components/ui';
import { useView } from '../../../components/view';
import { decimals2 } from '../../../lib/format';

export default function Setup() {
  const { t } = useView();
  const { data, farmId } = useFarmData();
  const names = useNames();
  const farms = data.farms.filter((f) => !farmId || f.id === farmId);

  const row = (pond: Pond) => {
    const crop = data.activeCrop(pond.id);
    const name = names.pond(pond);
    const stage = !crop
      ? t('noRunningCrop')
      : crop.status === 'preparation'
        ? t('st_preparing')
        : `${t('stocked')}: ${crop.stockingDate ?? '–'}`;
    return (
      <li key={pond.id}>
        <span className="time">
          {decimals2(pond.areaM2 / SQ_M_PER_ACRE)} {t('acresShort')}
        </span>
        <span className="what">
          <strong>{pond.name}</strong>
          <small>{stage}</small>
        </span>
        <span />
        <span className="buttons">
          <EditPond pond={pond} />
          {crop ? (
            <>
              <RecordStocking crop={crop} pondName={name} />
              <Link href={`/crops/${crop.id}`}>{t('openCrop')}</Link>
            </>
          ) : (
            <StartCrop pond={pond} />
          )}
        </span>
      </li>
    );
  };

  return (
    <>
      <PageHead title={t('navSetup')} note={t('setupNote')}>
        <AddFarm />
      </PageHead>
      {farms.length === 0 && <p className="empty">{t('noFarmsYet')}</p>}
      {farms.map((farm) => {
        const ponds = data.ponds.filter((p) => p.farmId === farm.id);
        return (
          <Card key={farm.id} title={farm.name} note={farm.place ?? undefined}>
            {ponds.length ? <ol className="tasks">{ponds.map(row)}</ol> : <p className="empty">{t('noPondsHere')}</p>}
            <div className="buttons">
              <AddPond farm={farm} />
              <EditFarm farm={farm} />
            </div>
          </Card>
        );
      })}
    </>
  );
}
