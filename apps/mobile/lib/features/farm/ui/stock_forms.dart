import 'package:flutter/material.dart';

import '../../../l10n/app_localizations.dart';
import '../data/repository.dart';
import '../data/workspace.dart';
import '../domain/medicine.dart';
import 'form_screen.dart';
import 'format.dart';
import 'widgets.dart' show pondOf;

void _open(BuildContext context, FormScreen screen) =>
    Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => screen));

String _text(Map<String, Object?> v, String name) =>
    (v[name] as String? ?? '').trim();

String? _optional(Map<String, Object?> v, String name) {
  final value = _text(v, name);
  return value.isEmpty ? null : value;
}

String? Function(Object?, Map<String, Object?>) _amount(
  AppLocalizations t,
  int scale,
  int max,
) => (value, _) {
  final n = parseScaled(value as String, scale);
  return n == null || n > max ? t.enterNumber : null;
};

Map<String, String> _productChoices(AppLocalizations t, FarmRepository repo) =>
    {
      for (final p in repo.products)
        p['id'] as String:
            '${p['name']} (${unitName(t, p['unit'] as String)})${_mark(t, p)}',
    };

String _mark(AppLocalizations t, Map<String, dynamic> product) =>
    bannedProduct(product) != null
    ? ' · ${t.bannedWord}'
    : contentsMissing(product)
    ? ' · ${t.contentsMissing}'
    : '';

/// The warning on buying or using a banned product.
String? _warnProduct(
  AppLocalizations t,
  FarmRepository repo,
  Map<String, Object?> v,
) {
  final name = bannedProduct(repo.db.find('product', v['product'] as String));
  return name == null ? null : t.bannedWarning(name);
}

bool _hasContents(Map<String, Object?> v) =>
    v['type'] != 'feed' && v['type'] != 'diesel';

/// A form that needs a product shows this instead when there is none.
bool _needsProduct(BuildContext context, Workspace ws) {
  if (ws.repo.products.isNotEmpty) return false;
  final t = AppLocalizations.of(context);
  ScaffoldMessenger.of(
    context,
  ).showSnackBar(SnackBar(content: Text(t.noProducts)));
  return true;
}

void showAddProduct(BuildContext context, Workspace ws) {
  final t = AppLocalizations.of(context);
  _open(
    context,
    FormScreen(
      title: t.addProduct,
      items: [
        FormItem(
          'name',
          t.productName,
          check: (v, _) => (v as String).trim().isEmpty ? t.required : null,
        ),
        FormItem(
          'type',
          t.productType,
          kind: FieldKind.choice,
          choices: {for (final k in productTypes) k: productTypeName(t, k)},
        ),
        FormItem(
          'unit',
          t.unit,
          kind: FieldKind.choice,
          choices: {
            for (final u in ['kg', 'litre', 'piece']) u: unitName(t, u),
          },
          // Feed entries are in kilograms.
          check: (v, all) => all['type'] == 'feed' && v != 'kg' ? 'kg' : null,
        ),
        FormItem(
          'contents',
          t.contents,
          hint: t.contentsHint,
          maxLength: 300,
          show: _hasContents,
        ),
      ],
      warn: (v) {
        final name = bannedIn(
          '${v['name']} ${_hasContents(v) ? v['contents'] : ''}',
        );
        return name == null ? null : t.bannedWarning(name);
      },
      onSave: (v) {
        ws.repo.addProduct(
          _text(v, 'name'),
          v['type'] as String,
          v['unit'] as String,
          ingredients: _hasContents(v) ? _optional(v, 'contents') : null,
        );
        ws.save();
      },
    ),
  );
}

void showAddDealer(BuildContext context, Workspace ws) {
  final t = AppLocalizations.of(context);
  String digits(String s) =>
      s.replaceAll(RegExp(r'[\s-]'), '').replaceFirst(RegExp(r'^\+91'), '');
  _open(
    context,
    FormScreen(
      title: t.addDealer,
      items: [
        FormItem(
          'name',
          t.dealerName,
          check: (v, _) => (v as String).trim().isEmpty ? t.required : null,
        ),
        FormItem(
          'mobile',
          t.mobileNumber,
          check: (v, _) {
            final number = digits(v as String);
            return number.isEmpty || RegExp(r'^[6-9]\d{9}$').hasMatch(number)
                ? null
                : t.invalidMobile;
          },
        ),
      ],
      onSave: (v) {
        final number = digits(_text(v, 'mobile'));
        ws.repo.addDealer(
          _text(v, 'name'),
          mobile: number.isEmpty ? null : '+91$number',
        );
        ws.save();
      },
    ),
  );
}

