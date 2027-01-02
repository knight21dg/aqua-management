'use client';

/** Parts of the settings pages: the person, a row with what is set now, and the way back. */
import Link from 'next/link';
import { ReactNode, useCallback, useEffect, useState } from 'react';
import { change } from '../lib/company';
import { Sent, useFarmData } from './data';
import { useView } from './view';

export interface Me {
  mobile: string;
  name: string | null;
}

/** The signed-in person. Without an answer the page shows the rest; its buttons still work. */
export function useMe() {
  const { demo, reload } = useFarmData();
  const [me, setMe] = useState<Me | null>(null);
  const load = useCallback(async () => {
    if (demo) return;
    const response = await fetch('/api/me', { cache: 'no-store' }).catch(() => null);
    if (response?.ok) setMe(((await response.json()) as { user: Me }).user);
  }, [demo]);
  useEffect(() => {
    void load();
  }, [load]);

  const rename = async (name: string): Promise<Sent> => {
    const sent = await change('/api/me', { name });
    if (sent.ok) {
      await load();
      // The names beside entries are part of the figures.
      reload();
    }
    return sent;
  };
  return { me, rename };
}

/** One setting: what it is, what it is now, and the button that changes it. */
export function Row({ label, value, note, children }: { label: string; value?: ReactNode; note?: string; children?: ReactNode }) {
  return (
    <li>
      <div>
        <strong>{label}</strong>
        {value !== undefined && <span>{value}</span>}
        {note && <small>{note}</small>}
      </div>
      {children}
    </li>
  );
}

export function BackToSettings() {
  const { t } = useView();
  return (
    <p className="no-print">
      <Link href="/settings">‹ {t('setBack')}</Link>
    </p>
  );
}
