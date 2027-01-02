import assert from 'node:assert/strict';
import test from 'node:test';
import { Dataset, demoChanges, peopleAtWork } from '@aquaflow/farm';
import { Can, mayDecide, mayOpen, menuPages, PAGES, Permission, PERMISSIONS } from '../lib/access';
import { bare, byUnit } from '../lib/format';
import { parseScaled } from '../lib/ops';
import { productRows, recordsHref, registerRows } from '../lib/records';
import { parseArea, signupBody, SignupForm, signupProblem } from '../lib/signup';
import { findSettings, settingGroups } from '../lib/settings';
import { sameOrigin, singleFlight, visitorAddress } from '../lib/server/security';
import { DICTIONARIES, translator } from '../lib/i18n';
import { ACCENTS, BOOT_SCRIPT, LANGUAGE_KEY, STORAGE_KEY, SURFACES, themeCss } from '../lib/theme';

/** WCAG 2 contrast ratio of two #rrggbb colours. */
function contrast(a: string, b: string): number {
  const light = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [high, low] = [light(a), light(b)].sort((x, y) => y - x);
  return (high! + 0.05) / (low! + 0.05);
}

test('text is readable in every theme and mode (4.5:1)', () => {
  for (const mode of ['light', 'dark'] as const) {
    const s = SURFACES[mode];
    for (const ground of [s.surface, s.page]) {
      for (const ink of [s.ink, s.ink2, s.good, s.bad]) {
        assert.ok(contrast(ink, ground) >= 4.5, `${mode} ${ink} on ${ground}`);
      }
    }
    for (const [name, accent] of Object.entries(ACCENTS)) {
      const a = accent[mode];
      assert.ok(contrast(a.onAccent, a.accent) >= 4.5, `${mode} ${name} button`);
      assert.ok(contrast(a.accent, s.surface) >= 4.5, `${mode} ${name} link on surface`);
      assert.ok(contrast(a.accent, s.page) >= 4.5, `${mode} ${name} link on page`);
    }
  }
});