/// What is really in the store. A difference from the entries needs a reason.
void showCount(BuildContext context, Workspace ws) {
  if (_needsProduct(context, ws)) return;
  final t = AppLocalizations.of(context);
  _open(
    context,
    FormScreen(
      title: t.countStock,
      items: [
        FormItem(
          'farm',
          t.farmName,
          kind: FieldKind.choice,
          choices: _farmChoices(ws.repo),
        ),
        FormItem(
          'product',
          t.product,
          kind: FieldKind.choice,
          choices: _productChoices(t, ws.repo),
        ),
        FormItem(
          'quantity',
          t.countedNow,
          hint: t.countNote,
          kind: FieldKind.decimal,
          check: (v, _) => _counted(v) == null ? t.enterNumber : null,
        ),
        FormItem(
          'reason',
          t.countWhy,
          kind: FieldKind.choice,
          initial: '',
          choices: {
            '': t.countSame,
            for (final r in countReasons) r: countReason(t, r),
          },
          check: (v, all) {
            final counted = _counted(all['quantity']);
            if (counted == null || v != '') return null;
            var book = 0;
            for (final l in ws.repo.stock.lines) {
              if (l.farmId == all['farm'] && l.productId == all['product']) {
                book = l.quantity - l.shortQuantity;
              }
            }
            if (counted == book) return null;
            final unit =
                ws.repo.db.find('product', all['product'] as String)?['unit']
                    as String? ??
                'kg';
            return t.countDiffers(
              '${number(book / 1000)} ${unitName(t, unit)}',
            );
          },
        ),
        FormItem('note', t.note),
      ],
      onSave: (v) {
        final reason = v['reason'] as String;
        ws.repo.addCount(
          v['farm'] as String,
          productId: v['product'] as String,
          quantity: _counted(v['quantity'])!,
          reason: reason.isEmpty ? null : reason,
          note: _optional(v, 'note'),
        );
        ws.save();
      },
    ),
  );
}

/// Thousandths counted. Unlike other amounts, none at all is an answer.
int? _counted(Object? value) {
  final n = double.tryParse((value as String? ?? '').trim());
  return n == null || n < 0 || n > 1000000 ? null : (n * 1000).round();
}

Map<String, String> _farmChoices(FarmRepository repo) => {
  for (final f in repo.farms) f['id'] as String: f['name'] as String,
};

/// What arrived: asked of whoever records stock coming in.
List<FormItem> _arrival(AppLocalizations t, FarmRepository repo) => [
  FormItem(
    'farm',
    t.farmName,
    kind: FieldKind.choice,
    choices: _farmChoices(repo),
  ),
  FormItem(
    'product',
    t.product,
    kind: FieldKind.choice,
    choices: _productChoices(t, repo),
  ),
  FormItem(
    'quantity',
    t.quantity,
    kind: FieldKind.decimal,
    check: _amount(t, 1000, 1000000000),
  ),
];

/// What it cost: asked only of someone who may edit money.
List<FormItem> _cost(AppLocalizations t, FarmRepository repo) => [
  FormItem(
    'price',
    t.totalPrice,
    kind: FieldKind.decimal,
    check: _amount(t, 100, 1000000000000),
  ),
  FormItem(
    'payment',
    t.payment,
    kind: FieldKind.choice,
    choices: {'cash': t.cashPaid, 'credit': t.onCredit},
  ),
  FormItem(
    'dealer',
    t.dealer,
    kind: FieldKind.choice,
    choices: {
      '': t.noDealer,
      for (final d in repo.openDealers) d['id'] as String: d['name'] as String,
    },
    check: (v, all) =>
        all['payment'] == 'credit' && v == '' ? t.chooseDealer : null,
  ),
];

List<FormItem> _batch(AppLocalizations t) => [
  FormItem('date', t.date, kind: FieldKind.date),
  FormItem('batch', t.batchNumber),
  FormItem(
    'expiry',
    t.expiryDate,
    check: (v, _) {
      final s = (v as String).trim();
      if (s.isEmpty) return null;
      final parsed = DateTime.tryParse(s);
      return parsed != null && dateOf(parsed) == s ? null : t.invalidDate;
    },
  ),
];

String? _dealer(Map<String, Object?> v) {
  final id = v['dealer'] as String;
  return id.isEmpty ? null : id;
}

