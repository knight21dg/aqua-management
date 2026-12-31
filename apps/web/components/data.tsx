'use client';

/** Loads the company's data once and works out the figures every page shares. */
import {
  attentionList,
  AttentionItem,
  Change,
  cropViews,
  CropView,
  Dataset,
  demoChanges,
  demoVisitors,
  stockBook,
  StockBook,
  Visitor,
} from '@aquaflow/farm';
import { useRouter } from 'next/navigation';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Can, FARM_PACK, Permission, PERMISSIONS } from '../lib/access';
import { localToday } from '../lib/format';
import type { Op } from '../lib/ops';

export const DEMO_KEY = 'aquaflow-demo';

export const isDemoChosen = () => {
  try {
    return sessionStorage.getItem(DEMO_KEY) === '1';
  } catch {
    return false;
  }
};

export const chooseDemo = (on: boolean) => {
  try {
    if (on) sessionStorage.setItem(DEMO_KEY, '1');
    else sessionStorage.removeItem(DEMO_KEY);
  } catch {
    // Without storage the sample cannot be remembered across pages.
  }
};

interface Loaded {
  company: string;
  role: string;
  permissions: string[];
  /** The packs the company has on. */
  packs: string[];
  userId: string;
  /** The name this person gave, if any. */
  name: string | null;
  changes: Change[];
  /** Whom this person can send to a pond. */
  visitors: Visitor[];
  today: string;
  demo: boolean;
  at: Date;
}

/** What happened to a change. `held` is saved but waits for a decision. */
export type Sent = { ok: true; held?: string } | { ok: false; reason: string };

export interface FarmData {
  company: string;
  role: string;
  userId: string;
  name: string | null;
  can: Can;
  packs: string[];
  /** Sends one change, then reads the figures again. */
  send: (op: Op) => Promise<Sent>;
  /** What waits for this person, most pressing first. */
  attention: AttentionItem[];
  /** Whom this person can send to a pond. Empty for those who do not plan visits. */
  visitors: Visitor[];
  demo: boolean;
  today: string;
  data: Dataset;
  stock: StockBook;
  /** Crops of the chosen farm, or of all farms. */
  views: CropView[];
  allViews: CropView[];
  /** '' means all farms. */
  farmId: string;
  setFarmId: (id: string) => void;
  reload: () => void;
  loadedAt: Date;
  refreshing: boolean;
  /** The last refresh failed; the figures shown are the older ones. */
  refreshFailed: boolean;
}

const Context = createContext<FarmData | null>(null);

export function DataProvider({
  children,
  loading,
  failed,
}: {
  children: ReactNode;
  loading: ReactNode;
  failed: (retry: () => void) => ReactNode;
}) {
  const router = useRouter();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState(false);
  const [farmId, setFarmId] = useState('');
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    setError(false);
    const today = localToday();
    if (isDemoChosen()) {
      // The sample shows the owner's view.
      setLoaded({ company: '', role: 'owner', permissions: [...PERMISSIONS], packs: ['core', 'network', FARM_PACK], userId: '', name: null, changes: demoChanges(today), visitors: demoVisitors(today), today, demo: true, at: new Date() });
      return;
    }
    setBusy(true);
    try {
      const response = await fetch('/api/snapshot', { cache: 'no-store' });
      if (response.status === 401) {
        router.replace('/login');
        return;
      }
      if (response.status === 403) {
        const code = ((await response.json().catch(() => null)) as { code?: string } | null)?.code;
        router.replace(code === 'COMPANY_SUSPENDED' ? '/login?paused=1' : '/login?denied=1');
        return;
      }
      if (!response.ok) throw new Error(String(response.status));
      const body = (await response.json()) as Pick<Loaded, 'company' | 'role' | 'permissions' | 'packs' | 'userId' | 'name' | 'changes' | 'visitors'>;
      setLoaded({ ...body, today, demo: false, at: new Date() });
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }, [router]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const send = useCallback(
    async (change: Op): Promise<Sent> => {
      if (isDemoChosen()) return { ok: false, reason: 'demo' };
      try {
        const response = await fetch('/api/ops', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ops: [change] }),
        });
        if (response.status === 401) {
          router.replace('/login');
          return { ok: false, reason: 'signed_out' };
        }
        if (!response.ok) return { ok: false, reason: 'unreachable' };
        const [result] = ((await response.json()) as { results: { status: string; reason?: string }[] }).results;
        if (!result || result.status === 'rejected') return { ok: false, reason: result?.reason ?? 'invalid' };
        await reload();
        return { ok: true, held: result.status === 'applied' ? undefined : (result.reason ?? 'held') };
      } catch {
        // It may or may not have arrived; sending the same change again is safe.
        return { ok: false, reason: 'unreachable' };
      }
    },
    [reload, router],
  );

  const computed = useMemo(() => {
    if (!loaded) return null;
    const data = new Dataset(loaded.changes);
    const stock = stockBook(data);
    return { data, stock, views: cropViews(data, stock, loaded.today) };
  }, [loaded]);

  const value = useMemo<FarmData | null>(() => {
    if (!loaded || !computed) return null;
    const can = (p: Permission) => loaded.permissions.includes(p);
    // Stock costs are money; without sight of it they cannot be judged.
    const attention = attentionList(computed.data, computed.views, loaded.today, farmId).filter(
      (i) => can('money.view') || (i.kind !== 'stockCost' && i.kind !== 'unbought'),
    );
    return {
      role: loaded.role,
      userId: loaded.userId,
      name: loaded.name,
      can,
      packs: loaded.packs,
      send,
      attention,
      visitors: loaded.visitors,
      company: loaded.company,
      demo: loaded.demo,
      today: loaded.today,
      data: computed.data,
      stock: computed.stock,
      views: computed.views.filter((v) => !farmId || v.pond.farmId === farmId),
      allViews: computed.views,
      farmId,
      setFarmId,
      reload: () => void reload(),
      loadedAt: loaded.at,
      refreshing: busy,
      refreshFailed: error,
    };
  }, [loaded, computed, farmId, reload, busy, error, send]);

  // A failed refresh keeps the figures already shown.
  if (!value) return <>{error ? failed(() => void reload()) : loading}</>;
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useFarmData() {
  const value = useContext(Context);
  if (!value) throw new Error('DataProvider is missing');
  return value;
}
