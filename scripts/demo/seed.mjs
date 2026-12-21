// Loads sample data for a demonstration, through the same API the apps use.
// Needs the API running locally with OTP_SENDER=test. Every name and figure here is made up.
import { randomUUID } from 'node:crypto';

const API = process.env.API_URL ?? 'http://127.0.0.1:3100/api/v1';
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(API)) throw new Error('Sample data is for a local API only');

const OWNER = '9000000001';
const STAFF = [
  ['9000000002', 'manager'],
  ['9000000003', 'worker'],
  ['9000000004', 'accountant'],
  ['9000000005', 'supervisor'],
  ['9000000006', 'technician'],
  ['9000000007', 'storekeeper'],
];
// These work at one farm; the others see the whole company.
const FARM_STAFF = ['supervisor', 'worker', 'technician'];

async function call(method, path, { body, token, headers } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${text}`);
  return text ? JSON.parse(text) : null;
}

async function login(mobile) {
  await call('POST', '/auth/otp/send', { body: { mobile } });
  return call('POST', '/auth/otp/verify', { body: { mobile, code: '123456', deviceId: randomUUID() } });
}

const day = (ago) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10);
const at = (ago, hour) => {
  const moment = new Date(`${day(ago)}T${String(hour).padStart(2, '0')}:00:00+05:30`);
  return new Date(Math.min(moment.getTime(), Date.now())).toISOString();
};

// Staff are invited by the owner and join by signing in. Someone who has already joined is left alone.
async function addStaff(token, farmId) {
  for (const [mobile, role] of STAFF) {
    const person = await login(mobile);
    const me = await call('GET', '/me', { token: person.accessToken });
    if (me.companies.length) continue;
    const scopes = FARM_STAFF.includes(role) ? [{ kind: 'farm', targetId: farmId }] : [{ kind: 'company' }];
    const invite = await call('POST', '/invites', { token, body: { mobile, role, scopes } });
    await call('POST', `/me/invites/${invite.id}/accept`, { token: person.accessToken });
  }
}

function printAccounts() {
  console.log(`  owner       ${OWNER}`);
  for (const [mobile, role] of STAFF) console.log(`  ${role.padEnd(11)} ${mobile}`);
}

const owner = await login(OWNER);
const existing = await call('GET', '/me', { token: owner.accessToken });
if (existing.companies.length) {
  const sample = existing.companies.find((c) => c.name.endsWith('(sample)'));
  if (sample) {
    const { accessToken } = await call('POST', '/auth/tenants/switch', { token: owner.accessToken, body: { tenantId: sample.tenantId ?? sample.id } });
    const page = await call('GET', '/sync/pull?cursor=0', { token: accessToken });
    await addStaff(accessToken, page.changes.find((c) => c.entity === 'farm').data.id);
    console.log('Sample data is already there. Any missing staff were added. Sign in with code 123456:');
    printAccounts();
  }
  process.exit(0);
}

const company = await call('POST', '/tenants', {
  token: owner.accessToken,
  headers: { 'idempotency-key': randomUUID() },
  body: {
    companyName: 'Sri Lakshmi Aqua (sample)',
    farmName: 'Bhimavaram Farm',
    species: 'vannamei',
    ponds: [
      { name: 'Pond 1', areaM2: 4047 },
      { name: 'Pond 2', areaM2: 4047 },
      { name: 'Pond 3', areaM2: 6070 },
      { name: 'Pond 4', areaM2: 4047 },
    ],
  },
});
const token = company.accessToken;

async function pull() {
  const changes = [];
  for (let cursor = 0, more = true; more; ) {
    const page = await call('GET', `/sync/pull?cursor=${cursor}`, { token });
    changes.push(...page.changes);
    ({ cursor, more } = page);
  }
  return changes;
}

const queue = [];
const op = (type, data) => queue.push({ opId: randomUUID(), type, data });

async function send() {
  while (queue.length) {
    const { results } = await call('POST', '/sync/push', { token, body: { ops: queue.splice(0, 40) } });
    const bad = results.find((r) => r.status === 'rejected');
    if (bad) throw new Error(`Sample data was rejected: ${JSON.stringify(bad)}`);
  }
}

const start = await pull();
const farmId = start.find((c) => c.entity === 'farm').data.id;
const ponds = start
  .filter((c) => c.entity === 'pond')
  .map((c) => c.data)
  .sort((a, b) => a.name.localeCompare(b.name));

op('settings.save', { farmId, reminderTime: '18:00', limits: { doMin: 4, doCritical: 3, phMin: 7.5, phMax: 8.5 } });

const dealer = randomUUID();
op('party.create', { id: dealer, kind: 'dealer', name: 'Godavari Feeds', village: 'Bhimavaram', mobile: '+919000000010' });
op('party.create', { id: randomUUID(), kind: 'buyer', name: 'Coastal Exports', village: 'Kakinada', mobile: '+919000000011' });

const feed = randomUUID();
op('product.create', { id: feed, name: 'Grower feed 2S', type: 'feed', unit: 'kg' });
const probiotic = randomUUID();
op('product.create', { id: probiotic, name: 'Pond probiotic', type: 'probiotic', unit: 'kg' });

const receipt = (productId, kg, rupees, ago, batchNo) =>
  op('record.create', {
    id: randomUUID(),
    farmId,
    type: 'receipt',
    localDate: day(ago),
    occurredAt: at(ago, 9),
    data: { productId, quantity: kg * 1000, batchNo },
    money: { id: randomUUID(), totalPaise: rupees * 100, payment: 'credit', dealerId: dealer },
  });
receipt(feed, 9000, 810000, 131, 'B-101');
receipt(feed, 5000, 465000, 40, 'B-118');
receipt(probiotic, 60, 27000, 40, 'P-07');

// Pond 4 finished a crop; ponds 1 to 3 are growing.
const crops = [
  { pond: ponds[0], age: 72, pl: 120000 },
  { pond: ponds[1], age: 51, pl: 110000 },
  { pond: ponds[2], age: 28, pl: 180000 },
  { pond: ponds[3], age: 130, pl: 100000, harvestedAgo: 8 },
];

for (const [n, c] of crops.entries()) {
  const cropId = randomUUID();
  c.id = cropId;
  op('crop.start', {
    id: cropId,
    pondId: c.pond.id,
    species: 'vannamei',
    startDate: day(c.age),
    stocking: { date: day(c.age), plCount: c.pl, hatchery: 'Sample Hatchery' },
  });
  const entry = (type, ago, hour, data, extra = {}) =>
    op('record.create', { id: randomUUID(), cropId, type, localDate: day(ago), occurredAt: at(ago, hour), data, ...extra });

  const last = c.harvestedAgo ?? 0;
  for (let ago = c.age - 1; ago >= last; ago--) {
    const doc = c.age - ago;
    const daily = Math.round((c.pl / 100000) * Math.min(6000 + doc * 420, 34000));
    const meal = Math.round(daily / 3 / 100) * 100;
    for (const [mealNo, hour] of [[1, 6], [2, 11], [3, 17]]) {
      // Today's later meals are still to be given.
      if (ago === 0 && mealNo > 1) continue;
      entry('feed', ago, hour, { mealNo, quantityG: meal, productId: feed });
    }
    const low = ago === 0 && n === 1;
    entry('water', ago, 6, {
      session: 'morning',
      doMgL: low ? 2.8 : (46 + (doc % 5) * 2) / 10,
      ph: (78 + (doc % 4)) / 10,
      tempC: 28 + (doc % 3),
      salinityPpt: 15,
    });
    if (doc % 6 === 0) entry('mortality', ago, 7, { count: 40 + (doc % 30) });
    if (doc >= 30 && doc % 10 === 0) {
      const grams = Math.min((doc - 20) * 0.28, 25);
      entry('sampling', ago, 8, { count: 50, totalWeightG: Math.round(grams * 50) });
    }
  }

  const expense = (category, rupees, ago, note) =>
    op('money.create', {
      id: randomUUID(),
      cropId,
      type: 'expense',
      localDate: day(ago),
      occurredAt: at(ago, 12),
      data: { category, amountPaise: rupees * 100, note },
    });
  expense('seed', Math.round(c.pl * 0.35), c.age - 1, 'PL purchase');
  expense('power', 18000, Math.max(c.age - 25, last + 1), 'Aerator power bill');
  expense('labour', 12000, Math.max(c.age - 27, last + 1), 'Monthly wages');

  if (c.harvestedAgo) {
    entry('harvest', c.harvestedAgo, 16, { weightG: 2_600_000, countPerKg: 40, final: true, buyer: 'Coastal Exports' }, {
      money: { id: randomUUID(), pricePerKgPaise: 39000, deductionsPaise: 850000 },
    });
  } else {
    op('money.create', {
      id: randomUUID(),
      cropId,
      type: 'expected_price',
      localDate: day(0),
      occurredAt: at(0, 6),
      data: { pricePerKgPaise: 36000, deductionBp: 200 },
    });
    for (const [slot, time] of [['1', '06:00'], ['2', '11:00'], ['3', '17:00']]) {
      op('plan.save', { id: randomUUID(), pondId: c.pond.id, type: 'feed', slot, time, graceMinutes: 60, needsCheck: false });
    }
    op('plan.save', { id: randomUUID(), pondId: c.pond.id, type: 'water', slot: 'morning', time: '06:00', graceMinutes: 90, needsCheck: true });
  }
}

op('money.create', {
  id: randomUUID(),
  type: 'dealer_payment',
  localDate: day(12),
  occurredAt: at(12, 15),
  data: { dealerId: dealer, amountPaise: 500000 * 100, note: 'Part payment' },
});
await send();

await addStaff(token, farmId);

console.log('Sample data loaded. Sign in with code 123456:');
printAccounts();
