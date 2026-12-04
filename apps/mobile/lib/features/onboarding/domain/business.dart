import '../../../l10n/app_localizations.dart';

/// The kinds of work a company can do, in the order they are offered. The
/// server holds the same list (apps/api/src/shared/packs.ts).
const businessTypes = [
  'shrimp_farm',
  'fish_farm',
  'hatchery',
  'nursery',
  'feed_dealer',
  'medicine_shop',
  'distributor',
  'technician',
  'lab',
  'buyer',
  'harvest_services',
  'processing',
];

/// Work that starts with a farm and ponds.
const farmTypes = {'shrimp_farm', 'fish_farm'};

String typeName(AppLocalizations text, String type) => switch (type) {
  'shrimp_farm' => text.btShrimpFarm,
  'fish_farm' => text.btFishFarm,
  'hatchery' => text.btHatchery,
  'nursery' => text.btNursery,
  'feed_dealer' => text.btFeedDealer,
  'medicine_shop' => text.btMedicineShop,
  'distributor' => text.btDistributor,
  'technician' => text.btTechnician,
  'lab' => text.btLab,
  'buyer' => text.btBuyer,
  'harvest_services' => text.btHarvestServices,
  _ => text.btProcessing,
};
