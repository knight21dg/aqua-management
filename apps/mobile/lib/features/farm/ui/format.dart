import '../../auth/ui/invites.dart' show roleName;
import '../../../l10n/app_localizations.dart';
import '../data/repository.dart';
import '../domain/medicine.dart';

/// Turns typed text into a number. Accepts a comma as the decimal mark.
double? parseDecimal(String input) {
  final value = double.tryParse(input.trim().replaceAll(',', '.'));
  return value != null && value.isFinite ? value : null;
}

/// Kilograms or rupees typed by the user, as whole grams or paise.
int? parseScaled(String input, int scale, {bool allowZero = false}) {
  final value = parseDecimal(input);
  if (value == null || value < 0) return null;
  final scaled = (value * scale).round();
  if (scaled > 1000000000000 || (scaled == 0 && !allowZero)) return null;
  return scaled;
}

/// Up to two decimals, without trailing zeros.
String number(num value) {
  final text = value.toStringAsFixed(2);
  return text.replaceFirst(RegExp(r'\.?0+$'), '');
}

String kg(num grams) => number(grams / 1000);

/// Indian grouping: 12,34,567.
String rupees(num paise) {
  final whole = (paise.abs() / 100).round().toString();
  var head = whole.length > 3 ? whole.substring(0, whole.length - 3) : '';
  final tail = whole.length > 3 ? whole.substring(whole.length - 3) : whole;
  head = head.replaceAllMapped(RegExp(r'(\d)(?=(\d\d)+$)'), (m) => '${m[1]},');
  final sign = paise < 0 && whole != '0' ? '−' : '';
  return '$sign₹${head.isEmpty ? '' : '$head,'}$tail';
}

String categoryName(AppLocalizations text, String key) => switch (key) {
  'seed' => text.catSeed,
  'feed' => text.catFeed,
  'medicine' => text.catMedicine,
  'power' => text.catPower,
  'diesel' => text.catDiesel,
  'labour' => text.catLabour,
  'lease' => text.catLease,
  'repairs' => text.catRepairs,
  _ => text.catOther,
};

const expenseCategories = [
  'seed',
  'feed',
  'medicine',
  'power',
  'diesel',
  'labour',
  'lease',
  'repairs',
  'other',
];

String parameterName(AppLocalizations text, String key) => switch (key) {
  'doMgL' => text.oxygen,
  'ph' => 'pH',
  'tempC' => text.temperature,
  'salinityPpt' => text.salinity,
  'ammoniaMgL' => text.ammonia,
  'nitriteMgL' => text.nitrite,
  'alkalinityMgL' => text.alkalinity,
  _ => text.transparency,
};

const productTypes = [
  'feed',
  'medicine',
  'mineral',
  'probiotic',
  'chemical',
  'diesel',
  'other',
];

String productTypeName(AppLocalizations text, String key) => switch (key) {
  'mineral' => text.typeMineral,
  'probiotic' => text.typeProbiotic,
  'chemical' => text.typeChemical,
  _ => categoryName(text, key),
};

String unitName(AppLocalizations text, String unit) => switch (unit) {
  'litre' => text.litres,
  'piece' => text.pieces,
  _ => 'kg',
};

String trayName(AppLocalizations text, String key) => switch (key) {
  'empty' => text.trayEmpty,
  'some' => text.traySome,
  _ => text.trayMuch,
};

const countReasons = ['missed_entry', 'spoiled', 'lost', 'other'];

/// Why the store differed from the entries when it was counted.
String countReason(AppLocalizations text, String reason) => switch (reason) {
  'missed_entry' => text.countMissedEntry,
  'spoiled' => text.countSpoiled,
  'lost' => text.countLost,
  _ => text.countOther,
};

/// One line describing a saved entry.
/// "Pond worker ··0003", or the person's name; null for an entry not yet sent.
String? authorOf(AppLocalizations text, Map<String, dynamic> entry) {
  final author = entry['author'] as Map?;
  if (author == null) return null;
  final role = author['role'] as String?;
  return author['name'] as String? ??
      '${role == null ? '' : roleName(text, role)} ··${author['ref']}'.trim();
}

const labTests = ['antibiotic', 'disease', 'water', 'other'];

