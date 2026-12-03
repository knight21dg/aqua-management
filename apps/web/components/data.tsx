'use client';

/** Loads the company's data once and works out the figures every page shares. */
import {
  Change,
  cropViews,
  CropView,
  Dataset,
  demoChanges,
  stockBook,
  StockBook,
} from '@aquaflow/farm';
import { useRouter } from 'next/navigation';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { localToday } from '../lib/format';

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
  changes: Change[];
  today: string;
  demo: boolean;
  at: Date;
}

export interface FarmData {
  company: string;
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
      setLoaded({ company: '', changes: demoChanges(today), today, demo: true, at: new Date() });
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
        router.replace('/login?denied=1');
        return;
      }
      if (!response.ok) throw new Error(String(response.status));
      const body = (await response.json()) as { company: string; changes: Change[] };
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

  const computed = useMemo(() => {
    if (!loaded) return null;
    const data = new Dataset(loaded.changes);
    const stock = stockBook(data);
    return { data, stock, views: cropViews(data, stock, loaded.today) };
  }, [loaded]);

  const value = useMemo<FarmData | null>(() => {
    if (!loaded || !computed) return null;
    return {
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
  }, [loaded, computed, farmId, reload, busy, error]);

  // A failed refresh keeps the figures already shown.
  if (!value) return <>{error ? failed(() => void reload()) : loading}</>;
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useFarmData() {
  const value = useContext(Context);
  if (!value) throw new Error('DataProvider is missing');
  return value;
}
