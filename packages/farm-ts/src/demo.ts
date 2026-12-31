/** A sample company for viewing without an account (WEB-02). Every figure is invented. */
import type { Visitor, VisitPlan, Change, Fact, Money } from './types';
import { SQ_M_PER_ACRE } from './compare';
import { splitPaise } from './ledger';
import { addDays } from './water';

export function demoChanges(today: string): Change[] {
  const changes: Change[] = [];
  let serial = 0;
  const id = (kind: string) => `demo-${kind}-${String(++serial).padStart(5, '0')}`;
  const ago = (days: number) => addDays(today, -days);

  const fact = (type: string, date: string, data: Record<string, unknown>, cropId?: string, farmId?: string) => {
    const row: Fact = {
      id: id('record'),
      cropId: cropId ?? null,
      farmId: farmId ?? null,
      type,
      localDate: date,
      occurredAt: `${date}T06:00:00.${String(serial % 1000).padStart(3, '0')}Z`,
      data,
      status: 'active',
    };
    changes.push({ entity: 'record', data: row });
    return row;
  };
  const money = (type: string, date: string, data: Record<string, unknown>, cropId?: string, recordId?: string) => {
    const row: Money = {
      id: id('money'),
      cropId: cropId ?? null,
      recordId: recordId ?? null,
      type,
      localDate: date,
      occurredAt: `${date}T06:00:00.000Z`,
      data,
      status: 'active',
    };
    changes.push({ entity: 'money', data: row });
  };

  const product = (name: string, type: string, minQuantity: number | null = null) => {
    const row = { id: id('product'), name, type, unit: 'kg', minQuantity };
    changes.push({ entity: 'product', data: row });
    return row.id;
  };
  const feed = product('Sample feed', 'feed');
  const mineral = product('Sample mineral', 'mineral', 275_000);
  const dealer = { id: id('dealer'), name: 'Sample dealer', mobile: null };
  changes.push({ entity: 'dealer', data: dealer });
  changes.push({ entity: 'party', data: { id: dealer.id, kind: 'dealer', name: dealer.name, mobile: null, village: 'Bhimavaram', gstin: null, openingBalancePaise: 0, creditLimitPaise: null, hidden: false } });
  const buyerId = id('buyer');
  changes.push({ entity: 'party', data: { id: buyerId, kind: 'buyer', name: 'Sample buyer', mobile: '+919000000002', village: null, gstin: null, openingBalancePaise: -2_500_000, creditLimitPaise: null, hidden: false } });

  const buy = (farmId: string, days: number, productId: string, kg: number, rupees: number, extra = {}) => {
    const receipt = fact('receipt', ago(days), { productId, quantity: kg * 1000, ...extra }, undefined, farmId);
    money(
      'purchase',
      ago(days),
      { totalPaise: rupees * 100, payment: 'credit', dealerId: dealer.id },
      undefined,
      receipt.id,
    );
  };

  /** `pace` is grams gained per day; `ratio` is feed given per gram gained; `survival` is the share harvested. */
  const grow = (
    pondId: string,
    startedDaysAgo: number,
    lengthDays: number,
    options: { pace: number; ratio: number; survival: number; stocked: number; closed: boolean; price: number; lastDo?: number },
  ) => {
    const { pace, ratio, survival, stocked, closed, price } = options;
    const cropId = id('crop');
    const start = ago(startedDaysAgo);
    changes.push({
      entity: 'crop',
      data: {
        id: cropId,
        pondId,
        species: 'vannamei',
        status: closed ? 'closed' : 'stocked',
        startDate: start,
        stockingDate: start,
        plCount: stocked,
        hatchery: 'Sample hatchery',
      },
    });
    money('expense', start, { category: 'seed', amountPaise: stocked * 40 }, cropId);
    const weightAt = (day: number) => Math.max(0.02, Math.round(pace * Math.max(0, day - 8) * 100) / 100);
    for (let day = 14; day <= lengthDays; day += 7) {
      fact('sampling', addDays(start, day), { count: 100, totalWeightG: Math.round(weightAt(day) * 100) }, cropId);
    }
    const dailyDeaths = Math.round((stocked * (1 - survival)) / 112);
    for (let day = 1; day <= lengthDays; day++) {
      const date = addDays(start, day);
      // Feed follows growth, rising a little with size, so the ratio stays believable at every age.
      const gained = weightAt(day) - weightAt(day - 1);
      const grams = Math.round((stocked * survival * gained * ratio * (0.8 + (0.4 * day) / 112)) / 100) * 100;
      if (grams > 0) fact('feed', date, { mealNo: 1, quantityG: grams, productId: feed }, cropId);
      if (day % 5 === 0) fact('mortality', date, { count: dailyDeaths * 5 }, cropId);
      const isLast = day === lengthDays;
      fact(
        'water',
        date,
        {
          session: 'morning',
          doMgL: isLast && options.lastDo ? options.lastDo : Math.round((5.2 + Math.sin(day / 6) * 0.6) * 10) / 10,
          ph: Math.round((7.95 + Math.sin(day / 9) * 0.2) * 100) / 100,
          tempC: Math.round((28.8 + Math.sin(day / 13) * 1.4) * 10) / 10,
        },
        cropId,
      );
      if (day % 30 === 0) {
        money('expense', date, { category: 'power', amountPaise: stocked * 9 }, cropId);
        money('expense', date, { category: 'labour', amountPaise: 1_200_000 }, cropId);
        fact('treatment', date, { productId: mineral, quantity: 4000, withdrawalDays: 0 }, cropId);
        if (day === 60) fact('lab', date, { test: 'antibiotic', result: 'clear', lab: 'Sample lab', reportNo: 'S-60' }, cropId);
      }
    }
    if (options.lastDo) {
      const critical = options.lastDo < 3;
      const date = addDays(start, lengthDays);
      // A night without oxygen is followed by deaths in the morning.
      if (critical) fact('mortality', date, { count: Math.round(stocked * 0.03), symptoms: 'Found at the edge after low oxygen' }, cropId);
      changes.push({
        entity: 'alert',
        data: {
          id: `alert-${cropId}`,
          pondId,
          cropId,
          parameter: 'doMgL',
          breach: 'low',
          severity: critical ? 'critical' : 'warning',
          value: options.lastDo,
          limit: critical ? 3 : 4,
          date,
          raisedAt: `${date}T00:35:00Z`,
          clearedAt: null,
          // One seen, one still waiting.
          ackedAt: critical ? null : `${date}T01:10:00Z`,
          ackedBy: null,
        },
      });
    }
    if (closed) {
      const end = addDays(start, lengthDays);
      const weight = weightAt(lengthDays);
      const alive = stocked * survival;
      const grams = Math.round((alive * weight) / 1000) * 1000;
      const harvest = fact('harvest', end, { weightG: grams, countPerKg: Math.round(1000 / weight), final: true }, cropId);
      money(
        'harvest_money',
        end,
        { pricePerKgPaise: price, deductionsPaise: 900_000, buyerId },
        cropId,
        harvest.id,
      );
      sold.push([end, (grams / 1000) * price - 900_000]);
    } else {
      money('expected_price', today, { pricePerKgPaise: price, deductionBp: 300 }, cropId);
    }
  };

  /** Date and amount of each harvest sold. */
  const sold: [string, number][] = [];
  const farms = [
    { name: 'Sample farm North', place: 'Bhimavaram', ponds: [1.5, 2, 1, 1.5, 2], feedKg: [18_000, 14_000] },
    { name: 'Sample farm South', place: 'Narsapur', ponds: [1, 1.5, 2], feedKg: [7_000, 6_000] },
  ];
  let pondNumber = 0;
  const ponds: string[] = [];
  for (const f of farms) {
    const farmId = id('farm');
    changes.push({ entity: 'farm', data: { id: farmId, name: f.name, place: f.place } });
    const [first, second] = f.feedKg as [number, number];
    buy(farmId, 330, feed, first, first * 82);
    buy(farmId, 150, feed, second, second * 88, { batchNo: 'S-2', expiryDate: addDays(today, 40) });
    buy(farmId, 330, mineral, 300, 27_000);
    // A few bags were found spoiled at the North farm.
    if (!pondNumber) fact('count', ago(4), { productId: mineral, quantity: 270_000, reason: 'spoiled' }, undefined, farmId);
    for (const acres of f.ponds) {
      const pondId = id('pond');
      ponds.push(pondId);
      pondNumber++;
      changes.push({
        entity: 'pond',
        data: {
          id: pondId,
          farmId,
          name: `Pond ${pondNumber}`,
          areaM2: Math.round(acres * SQ_M_PER_ACRE * 100) / 100,
          createdAt: `2026-01-01T00:00:${String(pondNumber).padStart(2, '0')}.000Z`,
        },
      });
    }
  }
  money('dealer_payment', ago(40), { dealerId: dealer.id, amountPaise: 240_000_000 });

  // A finished crop on most ponds, then the running one.
  const past = [
    { pace: 0.21, ratio: 1.3, survival: 0.82, price: 33_000 },
    { pace: 0.19, ratio: 1.45, survival: 0.76, price: 31_000 },
    { pace: 0.23, ratio: 1.22, survival: 0.84, price: 34_000 },
    { pace: 0.17, ratio: 1.6, survival: 0.68, price: 29_000 },
    { pace: 0.2, ratio: 1.38, survival: 0.78, price: 32_000 },
    { pace: 0.22, ratio: 1.27, survival: 0.83, price: 33_500 },
  ];
  past.forEach((p, i) => grow(ponds[i]!, 300 - i * 4, 112, { ...p, stocked: 100_000 + i * 6_000, closed: true }));
  [
    { age: 96, pace: 0.22, ratio: 1.28, survival: 0.84 },
    { age: 74, pace: 0.18, ratio: 1.55, survival: 0.74 },
    { age: 60, pace: 0.21, ratio: 1.3, survival: 0.82, lastDo: 3.6 },
    { age: 45, pace: 0.2, ratio: 1.36, survival: 0.8, lastDo: 2.8 },
    { age: 33, pace: 0.23, ratio: 1.2, survival: 0.86 },
    { age: 21, pace: 0.19, ratio: 1.42, survival: 0.77 },
    { age: 88, pace: 0.2, ratio: 1.34, survival: 0.81 },
  ].forEach((r, i) =>
    grow(ponds[i]!, r.age, r.age, { ...r, stocked: 110_000 + i * 5_000, closed: false, price: 31_000 }),
  );

  // The buyer has paid for every harvest but the last, of which half.
  sold.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  sold.forEach(([date, amountPaise], i) =>
    money('buyer_payment', addDays(date, 6), { buyerId, amountPaise: Math.round(i === sold.length - 1 ? amountPaise / 2 : amountPaise) }),
  );

  // A power bill for the whole North farm, split over its running ponds by area.
  const areas = farms[0]!.ponds;
  const running = changes.flatMap((c) => (c.entity === 'crop' && c.data.status === 'stocked' ? [c.data] : []));
  splitPaise(9_000_000, areas).forEach((amountPaise, i) =>
    money('expense', ago(5), { category: 'power', amountPaise, note: 'Monthly power bill', shared: { id: 'demo-shared-1', by: 'area' } }, running.find((c) => c.pondId === ponds[i])!.id),
  );

  // Someone is sent to the pond with the least oxygen; an earlier plan is finished.
  const [technician] = VISITORS;
  const visit = (pondId: string, start: number, data: Pick<VisitPlan, 'reason' | 'days' | 'status'> & Partial<VisitPlan>) =>
    changes.push({
      entity: 'visit',
      data: { id: id('visit'), pondId, personId: technician!.id, person: technician, startDate: ago(start), every: 1, done: [], ...data },
    });
  const wrote = (back: number, found: string, advice: string) => ({
    date: ago(back), found, advice, doneAt: `${ago(back)}T04:30:00Z`, doneBy: technician!.id, author: technician,
  });
  visit(ponds[3]!, 1, {
    reason: 'Low oxygen at night',
    days: 4,
    status: 'open',
    alertId: changes.flatMap((c) => (c.entity === 'alert' && c.data.pondId === ponds[3] ? [c.data.id] : []))[0],
    done: [wrote(1, 'Two of four aerators were off after midnight', 'Repair the timer; run all four until sunrise')],
  });
  visit(ponds[1]!, 20, {
    reason: 'Slow growth',
    days: 2,
    status: 'solved',
    closedOn: ago(18),
    done: [wrote(20, 'Feed left in the trays', 'Give a tenth less feed for three days'), wrote(19, 'Trays empty after an hour', 'Go back to the usual feed')],
  });
  return changes;
}

const VISITORS = [
  { id: 'demo-technician', name: 'Sample technician', role: 'technician', ref: '0006' },
  { id: 'demo-worker', name: 'Sample worker', role: 'worker', ref: '0003' },
];

/** Whom the sample's owner can send. */
export const demoVisitors = (today: string): Visitor[] => {
  const ponds = demoChanges(today).flatMap((c) => (c.entity === 'pond' ? [c.data.id] : []));
  return VISITORS.map((v) => ({ ...v, ponds }));
};
