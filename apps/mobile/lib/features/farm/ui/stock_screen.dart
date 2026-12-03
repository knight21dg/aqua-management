import 'package:flutter/material.dart';

import '../../../l10n/app_localizations.dart';
import '../data/workspace.dart';
import 'format.dart';
import 'stock_forms.dart';
import 'widgets.dart';

void _push(BuildContext context, Widget screen) =>
    Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => screen));

Widget _action(String key, IconData icon, String label, VoidCallback onTap) =>
    OutlinedButton.icon(
      key: Key(key),
      style: OutlinedButton.styleFrom(minimumSize: const Size(48, 52)),
      onPressed: onTap,
      icon: Icon(icon),
      label: Text(label),
    );

/// Quantity and value of each product in each farm's store (INV-08), with the
/// purchases behind them.
class StockScreen extends StatelessWidget {
  const StockScreen({super.key, required this.ws});

  final Workspace ws;

  @override
  Widget build(BuildContext context) {
    return WorkspaceListener(
      ws: ws,
      builder: (context) {
        final text = AppLocalizations.of(context);
        final theme = Theme.of(context).textTheme;
        final lines = ws.repo.stock.lines;
        final purchases = ws.repo.db.list(
          'record',
          type: 'receipt',
          status: 'active',
          newest: true,
          limit: 30,
        );
        String unitOf(String productId) => unitName(
          text,
          ws.repo.db.find('product', productId)?['unit'] as String? ?? 'kg',
        );

        return Scaffold(
          appBar: AppBar(title: Text(text.stock)),
          body: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              SyncChip(ws: ws),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  if (ws.repo.can('stock.manage') && ws.repo.can('money.edit'))
                    _action(
                      'add-purchase',
                      Icons.add_shopping_cart,
                      text.addPurchase,
                      () => showPurchase(context, ws),
                    ),
                  if (ws.repo.can('stock.manage'))
                    _action(
                      'add-product',
                      Icons.add_box_outlined,
                      text.addProduct,
                      () => showAddProduct(context, ws),
                    ),
                  if (ws.repo.can('money.view'))
                    _action(
                      'dealers',
                      Icons.store,
                      text.dealers,
                      () => _push(context, DealersScreen(ws: ws)),
                    ),
                ],
              ),
              if (lines.isEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 16),
                  child: Text(text.nothingInStock),
                ),
              for (final farm in ws.repo.farms)
                if (lines.any((l) => l.farmId == farm['id'])) ...[
                  Padding(
                    padding: const EdgeInsets.only(top: 16, bottom: 8),
                    child: Text(
                      farm['name'] as String,
                      style: theme.titleMedium,
                    ),
                  ),
                  for (final line in lines.where((l) => l.farmId == farm['id']))
                    Card(
                      child: ListTile(
                        title: Text(ws.repo.nameOf('product', line.productId)),
                        subtitle: Text(
                          [
                            '${number(line.quantity / 1000)} ${unitOf(line.productId)}',
                            if (ws.repo.can('money.view'))
                              '${text.stockValue}: ${rupees(line.valuePaise)}',
                            if (line.shortQuantity > 0)
                              text.usedWithoutBill(
                                '${number(line.shortQuantity / 1000)} ${unitOf(line.productId)}',
                              ),
                          ].join('\n'),
                        ),
                      ),
                    ),
                ],
              if (purchases.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 24, bottom: 8),
                  child: Text(text.purchase, style: theme.titleMedium),
                ),
              for (final p in purchases)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(describe(text, p, ws.repo)),
                  subtitle: Text('${p['localDate']}'),
                  trailing:
                      !(ws.repo.can('entry.correct') &&
                          ws.repo.can('money.edit'))
                      ? null
                      : IconButton(
                          tooltip: text.remove,
                          icon: const Icon(Icons.delete_outline),
                          onPressed: () async {
                            if (await confirm(
                              context,
                              '${text.removeQuestion}\n\n${describe(text, p, ws.repo)}',
                              text.remove,
                            )) {
                              ws.repo.voidEntry('record', p['id'] as String);
                              ws.save();
                            }
                          },
                        ),
                ),
            ],
          ),
        );
      },
    );
  }
}

String _balance(AppLocalizations text, int paise) => paise < 0
    ? '${text.paidAhead}: ${rupees(-paise)}'
    : '${text.youOwe}: ${rupees(paise)}';

class DealersScreen extends StatelessWidget {
  const DealersScreen({super.key, required this.ws});

  final Workspace ws;

  @override
  Widget build(BuildContext context) {
    return WorkspaceListener(
      ws: ws,
      builder: (context) {
        final text = AppLocalizations.of(context);
        final dealers = ws.repo.dealers;
        return Scaffold(
          appBar: AppBar(title: Text(text.dealers)),
          body: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              if (ws.repo.can('money.edit'))
                _action(
                  'add-dealer',
                  Icons.person_add,
                  text.addDealer,
                  () => showAddDealer(context, ws),
                ),
              if (dealers.isEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 16),
                  child: Text(text.noDealers),
                ),
              for (final dealer in dealers)
                Card(
                  child: ListTile(
                    key: Key('dealer-${dealer['name']}'),
                    minTileHeight: 64,
                    title: Text(dealer['name'] as String),
                    subtitle: Text(
                      _balance(
                        text,
                        ws.repo.dealerBalance(dealer['id'] as String),
                      ),
                    ),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () => _push(
                      context,
                      DealerScreen(ws: ws, dealerId: dealer['id'] as String),
                    ),
                  ),
                ),
            ],
          ),
        );
      },
    );
  }
}

/// The khata: credit purchases, payments and what is owed.
class DealerScreen extends StatelessWidget {
  const DealerScreen({super.key, required this.ws, required this.dealerId});

  final Workspace ws;
  final String dealerId;

  @override
  Widget build(BuildContext context) {
    return WorkspaceListener(
      ws: ws,
      builder: (context) {
        final text = AppLocalizations.of(context);
        return Scaffold(
          appBar: AppBar(title: Text(ws.repo.nameOf('dealer', dealerId))),
          body: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Text(
                _balance(text, ws.repo.dealerBalance(dealerId)),
                style: Theme.of(context).textTheme.headlineSmall,
              ),
              const SizedBox(height: 12),
              if (ws.repo.can('money.edit'))
                FilledButton.icon(
                  key: const Key('pay'),
                  onPressed: () => showPayDealer(context, ws, dealerId),
                  icon: const Icon(Icons.payments),
                  label: Text(text.payDealer),
                ),
              for (final entry in ws.repo.dealerEntries(dealerId).reversed)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(describe(text, entry, ws.repo)),
                  subtitle: Text('${entry['localDate']}'),
                  // A purchase is removed on the stock screen, with its stock.
                  trailing:
                      entry['type'] != 'dealer_payment' ||
                          !ws.repo.can('money.edit')
                      ? null
                      : IconButton(
                          tooltip: text.remove,
                          icon: const Icon(Icons.delete_outline),
                          onPressed: () async {
                            if (await confirm(
                              context,
                              '${text.removeQuestion}\n\n${describe(text, entry, ws.repo)}',
                              text.remove,
                            )) {
                              ws.repo.voidEntry('money', entry['id'] as String);
                              ws.save();
                            }
                          },
                        ),
                ),
            ],
          ),
        );
      },
    );
  }
}
