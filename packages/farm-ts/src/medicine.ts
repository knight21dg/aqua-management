/**
 * Banned medicines and residue. The list is the one in packages/calc-spec/banned-medicines.json, which names its sources;
 * apps/mobile/lib/features/farm/domain/medicine.dart holds the same, and both are tested against that file.
 */
import type { Dataset } from './dataset';
import type { Product } from './types';

/** What a report shows, and how to recognise it in a name. Terms are written as `plain` writes text. */
export const BANNED: readonly [name: string, terms: readonly string[]][] = [
  ['Chloramphenicol', ['chloramfenicol']],
  ['Nitrofurans', ['nitrofur', 'nifur', 'furazolid', 'furaltad', 'furylfur']],
  ['Neomycin', ['neomycin']],
  ['Nalidixic acid', ['nalidixic']],
  ['Aristolochia', ['aristoloch']],
  ['Chloroform', ['chloroform']],
  ['Chlorpromazine', ['chlorpromazin']],
  ['Colchicine', ['colchicin']],
  ['Dapsone', ['dapson']],
  ['Nitroimidazoles', ['nidazol', 'dimetridazol', 'nitroimidazol']],
  ['Clenbuterol', ['clenbuterol']],
  ['Diethylstilbestrol', ['stilbestrol', 'stilboestrol']],
  ['Sulfonamides', ['sulfonamid', 'sulfameth', 'sulfadiazin', 'sulfadimidin', 'sulfadoxin', 'sulfamerazin', 'sulfathiazol', 'sulfaquinoxalin', 'sulfachlor', 'sulfacetamid', 'sulfaguanidin', 'sulfanilamid', 'sulfapyridin', 'sulfisox', 'sulfamonometh', 'trimoxazol']],
  ['Fluoroquinolones', ['floxacin', 'quinolon', 'flumequin']],
  ['Glycopeptides', ['vancomycin', 'vancin', 'teicoplanin', 'avoparcin', 'glycopeptid']],
  ['Colistin', ['colistin']],
  ['Carboxypenicillins', ['carbenicillin', 'ticarcillin', 'temocillin', 'carboxypenicillin']],
  ['Ureidopenicillins', ['piperacillin', 'azlocillin', 'mezlocillin', 'ureidopenicillin']],
  ['Reserved cephalosporins', ['ceftobiprol', 'ceftarolin', 'cefiderocol', 'ceftolozan', 'avibactam', 'cefoperazone sulbactam']],
  ['Carbapenems and penems', ['penem']],
  ['Monobactams', ['aztreonam', 'carumonam', 'monobactam']],
  ['Fosfomycin', ['fosfomycin', 'fosfonomycin']],
  ['Lipopeptides', ['daptomycin', 'lipopeptid']],
  ['Oxazolidinones', ['linezolid', 'tedizolid', 'oxazolidinon']],
  ['Fidaxomicin', ['fidaxomicin']],
  ['Plazomicin', ['plazomicin']],
  ['Reserved tetracyclines', ['tigecyclin', 'eravacyclin', 'omadacyclin', 'glycylcyclin']],
  ['Antiviral medicines', ['amantadin', 'rimantadin', 'baloxavir', 'celgosivir', 'favipiravir', 'galidesivir', 'lactimidomycin', 'laninamivir', 'metisazon', 'methisazon', 'molnupiravir', 'nitazoxanid', 'oseltamivir', 'peramivir', 'ribavirin', 'tizoxanid', 'triazavirin', 'umifenovir', 'zanamivir']],
];

const plain = (text: string) => text.toLowerCase().replaceAll('ph', 'f').replace(/[^a-z0-9]+/g, ' ');

/** The banned substance a text names, if any. Only names written in English letters can be recognised. */
export function bannedIn(text: string): string | null {
  const words = plain(text);
  return BANNED.find(([, terms]) => terms.some((term) => words.includes(term)))?.[0] ?? null;
}

type Contents = Pick<Product, 'name' | 'type' | 'ingredients'>;

export const bannedProduct = (p: Contents | undefined): string | null => (p ? bannedIn(`${p.name} ${p.ingredients ?? ''}`) : null);

/** A medicine sold under a trade name cannot be checked until what is inside is written. */
export const contentsMissing = (p: Contents | undefined): boolean =>
  p?.type === 'medicine' && !p.ingredients?.trim() && !bannedProduct(p);

export interface ResidueRisk {
  /** Banned substances given to the pond and not followed by a clear antibiotic report. */
  banned: string[];
  /** What the antibiotic report on the newest sample found. */
  found: string | null;
}

/** Why a harvest of this crop may be rejected, or null. A clear antibiotic report settles only what was given before its day. */
export function residueRisk(data: Dataset, cropId: string): ResidueRisk | null {
  const reports = data.records(cropId, 'lab').filter((r) => r.data.test === 'antibiotic');
  const last = reports.at(-1);
  // Of samples from one day, the one with residue counts, whichever was entered last.
  const report = reports.filter((r) => r.localDate === last?.localDate && r.data.result === 'found').at(-1) ?? last;
  const clearFrom = report?.data.result === 'clear' ? report.localDate : '';
  const banned = new Set<string>();
  for (const r of data.records(cropId)) {
    if ((r.type !== 'treatment' && r.type !== 'issue') || r.localDate < clearFrom) continue;
    const name = bannedProduct(data.find('product', r.data.productId as string));
    if (name) banned.add(name);
  }
  const found = report?.data.result === 'found' ? String(report.data.found ?? '') : null;
  return banned.size || found !== null ? { banned: [...banned], found } : null;
}
