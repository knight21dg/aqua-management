'use client';

/** Adding, changing and hiding the parties of the company (blueprint 5.2). The server checks each change again. */
import { Party, PARTY_KINDS, PartyKind } from '@aquaflow/farm';
import { newId, op, optional } from '../lib/ops';
import { useFarmData } from './data';
import { ActionButton, Run } from './forms';
import { useView } from './view';

const GSTIN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const LIMIT_RUPEES = 1_000_000_000;

function useRun() {
  const { send } = useFarmData();
  return (change: ReturnType<typeof op>): Run => () => send(change);
}

/** Ten digits from what was typed, or null when it is not a mobile number. Empty gives undefined. */
export function mobileDigits(text: string | undefined): string | null | undefined {
  const typed = optional(text);
  if (typed === undefined) return undefined;
  const digits = typed.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

export function AddParty() {
  const { t } = useView();
  const { can } = useFarmData();
  const run = useRun();
  if (!can('money.edit')) return null;
  return (
    <ActionButton
      label={t('addParty')}
      fields={[
        { name: 'kind', label: t('partyKind'), kind: 'select', options: PARTY_KINDS.map((k): [string, string] => [k, t(`pt_${k}`)]) },
        { name: 'name', label: t('partyName'), kind: 'text', max: 80 },
        { name: 'mobile', label: t('mobile'), kind: 'text', tel: true, max: 14, optional: true },
        { name: 'village', label: t('village'), kind: 'text', max: 80, optional: true },
        { name: 'gstin', label: t('gstin'), kind: 'text', max: 15, optional: true },
        {
          name: 'side',
          label: t('openingSide'),
          kind: 'select',
          options: [['none', t('open_none')], ['we_owe', t('open_we_owe')], ['they_owe', t('open_they_owe')]],
          hint: t('openingHint'),
        },
        { name: 'amount', label: t('openingAmount'), kind: 'number', scale: 100, min: 0, max: LIMIT_RUPEES, optional: true },
        { name: 'limit', label: t('creditLimit'), kind: 'number', scale: 100, min: 0, max: LIMIT_RUPEES, optional: true },
      ]}
      build={({ kind, name, mobile, village, gstin, side, amount, limit }) => {
        const digits = mobileDigits(mobile as string | undefined);
        if (digits === null) return { field: 'mobile', error: t('errMobile') };
        const tax = optional(gstin as string | undefined)?.toUpperCase();
        if (tax !== undefined && !GSTIN.test(tax)) return { field: 'gstin', error: t('errGstin') };
        if (side !== 'none' && amount === undefined) return { field: 'amount', error: t('needed', { field: t('openingAmount') }) };
        const opening = side === 'none' ? 0 : (side === 'we_owe' ? 1 : -1) * (amount as number);
        const place = optional(village as string | undefined);
        return run(
          op('party.create', {
            id: newId(),
            kind,
            name,
            ...(digits ? { mobile: `+91${digits}` } : {}),
            ...(place ? { village: place } : {}),
            ...(tax ? { gstin: tax } : {}),
            ...(opening ? { openingBalancePaise: opening } : {}),
            ...(limit !== undefined ? { creditLimitPaise: limit } : {}),
          }),
        );
      }}
    />
  );
}

export function EditParty({ party }: { party: Party }) {
  const { t } = useView();
  const { can } = useFarmData();
  const run = useRun();
  if (!can('money.edit')) return null;
  const mobile = party.mobile?.replace(/^\+91/, '') ?? '';
  const limit = party.creditLimitPaise != null ? String(party.creditLimitPaise / 100) : '';
  return (
    <ActionButton
      label={t('editParty')}
      title={`${t('editParty')}: ${party.name}`}
      fields={[
        { name: 'name', label: t('partyName'), kind: 'text', max: 80, value: party.name },
        { name: 'mobile', label: t('mobile'), kind: 'text', tel: true, max: 14, optional: true, value: mobile },
        { name: 'village', label: t('village'), kind: 'text', max: 80, optional: true, value: party.village ?? '' },
        { name: 'gstin', label: t('gstin'), kind: 'text', max: 15, optional: true, value: party.gstin ?? '' },
        { name: 'limit', label: t('creditLimit'), kind: 'number', scale: 100, min: 0, max: LIMIT_RUPEES, optional: true, value: limit },
      ]}
      build={({ name, mobile: typedMobile, village, gstin, limit: typedLimit }) => {
        const digits = mobileDigits(typedMobile as string | undefined);
        if (digits === null) return { field: 'mobile', error: t('errMobile') };
        const tax = optional(gstin as string | undefined)?.toUpperCase();
        if (tax !== undefined && !GSTIN.test(tax)) return { field: 'gstin', error: t('errGstin') };
        const place = optional(village as string | undefined);
        const change: Record<string, unknown> = { id: party.id };
        // A field left out stays as it is; null clears it.
        if (name !== party.name) change.name = name;
        const mobileNow = digits ? `+91${digits}` : null;
        if (mobileNow !== (party.mobile ?? null)) change.mobile = mobileNow;
        if ((place ?? null) !== (party.village ?? null)) change.village = place ?? null;
        if ((tax ?? null) !== (party.gstin ?? null)) change.gstin = tax ?? null;
        const limitNow = typedLimit === undefined ? null : (typedLimit as number);
        if (limitNow !== (party.creditLimitPaise ?? null)) change.creditLimitPaise = limitNow;
        if (Object.keys(change).length === 1) return { field: 'name', error: t('noChange') };
        return run(op('party.update', change));
      }}
    />
  );
}

/** Hides a party that is no longer used, or shows it again. Its history stays either way. */
export function HideParty({ party }: { party: Party }) {
  const { t } = useView();
  const { can } = useFarmData();
  const run = useRun();
  if (!can('money.edit')) return null;
  return (
    <ActionButton
      label={party.hidden ? t('showParty') : t('hideParty')}
      title={`${party.hidden ? t('showParty') : t('hideParty')}: ${party.name}`}
      note={party.hidden ? undefined : t('partyHiddenNote')}
      submit={party.hidden ? t('showParty') : t('hideParty')}
      build={() => run(op(party.hidden ? 'party.show' : 'party.hide', { id: party.id }))}
    />
  );
}