String labTestName(AppLocalizations text, String test) => switch (test) {
  'antibiotic' => text.labAntibiotic,
  'disease' => text.labDisease,
  'water' => text.water,
  _ => text.labOther,
};

/// Why a harvest may be rejected, in words.
String residueText(
  AppLocalizations text,
  ({List<String> banned, String? found}) risk,
) => [
  if (risk.banned.isNotEmpty) text.residueBanned(risk.banned.join(', ')),
  if (risk.found case final found?) text.residueFound(found),
  text.residueDo,
].join(' ');

String describe(
  AppLocalizations text,
  Map<String, dynamic> entry, [
  FarmRepository? repo,
]) {
  final data = entry['data'] as Map;
  String stockItem(String label) {
    final product = repo?.db.find('product', data['productId'] as String);
    final unit = unitName(text, product?['unit'] as String? ?? 'kg');
    // Only what went into a pond is marked: a purchase is not yet a dose.
    final name = entry['cropId'] == null ? null : bannedProduct(product);
    return '$label: ${product?['name'] ?? '?'} '
        '${number((data['quantity'] as num) / 1000)} $unit'
        '${name == null ? '' : ' · ${text.bannedWord}: $name'}';
  }

  return switch (entry['type']) {
    'feed' =>
      '${text.feed} ${data['mealNo']}: ${kg(data['quantityG'] as num)} kg',
    'check_tray' =>
      '${text.checkTray} ${data['mealNo']}: ${trayName(text, data['result'] as String)}',
    'water' => [
      text.water,
      if (data['doMgL'] != null) 'DO ${short(data['doMgL'] as num)}',
      if (data['ph'] != null) 'pH ${data['ph']}',
      if (data['tempC'] != null) '${data['tempC']} °C',
      if (data['salinityPpt'] != null) '${data['salinityPpt']} ppt',
      for (final key in const [
        'ammoniaMgL',
        'nitriteMgL',
        'alkalinityMgL',
        'transparencyCm',
      ])
        if (data[key] != null) '${parameterName(text, key)} ${data[key]}',
      if (data['colour'] != null) '${data['colour']}',
    ].join(' · '),
    'mortality' => '${text.mortality}: ${data['count']}',
    'sampling' =>
      '${text.sampling}: ${data['count']} = ${data['totalWeightG']} g',
    'harvest' =>
      '${data['final'] == true ? text.finalHarvest : text.harvest}: ${kg(data['weightG'] as num)} kg',
    'survival' =>
      '${text.survival}: ${number((data['survivalBp'] as num) / 100)}%',
    'expense' =>
      '${categoryName(text, data['category'] as String)}: ${rupees(data['amountPaise'] as num)}'
          '${data['shared'] == null ? '' : ' (${text.sharedCost})'}',
    'expected_price' =>
      '${text.expectedPrice}: ${rupees(data['pricePerKgPaise'] as num)}/kg',
    'delay' => '${data['reason']}',
    'receipt' => stockItem(text.delivery),
    'count' => [
      stockItem(text.stockCount),
      if (data['reason'] != null) countReason(text, data['reason'] as String),
      if (data['note'] != null) '${data['note']}',
    ].join(' · '),
    'lab' => [
      '${labTestName(text, data['test'] as String)}: '
          '${data['result'] == 'clear' ? text.labClear : '${text.labFound}: ${data['found']}'}',
      if (data['lab'] != null) '${data['lab']}',
      if (data['reportNo'] != null) '${data['reportNo']}',
    ].join(' · '),
    'issue' => stockItem(text.issueStock),
    'treatment' => stockItem(text.medicineDose),
    'purchase' =>
      '${text.purchase}: ${rupees(data['totalPaise'] as num)} '
          '(${data['payment'] == 'credit' ? text.onCredit : text.cashPaid})',
    'dealer_payment' ||
    'buyer_payment' => '${text.payment}: ${rupees(data['amountPaise'] as num)}',
    _ => '${entry['type']}',
  };
}

/// A measured value without the tail of a binary fraction: 5.199999999999999 is shown as 5.2.
num short(num value) =>
    value is int ? value : num.parse(value.toStringAsFixed(2));
