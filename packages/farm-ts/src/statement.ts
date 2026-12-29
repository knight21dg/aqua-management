/** The account of one buyer or dealer over a period, to hand over or send (MNY-04). */
import { Dataset, num } from './dataset';
import { buyerBalance, buyerEntries, dealerBalance, dealerEntries, saleOf } from './ledger';
import type { Fact, Money, Party, PartyKind } from './types';

/** A buyer owes the company; the company owes a dealer or supplier. Others keep no running account. */
export type AccountSide = 'buyer' | 'dealer';
export const accountSide = (kind: PartyKind): AccountSide | null =>
  kind === 'buyer' ? 'buyer' : kind === 'dealer' || kind === 'supplier' ? 'dealer' : null;

export interface StatementLine {
  id: string;
  date: string;
  kind: 'sale' | 'purchase' | 'payment';
  /** Adds to what is owed. */
  billPaise: number;
  /** Takes off what is owed. */
  paidPaise: number;
  /** Owed after this line. Below zero, paid in advance. */
  balancePaise: number;
  entry: Money;
  /** The harvest sold or the delivery bought. */
  goods: Fact | null;
}

export interface Statement {
  side: AccountSide;
  /** Owed before the first day, from the opening balance and every earlier entry. */
  openingPaise: number;
  billedPaise: number;
  paidPaise: number;
  closingPaise: number;
  lines: StatementLine[];
  /** Entries of this party that wait for a decision and are not counted. */
  held: number;
  /** Sales typed with this buyer's name but never put in the account, so missing here. */
  unnamed: number;
}

const plain = (name: unknown) => (typeof name === 'string' ? name.trim().toLowerCase().replace(/\s+/g, ' ') : '');

/** From and to are days that count; empty means from the start, or up to the last entry. */
export function partyStatement(data: Dataset, party: Party, from = '', to = ''): Statement | null {
  const side = accountSide(party.kind);
  if (!side) return null;
  const buyer = side === 'buyer';
  const entries = buyer ? buyerEntries(data, party.id) : dealerEntries(data, party.id);
  const billOf = (m: Money) => (m.type === 'harvest_money' ? saleOf(data, m) : m.type === 'purchase' ? num(m, 'totalPaise') : 0);
  const paidOf = (m: Money) => (m.type === 'harvest_money' || m.type === 'purchase' ? 0 : num(m, 'amountPaise'));

  // An opening balance is written from the company's side: below zero, the buyer owes.
  let balance = buyer ? 0 - party.openingBalancePaise : party.openingBalancePaise;
  for (const m of entries) if (from && m.localDate < from) balance += billOf(m) - paidOf(m);
  const openingPaise = balance;

  const lines = entries
    .filter((m) => (!from || m.localDate >= from) && (!to || m.localDate <= to))
    .map((m): StatementLine => {
      const billPaise = billOf(m);
      const paidPaise = paidOf(m);
      balance += billPaise - paidPaise;
      return {
        id: m.id,
        date: m.localDate,
        kind: m.type === 'harvest_money' ? 'sale' : m.type === 'purchase' ? 'purchase' : 'payment',
        billPaise,
        paidPaise,
        balancePaise: balance,
        entry: m,
        goods: data.find('record', m.recordId) ?? null,
      };
    });

  const inPeriod = (m: Money) => !to || m.localDate <= to;
  return {
    side,
    openingPaise,
    billedPaise: lines.reduce((sum, l) => sum + l.billPaise, 0),
    paidPaise: lines.reduce((sum, l) => sum + l.paidPaise, 0),
    closingPaise: balance,
    lines,
    held: data.heldMoney.filter(
      (m) => inPeriod(m) && m.data[buyer ? 'buyerId' : 'dealerId'] === party.id && !(m.type === 'purchase' && m.data.payment !== 'credit'),
    ).length,
    unnamed: buyer
      ? data.activeMoney.filter(
          (m) => inPeriod(m) && m.type === 'harvest_money' && !m.data.buyerId && plain(data.find('record', m.recordId)?.data.buyer) === plain(party.name),
        ).length
      : 0,
  };
}

/** What a party's account stands at today, from the side that `accountSide` names. */
export const accountBalance = (data: Dataset, party: Party): number | null => {
  const side = accountSide(party.kind);
  return side === 'buyer' ? buyerBalance(data, party.id) : side === 'dealer' ? dealerBalance(data, party.id) : null;
};
