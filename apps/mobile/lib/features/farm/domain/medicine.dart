import '../data/repository.dart';

/// Medicines banned in Indian shrimp and fish farming: what to show, and how to
/// recognise it. The same list as packages/calc-spec/banned-medicines.json,
/// which names its sources and tests this file. Mirrors medicine.ts.
const banned = <String, List<String>>{
  'Chloramphenicol': ['chloramfenicol'],
  'Nitrofurans': ['nitrofur', 'nifur', 'furazolid', 'furaltad', 'furylfur'],
  'Neomycin': ['neomycin'],
  'Nalidixic acid': ['nalidixic'],
  'Aristolochia': ['aristoloch'],
  'Chloroform': ['chloroform'],
  'Chlorpromazine': ['chlorpromazin'],
  'Colchicine': ['colchicin'],
  'Dapsone': ['dapson'],
  'Nitroimidazoles': ['nidazol', 'dimetridazol', 'nitroimidazol'],
  'Clenbuterol': ['clenbuterol'],
  'Diethylstilbestrol': ['stilbestrol', 'stilboestrol'],
  'Sulfonamides': [
    'sulfonamid',
    'sulfameth',
    'sulfadiazin',
    'sulfadimidin',
    'sulfadoxin',
    'sulfamerazin',
    'sulfathiazol',
    'sulfaquinoxalin',
    'sulfachlor',
    'sulfacetamid',
    'sulfaguanidin',
    'sulfanilamid',
    'sulfapyridin',
    'sulfisox',
    'sulfamonometh',
    'trimoxazol',
  ],
  'Fluoroquinolones': ['floxacin', 'quinolon', 'flumequin'],
  'Glycopeptides': [
    'vancomycin',
    'vancin',
    'teicoplanin',
    'avoparcin',
    'glycopeptid',
  ],
  'Colistin': ['colistin'],
  'Carboxypenicillins': [
    'carbenicillin',
    'ticarcillin',
    'temocillin',
    'carboxypenicillin',
  ],
  'Ureidopenicillins': [
    'piperacillin',
    'azlocillin',
    'mezlocillin',
    'ureidopenicillin',
  ],
  'Reserved cephalosporins': [
    'ceftobiprol',
    'ceftarolin',
    'cefiderocol',
    'ceftolozan',
    'avibactam',
    'cefoperazone sulbactam',
  ],
  'Carbapenems and penems': ['penem'],
  'Monobactams': ['aztreonam', 'carumonam', 'monobactam'],
  'Fosfomycin': ['fosfomycin', 'fosfonomycin'],
  'Lipopeptides': ['daptomycin', 'lipopeptid'],
  'Oxazolidinones': ['linezolid', 'tedizolid', 'oxazolidinon'],
  'Fidaxomicin': ['fidaxomicin'],
  'Plazomicin': ['plazomicin'],
  'Reserved tetracyclines': [
    'tigecyclin',
    'eravacyclin',
    'omadacyclin',
    'glycylcyclin',
  ],
  'Antiviral medicines': [
    'amantadin',
    'rimantadin',
    'baloxavir',
    'celgosivir',
    'favipiravir',
    'galidesivir',
    'lactimidomycin',
    'laninamivir',
    'metisazon',
    'methisazon',
    'molnupiravir',
    'nitazoxanid',
    'oseltamivir',
    'peramivir',
    'ribavirin',
    'tizoxanid',
    'triazavirin',
    'umifenovir',
    'zanamivir',
  ],
};

/// The banned substance a text names, if any. Only names written in English
/// letters can be recognised.
String? bannedIn(String text) {
  final words = text
      .toLowerCase()
      .replaceAll('ph', 'f')
      .replaceAll(RegExp('[^a-z0-9]+'), ' ');
  for (final MapEntry(key: name, value: terms) in banned.entries) {
    if (terms.any(words.contains)) return name;
  }
  return null;
}

String? bannedProduct(Map<String, dynamic>? product) => product == null
    ? null
    : bannedIn('${product['name']} ${product['ingredients'] ?? ''}');

/// A medicine sold under a trade name cannot be checked until what is inside is
/// written.
bool contentsMissing(Map<String, dynamic> product) =>
    product['type'] == 'medicine' &&
    (product['ingredients'] as String? ?? '').trim().isEmpty &&
    bannedProduct(product) == null;

/// Why a harvest of this crop may be rejected: banned substances given to the
/// pond, and what the last antibiotic report found. Null when there is nothing.
/// A clear antibiotic report settles only what was given before its day.
({List<String> banned, String? found})? residueRisk(
  FarmRepository repo,
  String cropId,
) {
  final reports = repo
      .records(cropId, type: 'lab')
      .where((r) => (r['data'] as Map)['test'] == 'antibiotic');
  final last = reports.lastOrNull;
  // Of samples from one day, the one with residue counts, whichever was
  // entered last.
  final report =
      reports
          .where(
            (r) =>
                r['localDate'] == last?['localDate'] &&
                (r['data'] as Map)['result'] == 'found',
          )
          .lastOrNull ??
      last;
  final result = report?['data'] as Map?;
  final clearFrom = result?['result'] == 'clear'
      ? report!['localDate'] as String
      : '';
  final given = <String>{
    for (final type in const ['treatment', 'issue'])
      for (final r in repo.records(cropId, type: type))
        if ((r['localDate'] as String).compareTo(clearFrom) >= 0)
          ?bannedProduct(
            repo.db.find('product', (r['data'] as Map)['productId'] as String),
          ),
  };
  final found = result?['result'] == 'found' ? '${result!['found']}' : null;
  return given.isEmpty && found == null
      ? null
      : (banned: given.toList(), found: found);
}