void showPurchase(BuildContext context, Workspace ws) {
  if (_needsProduct(context, ws)) return;
  final t = AppLocalizations.of(context);
  _open(
    context,
    FormScreen(
      title: t.addPurchase,
      items: [..._arrival(t, ws.repo), ..._cost(t, ws.repo), ..._batch(t)],
      warn: (v) => _warnProduct(t, ws.repo, v),
      onSave: (v) {
        ws.repo.addPurchase(
          v['farm'] as String,
          v['date'] as String,
          productId: v['product'] as String,
          quantity: parseScaled(_text(v, 'quantity'), 1000)!,
          totalPaise: parseScaled(_text(v, 'price'), 100)!,
          credit: v['payment'] == 'credit',
          dealerId: _dealer(v),
          batchNo: _optional(v, 'batch'),
          expiryDate: _optional(v, 'expiry'),
        );
        ws.save();
      },
    ),
  );
}

void showDelivery(BuildContext context, Workspace ws) {
  if (_needsProduct(context, ws)) return;
  final t = AppLocalizations.of(context);
  _open(
    context,
    FormScreen(
      title: t.addDelivery,
      note: t.deliveryNote,
      items: [..._arrival(t, ws.repo), ..._batch(t)],
      warn: (v) => _warnProduct(t, ws.repo, v),
      onSave: (v) {
        ws.repo.addDelivery(
          v['farm'] as String,
          v['date'] as String,
          productId: v['product'] as String,
          quantity: parseScaled(_text(v, 'quantity'), 1000)!,
          batchNo: _optional(v, 'batch'),
          expiryDate: _optional(v, 'expiry'),
        );
        ws.save();
      },
    ),
  );
}

void showDeliveryPrice(
  BuildContext context,
  Workspace ws,
  Map<String, dynamic> delivery,
) {
  final t = AppLocalizations.of(context);
  _open(
    context,
    FormScreen(
      title: t.addPrice,
      note: '${describe(t, delivery, ws.repo)} · ${delivery['localDate']}',
      items: _cost(t, ws.repo),
      onSave: (v) {
        ws.repo.priceDelivery(
          delivery['id'] as String,
          totalPaise: parseScaled(_text(v, 'price'), 100)!,
          credit: v['payment'] == 'credit',
          dealerId: _dealer(v),
        );
        ws.save();
      },
    ),
  );
}

void showPayDealer(BuildContext context, Workspace ws, String dealerId) {
  final t = AppLocalizations.of(context);
  _open(
    context,
    FormScreen(
      title: t.payDealer,
      note: ws.repo.nameOf('dealer', dealerId),
      items: [
        FormItem(
          'amount',
          t.amountRupees,
          kind: FieldKind.decimal,
          check: _amount(t, 100, 1000000000000),
        ),
        FormItem('date', t.date, kind: FieldKind.date),
        FormItem('note', t.note),
      ],
      onSave: (v) {
        ws.repo.payDealer(
          dealerId,
          parseScaled(_text(v, 'amount'), 100)!,
          date: v['date'] as String,
          note: _optional(v, 'note'),
        );
        ws.save();
      },
    ),
  );
}

/// A medicine dose, or stock given to the pond for another purpose.
void showStockUse(
  BuildContext context,
  Workspace ws,
  String cropId, {
  bool treatment = false,
}) {
  if (_needsProduct(context, ws)) return;
  final t = AppLocalizations.of(context);
  _open(
    context,
    FormScreen(
      title: treatment ? t.addMedicine : t.useStockHere,
      place: pondOf(ws.repo, cropId),
      items: [
        FormItem(
          'product',
          t.product,
          kind: FieldKind.choice,
          choices: _productChoices(t, ws.repo),
        ),
        FormItem(
          'quantity',
          t.quantity,
          kind: FieldKind.decimal,
          check: _amount(t, 1000, 1000000000),
        ),
        if (treatment)
          FormItem(
            'days',
            t.withdrawalDays,
            kind: FieldKind.whole,
            initial: '0',
            check: (v, _) {
              final n = int.tryParse((v as String).trim());
              return n == null || n < 0 || n > 365 ? t.enterNumber : null;
            },
          ),
        FormItem('date', t.date, kind: FieldKind.date),
        FormItem(
          'note',
          treatment ? t.reason : t.note,
          check: (v, all) =>
              (v as String).trim().isEmpty &&
                  _warnProduct(t, ws.repo, all) != null
              ? t.bannedReason
              : null,
        ),
      ],
      warn: (v) => _warnProduct(t, ws.repo, v),
      onSave: (v) {
        final note = _optional(v, 'note');
        ws.repo.addRecords(cropId, v['date'] as String, [
          NewRecord(treatment ? 'treatment' : 'issue', {
            'productId': v['product'],
            'quantity': parseScaled(_text(v, 'quantity'), 1000),
            if (treatment) 'withdrawalDays': int.parse(_text(v, 'days')),
            if (treatment) 'reason': ?note else 'note': ?note,
          }),
        ]);
        ws.save();
      },
    ),
  );
}