test('chart series keep their colour whatever the theme', () => {
  const css = themeCss();
  for (const name of Object.keys(ACCENTS)) {
    assert.match(css, new RegExp(`\\[data-accent="${name}"\\]\\{--accent:#[0-9a-f]{6};--on-accent:#[0-9a-f]{6};\\}`));
  }
  assert.match(css, /--series-1:#2a78d6/);
  assert.match(css, /--status-critical:#d03b3b/);
});

test('both languages fill the same placeholders', () => {
  const names = (value: string) => (value.match(/\{\w+\}/g) ?? []).sort();
  for (const key of Object.keys(DICTIONARIES.en) as (keyof typeof DICTIONARIES.en)[]) {
    assert.ok(DICTIONARIES.te[key].trim(), key);
    assert.deepEqual(names(DICTIONARIES.te[key]), names(DICTIONARIES.en[key]), key);
  }
  assert.equal(translator('en')('fromPonds', { n: 2, total: 5 }), 'From 2 of 5 ponds');
});

test('only this site may post', () => {
  assert.equal(sameOrigin('http://localhost:3200', 'localhost:3200'), true);
  assert.equal(sameOrigin('https://evil.example', 'localhost:3200'), false);
  assert.equal(sameOrigin(null, 'localhost:3200'), false);
  assert.equal(sameOrigin('null', 'localhost:3200'), false);
});

test('the API is told the address the proxy saw, never one the visitor wrote', () => {
  assert.equal(visitorAddress('203.0.113.7', '1'), '203.0.113.7');
  assert.equal(visitorAddress('10.9.9.9, 203.0.113.7', '1'), '203.0.113.7');
  assert.equal(visitorAddress('10.9.9.9, 203.0.113.7, 198.51.100.2', '2'), '203.0.113.7');
  assert.equal(visitorAddress('2001:db8::1', '1'), '2001:db8::1');
  // No proxy, a wrong setting, too short a chain, or not an address.
  for (const [header, proxies] of [[null, '1'], ['203.0.113.7', '0'], ['203.0.113.7', undefined], ['203.0.113.7', 'yes'], ['203.0.113.7', '2'], ['unknown', '1']] as const)
    assert.equal(visitorAddress(header, proxies), null, `${header} ${proxies}`);
});

test('requests that arrive together share one refresh; a failure is not kept', async () => {
  const once = singleFlight<number>(50);
  let calls = 0;
  const work = async () => ++calls;
  assert.deepEqual(await Promise.all([once('a', work), once('a', work)]), [1, 1]);
  assert.equal(await once('a', work), 1);
  assert.equal(await once('b', work), 2);
  await assert.rejects(once('c', async () => Promise.reject(new Error('no'))));
  assert.equal(await once('c', work), 3);
});

test('each measure keeps its decimals, so that columns line up', () => {
  assert.deepEqual([bare('ratio', 1.3), bare('g', 6.8), bare('percent', 83.57), bare('paisePerKg', 17600)], ['1.30', '6.80', '83.6', '176.00']);
  assert.equal(byUnit('gPerDay', 0.2), '0.20 g');
});

test('the first paint is English and light unless the viewer picked otherwise', () => {
  const paint = (saved: Record<string, string>) => {
    const root = { lang: 'en', dataset: {} as Record<string, string> };
    new Function('localStorage', 'document', BOOT_SCRIPT)({ getItem: (k: string) => saved[k] ?? null }, { documentElement: root });
    return root;
  };
  assert.equal(paint({}).lang, 'en');
  assert.equal(paint({}).dataset.mode, 'light');
  assert.equal(paint({ [STORAGE_KEY]: '{"mode":"dark"}' }).dataset.mode, 'dark');
  // Saved without being asked by earlier versions.
  assert.equal(paint({ [STORAGE_KEY]: '{"language":"te","mode":"dark"}' }).lang, 'en');
  assert.equal(paint({ [LANGUAGE_KEY]: 'te' }).lang, 'te');
});

test('settings lists and finds only what the person may open', () => {
  const of = (...held: Permission[]): Can => (p) => held.includes(p);
  const farmOn = ['core', 'network', 'farm_shrimp'];
  const places = (can: Can, packs = farmOn) => settingGroups(can, packs).flatMap(([, p]) => p.map((x) => x.href));
  const worker = settingGroups(of('farm.view', 'entry.create'), farmOn);
  assert.deepEqual(places(of('farm.view', 'entry.create')), [
    '/settings/profile', '/settings/security', '/settings/display', '/alerts', '/company', '/help', '/help#issue',
  ]);
  const owner = settingGroups(of(...PERMISSIONS), farmOn);
  assert.ok(places(of(...PERMISSIONS)).includes('/team'));
  assert.ok(!places(of(...PERMISSIONS), ['core']).includes('/alerts'));
  const find = (groups: typeof owner, words: string) => findSettings(groups, words).map((f) => `${f.place.href} ${f.setting ?? ''}`.trim());
  assert.ok(find(owner, 'rename COMPANY').includes('/company renameCompany'));
  // Either language finds it, whatever the page is shown in.
  assert.ok(find(owner, 'భాష').includes('/settings/display language'));
  assert.ok(find(owner, 'role').includes('/team roleWord'));
  assert.ok(!find(worker, 'role').includes('/team roleWord'));
  assert.deepEqual(find(owner, '  '), []);
  assert.deepEqual(find(owner, 'zzz'), []);
});

test('each role is offered only its own pages and decisions', () => {
  const of = (...held: Permission[]): Can => (p) => held.includes(p);
  const farmOn = ['core', 'network', 'farm_shrimp'];
  const menu = (can: Can, packs = farmOn) => menuPages(can, packs).map((p) => p.href);
  const worker = of('farm.view', 'entry.create');
  const storekeeper = of('farm.view', 'stock.manage');
  const accountant = of('farm.view', 'money.view', 'money.edit');
  assert.deepEqual(menu(worker), ['/', '/today', '/alerts', '/visits', '/records', '/monthly', '/company', '/settings']);
  assert.deepEqual(menu(storekeeper), ['/', '/records', '/monthly', '/stock', '/company', '/settings']);
  assert.deepEqual(menu(accountant), ['/', '/review', '/records', '/monthly', '/ponds', '/crops', '/farms', '/money', '/parties', '/stock', '/company', '/settings']);
  assert.deepEqual(menu(of(...PERMISSIONS)), PAGES.map((p) => p.href));
  assert.equal(mayOpen('/money', worker, farmOn), false);
  assert.equal(mayOpen('/team', accountant, farmOn), false);
  assert.equal(mayOpen('/setup', worker, farmOn), false);
  // A crop's report follows the crop: open to all who see it, without money for those who may not see it.
  assert.equal(mayOpen('/crops/1/report', worker, farmOn), true);
  assert.equal(mayOpen('/crops/1/report', worker, ['core']), false);
  // A party's statement is money.
  assert.equal(mayOpen('/parties/1', accountant, farmOn), true);
  assert.equal(mayOpen('/parties/1', worker, farmOn), false);
  const manager = of('farm.view', 'farm.manage', 'crop.manage', 'entry.create', 'entry.correct', 'stock.manage');
  assert.deepEqual(menu(manager), ['/', '/today', '/review', '/alerts', '/visits', '/records', '/monthly', '/setup', '/stock', '/company', '/settings']);
  // With the farm pack off, its pages and their addresses are gone; the shop side stays.
  const everything = of(...PERMISSIONS);
  assert.deepEqual(menu(everything, ['core']), ['/money', '/parties', '/stock', '/team', '/history', '/company', '/settings']);
  assert.equal(mayOpen('/today', everything, ['core']), false);
  assert.equal(mayOpen('/crops/abc', everything, ['core']), false);
  assert.equal(mayOpen('/company', worker, ['core']), true);
  assert.equal(mayOpen('/crops/abc', worker, farmOn), true);
  assert.equal(mayOpen('/crops', worker, farmOn), false);
  // A price goes with its delivery, so keeping one needs all three.
  const supervisor = of('farm.view', 'entry.create', 'entry.correct', 'stock.manage');
  assert.equal(mayDecide('record', { type: 'feed' }, supervisor), true);
  assert.equal(mayDecide('record', { type: 'receipt' }, supervisor), false);
  assert.equal(mayDecide('money', { type: 'expense' }, supervisor), false);
  assert.equal(mayDecide('money', { type: 'expense' }, accountant), true);
});

test('typed amounts become whole numbers of the smallest unit, or nothing', () => {
  assert.equal(parseScaled('12.5', 1000), 12500);
  assert.equal(parseScaled('45,000', 100), 4500000);
  assert.equal(parseScaled('0.29', 100), 29);
  assert.equal(parseScaled('.5', 1000), 500);
  assert.equal(parseScaled('0', 1), 0);
  for (const wrong of ['', 'ten', '-4', '1.5.2', '1e3']) assert.equal(parseScaled(wrong, 100), null, wrong);
  // More places than the unit holds.
  assert.equal(parseScaled('2.5', 1), null);
  assert.equal(parseScaled('1.005', 100), null);
});

test('a new company is sent only when it is complete, with pond sizes in square metres', () => {
  assert.equal(parseArea('1', 'acre'), 4046.86);
  assert.equal(parseArea('2,5', 'cent'), 101.17);
  assert.equal(parseArea('1 acre', 'acre'), 4046.86);
  assert.equal(parseArea('50 cents', 'cent'), 2023.43);
  assert.equal(parseArea('50 cents', 'acre'), null);
  for (const bad of ['', 'abc', '0', '-1', 'Infinity', '1e3', '300']) assert.equal(parseArea(bad, 'acre'), null, bad);
  const form: SignupForm = { company: ' Ravi Aqua ', types: ['shrimp_farm'], farm: 'Main', species: 'vannamei', count: '2', unit: 'm2', size: '100', sizes: { 1: '250' } };
  assert.deepEqual(signupBody(form, 'en'), {
    companyName: 'Ravi Aqua',
    businessTypes: ['shrimp_farm'],
    language: 'en',
    species: 'vannamei',
    farmName: 'Main',
    ponds: [{ areaM2: 100 }, { areaM2: 250 }],
  });
  for (const change of [{ company: ' ' }, { types: [] }, { farm: '' }, { count: '0' }, { count: '201' }, { size: '' }]) {
    assert.equal(signupBody({ ...form, ...change }, 'en'), null, JSON.stringify(change));
  }
  assert.equal(signupProblem(form), null);
  assert.equal(signupProblem({ ...form, company: ' ' }), 'needCompany');
  assert.equal(signupProblem({ ...form, size: 'one' }), 'needSize');
  // A shop has no farm or ponds.
  assert.deepEqual(signupBody({ ...form, types: ['feed_dealer'], farm: '', count: '' }, 'te'), {
    companyName: 'Ravi Aqua',
    businessTypes: ['feed_dealer'],
    language: 'te',
  });
});

test('a figure opens its own entries: the right kind, pond and farm, newest first', () => {
  const today = '2026-12-29';
  const data = new Dataset(demoChanges(today));
  const all = registerRows(data, 'water');
  assert.ok(all.length > 0 && all.every((e) => e.record.type === 'water'));
  const dates = all.map((e) => e.record.localDate);
  assert.deepEqual(dates, [...dates].sort().reverse());
  const pond = data.ponds[0]!;
  const mine = registerRows(data, 'water', { pondId: pond.id, read: 'ph' });
  assert.ok(mine.length > 0 && mine.every((e) => e.pond?.id === pond.id && e.record.data.ph != null));
  assert.equal(registerRows(data, 'feed', { farmId: 'another farm' }).length, 0);
  // Entries of a finished crop stay in the register.
  const harvests = data.activeRecords.filter((r) => r.type === 'harvest');
  assert.equal(registerRows(data, 'harvest').length, harvests.length);

  const receipt = data.activeRecords.find((r) => r.type === 'receipt')!;
  const productId = receipt.data.productId as string;
  const history = productRows(data, productId, receipt.farmId!);
  assert.ok(history.some((e) => e.record.id === receipt.id) && history.every((e) => e.record.data.productId === productId));
  assert.equal(productRows(data, productId, 'another farm').length, 0);

  assert.equal(recordsHref('water', { read: 'ph', pond: 'p1' }), '/records?show=water&read=ph&pond=p1');
});

test('people at work: the last seven days, the latest first, on the chosen farm', () => {
  const today = '2026-12-29';
  const demo = demoChanges(today);
  const crop = new Dataset(demo).crops[0]!;
  const by = (id: string, createdBy: string, localDate: string) => ({
    entity: 'record' as const,
    data: { id, cropId: crop.id, type: 'mortality', localDate, occurredAt: `${localDate}T0${id.slice(-1)}:00:00.000Z`, data: { count: 1 }, status: 'active', createdBy },
  });
  const data = new Dataset([...demo, by('x1', 'ramu', today), by('x2', 'ramu', today), by('x3', 'sita', today), by('x4', 'old', '2026-12-22'), by('x5', 'ravi', '2026-12-23')]);
  assert.deepEqual(peopleAtWork(data, today).map((p) => [p.id, p.today]), [['sita', 1], ['ramu', 2], ['ravi', 0]]);
  assert.equal(peopleAtWork(data, today, 'another farm').length, 0);
});
