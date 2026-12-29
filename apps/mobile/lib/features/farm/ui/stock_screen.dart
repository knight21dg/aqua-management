import 'package:flutter/material.dart';

import '../../../core/theme.dart';
import '../../../core/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../data/workspace.dart';
import '../domain/medicine.dart';
import '../domain/stock.dart';
import 'format.dart';
import 'registers_screen.dart';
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
  const StockScreen({super.key, required this.ws, this.tab = false, this.top});

  final Workspace ws;

  /// Whether it is open in the bottom bar, which already has the strip.
  final bool tab;
  final PreferredSizeWidget? top;

  @override
  Widget build(BuildContext context) {
    return WorkspaceListener(
      ws: ws,
      builder: (context) {
        final text = AppLocalizations.of(context);
        final theme = Theme.of(context).textTheme;
        final lines = ws.repo.stock.lines;
        final seesMoney = ws.repo.can('money.view');
        final waiting = seesMoney
            ? ws.repo.unpricedDeliveries
            : const <Map<String, dynamic>>[];
        final waitingIds = {for (final d in waiting) d['id']};
        // Those waiting for a price are listed apart, above the stock.
        final received = [
          for (final r in ws.repo.db.list(
            'record',
            type: 'receipt',
            status: 'active',
            newest: true,
            limit: 30,
          ))
            if (!waitingIds.contains(r['id'])) r,
        ];
        final counts = ws.repo.db.list(
          'record',
          type: 'count',
          status: 'active',
          newest: true,
          limit: 10,
        );
        final low = {for (final (line, days) in lowStock(ws.repo)) line: days};
        Widget delivery(Map<String, dynamic> p, {bool unpriced = false}) {
          // A count carries no price.
          final canRemove =
              ws.repo.can('entry.correct') &&
              ws.repo.can(p['type'] == 'count' ? 'stock.manage' : 'money.edit');
          final remove = !canRemove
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
                );
          final line = ListTile(
            contentPadding: EdgeInsets.zero,
            title: Text(describe(text, p, ws.repo)),
            subtitle: Text(
              [
                '${p['localDate']}',
                if (ws.repo.stock.counts[p['id']] case final c?
                    when c.difference != 0)
                  text.countResult(
                    '${c.difference > 0 ? '+' : ''}${number(c.difference / 1000)}',
                  ),
              ].join(' · '),
            ),
            trailing: remove,
          );
          if (!unpriced || !ws.repo.can('money.edit')) return line;
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              line,
              _action(
                'price-${p['id']}',
                Icons.currency_rupee,
                text.addPrice,
                () => showDeliveryPrice(context, ws, p),
              ),
              const SizedBox(height: 8),
            ],
          );
        }

        String unitOf(String productId) => unitName(
          text,
          ws.repo.db.find('product', productId)?['unit'] as String? ?? 'kg',
        );

        return Scaffold(
          appBar:
              top ??
              AppBar(leading: brandMark(context), title: Text(text.stock)),
          bottomNavigationBar: tab ? null : SyncFooter(ws: ws),
          body: ListView(
            padding: const EdgeInsets.all(Aqua.gutter),
            children: [
              if (top != null) PageTitle(text.stock),
              if (ws.repo.can('stock.manage')) ...[
                const SizedBox(height: 8),
                if (ws.repo.can('money.edit'))
                  FilledButton.icon(
                    key: const Key('add-purchase'),
                    onPressed: () => showPurchase(context, ws),
                    icon: const Icon(Icons.add_shopping_cart),
                    label: Text(text.addPurchase),
                  )
                else
                  FilledButton.icon(
                    key: const Key('add-delivery'),
                    onPressed: () => showDelivery(context, ws),
                    icon: const Icon(Icons.local_shipping_outlined),
                    label: Text(text.addDelivery),
                  ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    _action(
                      'count-stock',
                      Icons.fact_check_outlined,
                      text.countStock,
                      () => showCount(context, ws),
                    ),
                    _action(
                      'add-product',
                      Icons.add_box_outlined,
                      text.addProduct,
                      () => showAddProduct(context, ws),
                    ),
                  ],
                ),
              ],
              if (waiting.isNotEmpty) ...[
                Padding(
                  padding: const EdgeInsets.only(top: 16, bottom: 4),
                  child: Text(text.waitingPrice, style: theme.titleMedium),
                ),
                Text(text.waitingPriceNote),
                for (final p in waiting) delivery(p, unpriced: true),
              ],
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
                        key: Key(
                          'stock-${ws.repo.nameOf('product', line.productId)}',
                        ),
                        onTap: () => _push(
                          context,
                          ProductHistoryScreen(
                            ws: ws,
                            farmId: line.farmId,
                            productId: line.productId,
                          ),
                        ),
                        title: Text(ws.repo.nameOf('product', line.productId)),
                        trailing: low.containsKey(line)
                            ? Text(
                                text.lowStock,
                                style: TextStyle(
                                  color: Theme.of(context).colorScheme.error,
                                  fontWeight: FontWeight.bold,
                                ),
                              )
                            : const Icon(Icons.chevron_right),
                        subtitle: Text(
                          [
                            '${number(line.quantity / 1000)} ${unitOf(line.productId)}',
                            if (ws.repo.db.find('product', line.productId)
                                case final p?)
                              if (bannedProduct(p) case final name?)
                                '⚠ ${text.bannedWord}: $name'
                              else if (contentsMissing(p))
                                text.contentsMissing,
                            if (feedDaysLeft(ws.repo, line) case final days?)
                              text.enoughDays(days),
                            if (ws.repo.can('money.view'))
                              '${text.stockValue}: ${rupees(line.valuePaise)}',
                            // Its value leaves out what has no price yet.
                            if (waiting.any(
                              (d) =>
                                  d['farmId'] == line.farmId &&
                                  (d['data'] as Map)['productId'] ==
                                      line.productId,
                            ))
                              text.waitingPrice,
                            if (line.shortQuantity > 0)
                              text.usedWithoutBill(
                                '${number(line.shortQuantity / 1000)} ${unitOf(line.productId)}',
                              ),
                          ].join('\n'),
                        ),
                      ),
                    ),
                ],
              if (received.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 24, bottom: 8),
                  child: Text(text.deliveries, style: theme.titleMedium),
                ),
              for (final p in received) delivery(p),
              if (counts.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 24, bottom: 8),
                  child: Text(text.stockCounts, style: theme.titleMedium),
                ),
              for (final c in counts) delivery(c),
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
            padding: const EdgeInsets.all(Aqua.gutter),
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
            padding: const EdgeInsets.all(Aqua.gutter),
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
