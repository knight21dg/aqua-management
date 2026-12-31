import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'app_localizations_en.dart';
import 'app_localizations_hi.dart';
import 'app_localizations_te.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppLocalizations.localizationsDelegates,
///   supportedLocales: AppLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AppLocalizations.supportedLocales
/// property.
abstract class AppLocalizations {
  AppLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations)!;
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('en'),
    Locale('hi'),
    Locale('te'),
  ];

  /// No description provided for @appTitle.
  ///
  /// In en, this message translates to:
  /// **'AquaFlow'**
  String get appTitle;

  /// No description provided for @noPonds.
  ///
  /// In en, this message translates to:
  /// **'No ponds added yet'**
  String get noPonds;

  /// No description provided for @changeLanguage.
  ///
  /// In en, this message translates to:
  /// **'Change language'**
  String get changeLanguage;

  /// No description provided for @signIn.
  ///
  /// In en, this message translates to:
  /// **'Sign in'**
  String get signIn;

  /// No description provided for @signOut.
  ///
  /// In en, this message translates to:
  /// **'Sign out'**
  String get signOut;

  /// No description provided for @mobileNumber.
  ///
  /// In en, this message translates to:
  /// **'Mobile number'**
  String get mobileNumber;

  /// No description provided for @sendCode.
  ///
  /// In en, this message translates to:
  /// **'Get OTP'**
  String get sendCode;

  /// No description provided for @invalidMobile.
  ///
  /// In en, this message translates to:
  /// **'Enter a 10-digit mobile number'**
  String get invalidMobile;

  /// No description provided for @codeSentTo.
  ///
  /// In en, this message translates to:
  /// **'OTP sent to {mobile}'**
  String codeSentTo(String mobile);

  /// No description provided for @enterCode.
  ///
  /// In en, this message translates to:
  /// **'6-digit OTP'**
  String get enterCode;

  /// No description provided for @invalidCode.
  ///
  /// In en, this message translates to:
  /// **'Enter the 6-digit OTP'**
  String get invalidCode;

  /// No description provided for @resendCode.
  ///
  /// In en, this message translates to:
  /// **'Send OTP again'**
  String get resendCode;

  /// No description provided for @resendIn.
  ///
  /// In en, this message translates to:
  /// **'Send again in {seconds} s'**
  String resendIn(int seconds);

  /// No description provided for @changeNumber.
  ///
  /// In en, this message translates to:
  /// **'Change mobile number'**
  String get changeNumber;

  /// No description provided for @noNetwork.
  ///
  /// In en, this message translates to:
  /// **'No network. Check your connection and try again.'**
  String get noNetwork;

  /// No description provided for @somethingWrong.
  ///
  /// In en, this message translates to:
  /// **'Something went wrong. Try again.'**
  String get somethingWrong;

  /// No description provided for @chooseCompany.
  ///
  /// In en, this message translates to:
  /// **'Choose company'**
  String get chooseCompany;

  /// No description provided for @setUpFarm.
  ///
  /// In en, this message translates to:
  /// **'Set up your farm'**
  String get setUpFarm;

  /// No description provided for @companyName.
  ///
  /// In en, this message translates to:
  /// **'Company or owner name'**
  String get companyName;

  /// No description provided for @farmName.
  ///
  /// In en, this message translates to:
  /// **'Farm name'**
  String get farmName;

  /// No description provided for @species.
  ///
  /// In en, this message translates to:
  /// **'Species'**
  String get species;

  /// No description provided for @vannamei.
  ///
  /// In en, this message translates to:
  /// **'Vannamei'**
  String get vannamei;

  /// No description provided for @blackTiger.
  ///
  /// In en, this message translates to:
  /// **'Black tiger'**
  String get blackTiger;

  /// No description provided for @pondCount.
  ///
  /// In en, this message translates to:
  /// **'Number of ponds'**
  String get pondCount;

  /// No description provided for @pondCountRange.
  ///
  /// In en, this message translates to:
  /// **'Enter 1 to {max}'**
  String pondCountRange(int max);

  /// No description provided for @sizeUnit.
  ///
  /// In en, this message translates to:
  /// **'Size unit'**
  String get sizeUnit;

  /// No description provided for @acres.
  ///
  /// In en, this message translates to:
  /// **'Acres'**
  String get acres;

  /// No description provided for @cents.
  ///
  /// In en, this message translates to:
  /// **'Cents'**
  String get cents;

  /// No description provided for @squareMetres.
  ///
  /// In en, this message translates to:
  /// **'Square metres'**
  String get squareMetres;

  /// No description provided for @sizeOfEachPond.
  ///
  /// In en, this message translates to:
  /// **'Size of each pond'**
  String get sizeOfEachPond;

  /// No description provided for @pondNumber.
  ///
  /// In en, this message translates to:
  /// **'Pond {number}'**
  String pondNumber(int number);

  /// No description provided for @invalidSize.
  ///
  /// In en, this message translates to:
  /// **'Enter a valid size'**
  String get invalidSize;

  /// No description provided for @required.
  ///
  /// In en, this message translates to:
  /// **'Required'**
  String get required;

  /// No description provided for @checkForm.
  ///
  /// In en, this message translates to:
  /// **'Check the highlighted fields'**
  String get checkForm;

  /// No description provided for @createFarm.
  ///
  /// In en, this message translates to:
  /// **'Create farm'**
  String get createFarm;

  /// No description provided for @areaInAcres.
  ///
  /// In en, this message translates to:
  /// **'{acres} acres'**
  String areaInAcres(String acres);

  /// No description provided for @showingSaved.
  ///
  /// In en, this message translates to:
  /// **'No network. Showing saved information.'**
  String get showingSaved;

  /// No description provided for @retry.
  ///
  /// In en, this message translates to:
  /// **'Try again'**
  String get retry;

  /// No description provided for @couldNotLoad.
  ///
  /// In en, this message translates to:
  /// **'Could not load your farm. Check the network.'**
  String get couldNotLoad;

  /// No description provided for @noAccess.
  ///
  /// In en, this message translates to:
  /// **'Your role cannot view farms yet.'**
  String get noAccess;

  /// No description provided for @save.
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get save;

  /// No description provided for @cancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get cancel;

  /// No description provided for @add.
  ///
  /// In en, this message translates to:
  /// **'Add a pond or farm'**
  String get add;

  /// No description provided for @remove.
  ///
  /// In en, this message translates to:
  /// **'Remove'**
  String get remove;

  /// No description provided for @removeQuestion.
  ///
  /// In en, this message translates to:
  /// **'Remove this entry?'**
  String get removeQuestion;

  /// No description provided for @date.
  ///
  /// In en, this message translates to:
  /// **'Date'**
  String get date;

  /// No description provided for @enterNumber.
  ///
  /// In en, this message translates to:
  /// **'Enter a valid number'**
  String get enterNumber;

  /// No description provided for @startCrop.
  ///
  /// In en, this message translates to:
  /// **'Start a new crop'**
  String get startCrop;

  /// No description provided for @recordStocking.
  ///
  /// In en, this message translates to:
  /// **'Record seed stocking'**
  String get recordStocking;

  /// No description provided for @alreadyStocked.
  ///
  /// In en, this message translates to:
  /// **'Seed already stocked'**
  String get alreadyStocked;

  /// No description provided for @stockingDate.
  ///
  /// In en, this message translates to:
  /// **'Stocking date'**
  String get stockingDate;

  /// No description provided for @seedCount.
  ///
  /// In en, this message translates to:
  /// **'Seed count (PL)'**
  String get seedCount;

  /// No description provided for @hatchery.
  ///
  /// In en, this message translates to:
  /// **'Hatchery'**
  String get hatchery;

  /// No description provided for @inPreparation.
  ///
  /// In en, this message translates to:
  /// **'In preparation'**
  String get inPreparation;

  /// No description provided for @sampling.
  ///
  /// In en, this message translates to:
  /// **'Sampling'**
  String get sampling;

  /// No description provided for @samplingNote.
  ///
  /// In en, this message translates to:
  /// **'Count the shrimp in the net and weigh them together.'**
  String get samplingNote;

  /// No description provided for @sampleCount.
  ///
  /// In en, this message translates to:
  /// **'Number of shrimp'**
  String get sampleCount;

  /// No description provided for @sampleWeight.
  ///
  /// In en, this message translates to:
  /// **'Total weight (g)'**
  String get sampleWeight;

  /// No description provided for @oddSample.
  ///
  /// In en, this message translates to:
  /// **'{count} shrimp weighing {weight} g together is {average} g each. That is unusual for this crop. Check both numbers.'**
  String oddSample(int count, int weight, String average);

  /// No description provided for @oddSampleAfter.
  ///
  /// In en, this message translates to:
  /// **'{count} shrimp weighing {weight} g together is {average} g each. The last sample was {last} g each. Check both numbers.'**
  String oddSampleAfter(int count, int weight, String average, String last);

  /// No description provided for @harvest.
  ///
  /// In en, this message translates to:
  /// **'Harvest'**
  String get harvest;

  /// No description provided for @finalHarvest.
  ///
  /// In en, this message translates to:
  /// **'Final harvest'**
  String get finalHarvest;

  /// No description provided for @finalHarvestNote.
  ///
  /// In en, this message translates to:
  /// **'A final harvest closes the crop.'**
  String get finalHarvestNote;

  /// No description provided for @weightKg.
  ///
  /// In en, this message translates to:
  /// **'Weight (kg)'**
  String get weightKg;

  /// No description provided for @countPerKg.
  ///
  /// In en, this message translates to:
  /// **'Count per kg'**
  String get countPerKg;

  /// No description provided for @pricePerKg.
  ///
  /// In en, this message translates to:
  /// **'Price per kg (₹)'**
  String get pricePerKg;

  /// No description provided for @deductions.
  ///
  /// In en, this message translates to:
  /// **'Deductions (₹)'**
  String get deductions;

  /// No description provided for @buyer.
  ///
  /// In en, this message translates to:
  /// **'Buyer'**
  String get buyer;

  /// No description provided for @addExpense.
  ///
  /// In en, this message translates to:
  /// **'Add expense'**
  String get addExpense;

  /// No description provided for @category.
  ///
  /// In en, this message translates to:
  /// **'Category'**
  String get category;

  /// No description provided for @amountRupees.
  ///
  /// In en, this message translates to:
  /// **'Amount (₹)'**
  String get amountRupees;

  /// No description provided for @note.
  ///
  /// In en, this message translates to:
  /// **'Note'**
  String get note;

  /// No description provided for @catSeed.
  ///
  /// In en, this message translates to:
  /// **'Seed'**
  String get catSeed;

  /// No description provided for @catFeed.
  ///
  /// In en, this message translates to:
  /// **'Feed'**
  String get catFeed;

  /// No description provided for @catMedicine.
  ///
  /// In en, this message translates to:
  /// **'Medicine'**
  String get catMedicine;

  /// No description provided for @catPower.
  ///
  /// In en, this message translates to:
  /// **'Electricity'**
  String get catPower;

  /// No description provided for @catDiesel.
  ///
  /// In en, this message translates to:
  /// **'Diesel'**
  String get catDiesel;

  /// No description provided for @catLabour.
  ///
  /// In en, this message translates to:
  /// **'Labour'**
  String get catLabour;

  /// No description provided for @catLease.
  ///
  /// In en, this message translates to:
  /// **'Lease'**
  String get catLease;

  /// No description provided for @catRepairs.
  ///
  /// In en, this message translates to:
  /// **'Repairs'**
  String get catRepairs;

  /// No description provided for @catOther.
  ///
  /// In en, this message translates to:
  /// **'Other'**
  String get catOther;

  /// No description provided for @expectedPrice.
  ///
  /// In en, this message translates to:
  /// **'Expected price'**
  String get expectedPrice;

  /// No description provided for @expectedPriceNote.
  ///
  /// In en, this message translates to:
  /// **'Used to estimate profit. Enter the price for the current count.'**
  String get expectedPriceNote;

  /// No description provided for @deductionPercent.
  ///
  /// In en, this message translates to:
  /// **'Deductions (%)'**
  String get deductionPercent;

  /// No description provided for @survival.
  ///
  /// In en, this message translates to:
  /// **'Survival'**
  String get survival;

  /// No description provided for @survivalNote.
  ///
  /// In en, this message translates to:
  /// **'Your estimate replaces the figure worked out from recorded deaths.'**
  String get survivalNote;

  /// No description provided for @survivalPercentLabel.
  ///
  /// In en, this message translates to:
  /// **'Survival (%)'**
  String get survivalPercentLabel;

  /// No description provided for @byOwner.
  ///
  /// In en, this message translates to:
  /// **'your estimate'**
  String get byOwner;

  /// No description provided for @fromDeaths.
  ///
  /// In en, this message translates to:
  /// **'from recorded deaths'**
  String get fromDeaths;

  /// No description provided for @addPond.
  ///
  /// In en, this message translates to:
  /// **'Add pond'**
  String get addPond;

  /// No description provided for @addFarm.
  ///
  /// In en, this message translates to:
  /// **'Add farm'**
  String get addFarm;

  /// No description provided for @place.
  ///
  /// In en, this message translates to:
  /// **'Place'**
  String get place;

  /// No description provided for @pondName.
  ///
  /// In en, this message translates to:
  /// **'Pond name'**
  String get pondName;

  /// No description provided for @pondSize.
  ///
  /// In en, this message translates to:
  /// **'Pond size'**
  String get pondSize;

  /// No description provided for @depthM.
  ///
  /// In en, this message translates to:
  /// **'Depth (m)'**
  String get depthM;

  /// No description provided for @pondType.
  ///
  /// In en, this message translates to:
  /// **'Pond type'**
  String get pondType;

  /// No description provided for @earthen.
  ///
  /// In en, this message translates to:
  /// **'Earthen'**
  String get earthen;

  /// No description provided for @lined.
  ///
  /// In en, this message translates to:
  /// **'Lined'**
  String get lined;

  /// No description provided for @aerators.
  ///
  /// In en, this message translates to:
  /// **'Number of aerators'**
  String get aerators;

  /// No description provided for @dailyEntry.
  ///
  /// In en, this message translates to:
  /// **'Add daily entry'**
  String get dailyEntry;

  /// No description provided for @meal.
  ///
  /// In en, this message translates to:
  /// **'Meal'**
  String get meal;

  /// No description provided for @feed.
  ///
  /// In en, this message translates to:
  /// **'Feed'**
  String get feed;

  /// No description provided for @feedKg.
  ///
  /// In en, this message translates to:
  /// **'Feed (kg)'**
  String get feedKg;

  /// No description provided for @recordThisFeed.
  ///
  /// In en, this message translates to:
  /// **'Record this feed'**
  String get recordThisFeed;

  /// No description provided for @lastValueCheck.
  ///
  /// In en, this message translates to:
  /// **'Last value. Check before saving.'**
  String get lastValueCheck;

  /// No description provided for @alreadyRecorded.
  ///
  /// In en, this message translates to:
  /// **'Already recorded: {amount} kg. Saving corrects it.'**
  String alreadyRecorded(String amount);

  /// No description provided for @suggestedFeed.
  ///
  /// In en, this message translates to:
  /// **'Suggested from check tray: {amount} kg'**
  String suggestedFeed(String amount);

  /// No description provided for @checkTray.
  ///
  /// In en, this message translates to:
  /// **'Check tray'**
  String get checkTray;

  /// No description provided for @trayEmpty.
  ///
  /// In en, this message translates to:
  /// **'Empty'**
  String get trayEmpty;

  /// No description provided for @traySome.
  ///
  /// In en, this message translates to:
  /// **'Some left'**
  String get traySome;

  /// No description provided for @trayMuch.
  ///
  /// In en, this message translates to:
  /// **'Much left'**
  String get trayMuch;

  /// No description provided for @water.
  ///
  /// In en, this message translates to:
  /// **'Water'**
  String get water;

  /// No description provided for @morning.
  ///
  /// In en, this message translates to:
  /// **'Morning'**
  String get morning;

  /// No description provided for @evening.
  ///
  /// In en, this message translates to:
  /// **'Evening'**
  String get evening;

  /// No description provided for @otherTime.
  ///
  /// In en, this message translates to:
  /// **'Other time'**
  String get otherTime;

  /// No description provided for @oxygen.
  ///
  /// In en, this message translates to:
  /// **'Dissolved oxygen (mg/L)'**
  String get oxygen;

  /// No description provided for @temperature.
  ///
  /// In en, this message translates to:
  /// **'Temperature (°C)'**
  String get temperature;

  /// No description provided for @salinity.
  ///
  /// In en, this message translates to:
  /// **'Salinity (ppt)'**
  String get salinity;

  /// No description provided for @mortality.
  ///
  /// In en, this message translates to:
  /// **'Mortality'**
  String get mortality;

  /// No description provided for @deadCount.
  ///
  /// In en, this message translates to:
  /// **'Dead count'**
  String get deadCount;

  /// No description provided for @symptoms.
  ///
  /// In en, this message translates to:
  /// **'Symptoms'**
  String get symptoms;

  /// No description provided for @nothingToSave.
  ///
  /// In en, this message translates to:
  /// **'Nothing to save yet'**
  String get nothingToSave;

  /// No description provided for @savedOnPhoneCount.
  ///
  /// In en, this message translates to:
  /// **'On phone, not sent: {count}'**
  String savedOnPhoneCount(int count);

  /// No description provided for @sending.
  ///
  /// In en, this message translates to:
  /// **'Sending…'**
  String get sending;

  /// No description provided for @synced.
  ///
  /// In en, this message translates to:
  /// **'All sent'**
  String get synced;

  /// No description provided for @noNetworkShort.
  ///
  /// In en, this message translates to:
  /// **'No network'**
  String get noNetworkShort;

  /// No description provided for @syncFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not send. Tap to retry.'**
  String get syncFailed;

  /// No description provided for @demoMode.
  ///
  /// In en, this message translates to:
  /// **'Demo farm'**
  String get demoMode;

  /// No description provided for @tryDemo.
  ///
  /// In en, this message translates to:
  /// **'Try the demo farm'**
  String get tryDemo;

  /// No description provided for @leaveDemo.
  ///
  /// In en, this message translates to:
  /// **'Leave demo'**
  String get leaveDemo;

  /// No description provided for @noReading.
  ///
  /// In en, this message translates to:
  /// **'No reading'**
  String get noReading;

  /// No description provided for @good.
  ///
  /// In en, this message translates to:
  /// **'Good'**
  String get good;

  /// No description provided for @watch.
  ///
  /// In en, this message translates to:
  /// **'Watch'**
  String get watch;

  /// No description provided for @danger.
  ///
  /// In en, this message translates to:
  /// **'Danger'**
  String get danger;

  /// No description provided for @noCrop.
  ///
  /// In en, this message translates to:
  /// **'No crop'**
  String get noCrop;

  /// No description provided for @fedToday.
  ///
  /// In en, this message translates to:
  /// **'Fed today'**
  String get fedToday;

  /// No description provided for @cultureDay.
  ///
  /// In en, this message translates to:
  /// **'DOC'**
  String get cultureDay;

  /// No description provided for @averageWeight.
  ///
  /// In en, this message translates to:
  /// **'Average weight'**
  String get averageWeight;

  /// No description provided for @dailyGrowth.
  ///
  /// In en, this message translates to:
  /// **'Daily growth'**
  String get dailyGrowth;

  /// No description provided for @biomass.
  ///
  /// In en, this message translates to:
  /// **'Biomass'**
  String get biomass;

  /// No description provided for @feedUsed.
  ///
  /// In en, this message translates to:
  /// **'Feed used'**
  String get feedUsed;

  /// No description provided for @costSoFar.
  ///
  /// In en, this message translates to:
  /// **'Cost so far'**
  String get costSoFar;

  /// No description provided for @costPerKg.
  ///
  /// In en, this message translates to:
  /// **'Cost per kg'**
  String get costPerKg;

  /// No description provided for @harvested.
  ///
  /// In en, this message translates to:
  /// **'Harvested'**
  String get harvested;

  /// No description provided for @revenue.
  ///
  /// In en, this message translates to:
  /// **'Revenue'**
  String get revenue;

  /// No description provided for @expectedProfit.
  ///
  /// In en, this message translates to:
  /// **'Expected profit'**
  String get expectedProfit;

  /// No description provided for @expectedProfitNote.
  ///
  /// In en, this message translates to:
  /// **'If harvested today. Future costs are not included.'**
  String get expectedProfitNote;

  /// No description provided for @profit.
  ///
  /// In en, this message translates to:
  /// **'Profit'**
  String get profit;

  /// No description provided for @totalCost.
  ///
  /// In en, this message translates to:
  /// **'Total cost'**
  String get totalCost;

  /// No description provided for @profitPerAcre.
  ///
  /// In en, this message translates to:
  /// **'Profit per acre'**
  String get profitPerAcre;

  /// No description provided for @needsSampling.
  ///
  /// In en, this message translates to:
  /// **'Needs a sampling'**
  String get needsSampling;

  /// No description provided for @needsTwoSamplings.
  ///
  /// In en, this message translates to:
  /// **'Needs two samplings'**
  String get needsTwoSamplings;

  /// No description provided for @needsPrice.
  ///
  /// In en, this message translates to:
  /// **'Enter an expected price'**
  String get needsPrice;

  /// No description provided for @closeCrop.
  ///
  /// In en, this message translates to:
  /// **'End this crop'**
  String get closeCrop;

  /// No description provided for @closeCropQuestion.
  ///
  /// In en, this message translates to:
  /// **'End this crop without a final harvest? Only the owner can open it again.'**
  String get closeCropQuestion;

  /// No description provided for @reopenCrop.
  ///
  /// In en, this message translates to:
  /// **'Open this crop again'**
  String get reopenCrop;

  /// No description provided for @reopenCropQuestion.
  ///
  /// In en, this message translates to:
  /// **'Open this closed crop again to correct a mistake? Its entries stay.'**
  String get reopenCropQuestion;

  /// No description provided for @pastCrops.
  ///
  /// In en, this message translates to:
  /// **'Past crops'**
  String get pastCrops;

  /// No description provided for @needsAttention.
  ///
  /// In en, this message translates to:
  /// **'Needs attention'**
  String get needsAttention;

  /// No description provided for @attentionCount.
  ///
  /// In en, this message translates to:
  /// **'{count} entries need your decision'**
  String attentionCount(int count);

  /// No description provided for @nothingWaiting.
  ///
  /// In en, this message translates to:
  /// **'Nothing is waiting'**
  String get nothingWaiting;

  /// No description provided for @reasonDuplicate.
  ///
  /// In en, this message translates to:
  /// **'This was already recorded.'**
  String get reasonDuplicate;

  /// No description provided for @reasonClosed.
  ///
  /// In en, this message translates to:
  /// **'The crop is already closed.'**
  String get reasonClosed;

  /// No description provided for @reasonCorrected.
  ///
  /// In en, this message translates to:
  /// **'Someone else corrected this first.'**
  String get reasonCorrected;

  /// No description provided for @reasonActiveCrop.
  ///
  /// In en, this message translates to:
  /// **'This pond already has a crop.'**
  String get reasonActiveCrop;

  /// No description provided for @reasonServerError.
  ///
  /// In en, this message translates to:
  /// **'The server could not save it. Enter it again; if it happens again, contact support.'**
  String get reasonServerError;

  /// No description provided for @reasonOther.
  ///
  /// In en, this message translates to:
  /// **'The server did not accept it'**
  String get reasonOther;

  /// No description provided for @useThis.
  ///
  /// In en, this message translates to:
  /// **'Keep this entry'**
  String get useThis;

  /// No description provided for @discard.
  ///
  /// In en, this message translates to:
  /// **'Remove this entry'**
  String get discard;

  /// No description provided for @notAccepted.
  ///
  /// In en, this message translates to:
  /// **'Not accepted'**
  String get notAccepted;

  /// No description provided for @dismissQuestion.
  ///
  /// In en, this message translates to:
  /// **'Remove this entry? It was not saved on the server.'**
  String get dismissQuestion;

  /// No description provided for @unsentWarning.
  ///
  /// In en, this message translates to:
  /// **'{count} entries have not been sent. They stay on this phone and are sent when you sign in again.'**
  String unsentWarning(int count);

  /// No description provided for @couldNotOpen.
  ///
  /// In en, this message translates to:
  /// **'Could not open the farm data on this phone.'**
  String get couldNotOpen;

  /// No description provided for @stock.
  ///
  /// In en, this message translates to:
  /// **'Stock'**
  String get stock;

  /// No description provided for @dealers.
  ///
  /// In en, this message translates to:
  /// **'Dealer accounts'**
  String get dealers;

  /// No description provided for @addProduct.
  ///
  /// In en, this message translates to:
  /// **'Add product'**
  String get addProduct;

  /// No description provided for @productName.
  ///
  /// In en, this message translates to:
  /// **'Product name'**
  String get productName;

  /// No description provided for @productType.
  ///
  /// In en, this message translates to:
  /// **'Type'**
  String get productType;

  /// No description provided for @unit.
  ///
  /// In en, this message translates to:
  /// **'Unit'**
  String get unit;

  /// No description provided for @litres.
  ///
  /// In en, this message translates to:
  /// **'litres'**
  String get litres;

  /// No description provided for @pieces.
  ///
  /// In en, this message translates to:
  /// **'pieces'**
  String get pieces;

  /// No description provided for @typeMineral.
  ///
  /// In en, this message translates to:
  /// **'Mineral'**
  String get typeMineral;

  /// No description provided for @typeProbiotic.
  ///
  /// In en, this message translates to:
  /// **'Probiotic'**
  String get typeProbiotic;

  /// No description provided for @typeChemical.
  ///
  /// In en, this message translates to:
  /// **'Chemical'**
  String get typeChemical;

  /// No description provided for @product.
  ///
  /// In en, this message translates to:
  /// **'Product'**
  String get product;

  /// No description provided for @quantity.
  ///
  /// In en, this message translates to:
  /// **'Quantity'**
  String get quantity;

  /// No description provided for @quantityIn.
  ///
  /// In en, this message translates to:
  /// **'Quantity ({unit})'**
  String quantityIn(String unit);

  /// No description provided for @purchase.
  ///
  /// In en, this message translates to:
  /// **'Purchase'**
  String get purchase;

  /// No description provided for @delivery.
  ///
  /// In en, this message translates to:
  /// **'Delivery'**
  String get delivery;

  /// No description provided for @deliveries.
  ///
  /// In en, this message translates to:
  /// **'Deliveries'**
  String get deliveries;

  /// No description provided for @addDelivery.
  ///
  /// In en, this message translates to:
  /// **'Record a delivery'**
  String get addDelivery;

  /// No description provided for @deliveryNote.
  ///
  /// In en, this message translates to:
  /// **'The owner or accountant adds the price from the bill.'**
  String get deliveryNote;

  /// No description provided for @addPrice.
  ///
  /// In en, this message translates to:
  /// **'Add the bill price'**
  String get addPrice;

  /// No description provided for @waitingPrice.
  ///
  /// In en, this message translates to:
  /// **'Waiting for a price'**
  String get waitingPrice;

  /// No description provided for @waitingPriceNote.
  ///
  /// In en, this message translates to:
  /// **'Already counted in stock. Value and crop cost stay low until priced.'**
  String get waitingPriceNote;

  /// No description provided for @reasonAlreadyPriced.
  ///
  /// In en, this message translates to:
  /// **'This delivery already has a price.'**
  String get reasonAlreadyPriced;

  /// No description provided for @addPurchase.
  ///
  /// In en, this message translates to:
  /// **'Record a purchase'**
  String get addPurchase;

  /// No description provided for @totalPrice.
  ///
  /// In en, this message translates to:
  /// **'Total price (₹)'**
  String get totalPrice;

  /// No description provided for @payment.
  ///
  /// In en, this message translates to:
  /// **'Payment'**
  String get payment;

  /// No description provided for @onCredit.
  ///
  /// In en, this message translates to:
  /// **'On credit'**
  String get onCredit;

  /// No description provided for @cashPaid.
  ///
  /// In en, this message translates to:
  /// **'Cash'**
  String get cashPaid;

  /// No description provided for @dealer.
  ///
  /// In en, this message translates to:
  /// **'Dealer'**
  String get dealer;

  /// No description provided for @noDealer.
  ///
  /// In en, this message translates to:
  /// **'No dealer'**
  String get noDealer;

  /// No description provided for @chooseDealer.
  ///
  /// In en, this message translates to:
  /// **'Choose the dealer for a credit purchase'**
  String get chooseDealer;

  /// No description provided for @batchNumber.
  ///
  /// In en, this message translates to:
  /// **'Batch number'**
  String get batchNumber;

  /// No description provided for @expiryDate.
  ///
  /// In en, this message translates to:
  /// **'Expiry date (YYYY-MM-DD)'**
  String get expiryDate;

  /// No description provided for @invalidDate.
  ///
  /// In en, this message translates to:
  /// **'Enter the date as YYYY-MM-DD'**
  String get invalidDate;

  /// No description provided for @addDealer.
  ///
  /// In en, this message translates to:
  /// **'Add dealer'**
  String get addDealer;

  /// No description provided for @dealerName.
  ///
  /// In en, this message translates to:
  /// **'Dealer name'**
  String get dealerName;

  /// No description provided for @youOwe.
  ///
  /// In en, this message translates to:
  /// **'You owe'**
  String get youOwe;

  /// No description provided for @paidAhead.
  ///
  /// In en, this message translates to:
  /// **'Paid in advance'**
  String get paidAhead;

  /// No description provided for @payDealer.
  ///
  /// In en, this message translates to:
  /// **'Record payment to dealer'**
  String get payDealer;

  /// No description provided for @noDealers.
  ///
  /// In en, this message translates to:
  /// **'No dealers yet'**
  String get noDealers;

  /// No description provided for @noProducts.
  ///
  /// In en, this message translates to:
  /// **'Add a product before recording stock'**
  String get noProducts;

  /// No description provided for @nothingInStock.
  ///
  /// In en, this message translates to:
  /// **'Nothing in stock yet'**
  String get nothingInStock;

  /// No description provided for @usedWithoutBill.
  ///
  /// In en, this message translates to:
  /// **'Used without a purchase: {amount}'**
  String usedWithoutBill(String amount);

  /// No description provided for @stockValue.
  ///
  /// In en, this message translates to:
  /// **'Value'**
  String get stockValue;

  /// No description provided for @medicineDose.
  ///
  /// In en, this message translates to:
  /// **'Medicine dose'**
  String get medicineDose;

  /// No description provided for @issueStock.
  ///
  /// In en, this message translates to:
  /// **'Stock used'**
  String get issueStock;

  /// No description provided for @withdrawalDays.
  ///
  /// In en, this message translates to:
  /// **'Withdrawal days'**
  String get withdrawalDays;

  /// No description provided for @reason.
  ///
  /// In en, this message translates to:
  /// **'Reason'**
  String get reason;

  /// No description provided for @withdrawalWarning.
  ///
  /// In en, this message translates to:
  /// **'Medicine withdrawal runs until {date}'**
  String withdrawalWarning(String date);

  /// No description provided for @harvestAnyway.
  ///
  /// In en, this message translates to:
  /// **'Harvest anyway'**
  String get harvestAnyway;

  /// No description provided for @useStock.
  ///
  /// In en, this message translates to:
  /// **'This is bought into stock. Record the use from stock instead.'**
  String get useStock;

  /// No description provided for @feedFromStock.
  ///
  /// In en, this message translates to:
  /// **'Feed from stock'**
  String get feedFromStock;

  /// No description provided for @fromStock.
  ///
  /// In en, this message translates to:
  /// **'Of which from stock'**
  String get fromStock;

  /// No description provided for @costIncomplete.
  ///
  /// In en, this message translates to:
  /// **'Some stock used has no purchase price yet, so cost is too low.'**
  String get costIncomplete;

  /// No description provided for @farmLimits.
  ///
  /// In en, this message translates to:
  /// **'Water limits and reminder'**
  String get farmLimits;

  /// No description provided for @limitsNote.
  ///
  /// In en, this message translates to:
  /// **'Defaults still need a technician to confirm them. Leave a box empty for no alert.'**
  String get limitsNote;

  /// No description provided for @reminderTime.
  ///
  /// In en, this message translates to:
  /// **'Reminder time (HH:MM), empty for none'**
  String get reminderTime;

  /// No description provided for @invalidTime.
  ///
  /// In en, this message translates to:
  /// **'Enter the time as HH:MM'**
  String get invalidTime;

  /// No description provided for @minimum.
  ///
  /// In en, this message translates to:
  /// **'minimum'**
  String get minimum;

  /// No description provided for @maximum.
  ///
  /// In en, this message translates to:
  /// **'maximum'**
  String get maximum;

  /// No description provided for @criticalBelow.
  ///
  /// In en, this message translates to:
  /// **'danger below'**
  String get criticalBelow;

  /// No description provided for @phSwing.
  ///
  /// In en, this message translates to:
  /// **'pH change in one day, maximum'**
  String get phSwing;

  /// No description provided for @lowAboveHigh.
  ///
  /// In en, this message translates to:
  /// **'Must not be above the upper limit'**
  String get lowAboveHigh;

  /// No description provided for @ammonia.
  ///
  /// In en, this message translates to:
  /// **'Ammonia (mg/L)'**
  String get ammonia;

  /// No description provided for @nitrite.
  ///
  /// In en, this message translates to:
  /// **'Nitrite (mg/L)'**
  String get nitrite;

  /// No description provided for @alkalinity.
  ///
  /// In en, this message translates to:
  /// **'Alkalinity (mg/L)'**
  String get alkalinity;

  /// No description provided for @transparency.
  ///
  /// In en, this message translates to:
  /// **'Transparency (cm)'**
  String get transparency;

  /// No description provided for @waterColour.
  ///
  /// In en, this message translates to:
  /// **'Water colour'**
  String get waterColour;

  /// No description provided for @moreReadings.
  ///
  /// In en, this message translates to:
  /// **'Add more water readings'**
  String get moreReadings;

  /// No description provided for @belowRange.
  ///
  /// In en, this message translates to:
  /// **'Below the safe limit of {limit}'**
  String belowRange(String limit);

  /// No description provided for @aboveRange.
  ///
  /// In en, this message translates to:
  /// **'Above the safe limit of {limit}'**
  String aboveRange(String limit);

  /// No description provided for @waterAlerts.
  ///
  /// In en, this message translates to:
  /// **'Water alerts'**
  String get waterAlerts;

  /// No description provided for @noAlerts.
  ///
  /// In en, this message translates to:
  /// **'All recent readings are within range'**
  String get noAlerts;

  /// No description provided for @alertCount.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 water alert} other{{count} water alerts}}'**
  String alertCount(int count);

  /// No description provided for @alertLow.
  ///
  /// In en, this message translates to:
  /// **'{name} {value}, below {limit}'**
  String alertLow(String name, String value, String limit);

  /// No description provided for @alertHigh.
  ///
  /// In en, this message translates to:
  /// **'{name} {value}, above {limit}'**
  String alertHigh(String name, String value, String limit);

  /// No description provided for @alertSwing.
  ///
  /// In en, this message translates to:
  /// **'pH changed by {value} in a day, limit {limit}'**
  String alertSwing(String value, String limit);

  /// No description provided for @notRecordedToday.
  ///
  /// In en, this message translates to:
  /// **'Not recorded today: {ponds}'**
  String notRecordedToday(String ponds);

  /// No description provided for @reminderTitle.
  ///
  /// In en, this message translates to:
  /// **'Today\'s pond entry is due'**
  String get reminderTitle;

  /// No description provided for @undoHarvest.
  ///
  /// In en, this message translates to:
  /// **'Undo the final harvest'**
  String get undoHarvest;

  /// No description provided for @undoHarvestQuestion.
  ///
  /// In en, this message translates to:
  /// **'Remove the final harvest and open this crop again?'**
  String get undoHarvestQuestion;

  /// No description provided for @stockCostNow.
  ///
  /// In en, this message translates to:
  /// **'Bills changed after this crop closed. Its stock cost would now be {amount}.'**
  String stockCostNow(String amount);

  /// No description provided for @updateStockCost.
  ///
  /// In en, this message translates to:
  /// **'Update stock cost'**
  String get updateStockCost;

  /// No description provided for @reasonDuplicatePurchase.
  ///
  /// In en, this message translates to:
  /// **'A purchase like this is already recorded. Use this only if it is a second delivery.'**
  String get reasonDuplicatePurchase;

  /// No description provided for @reasonDuplicateMoney.
  ///
  /// In en, this message translates to:
  /// **'The same amount is already recorded for this day. Use this only if it was paid twice.'**
  String get reasonDuplicateMoney;

  /// No description provided for @reasonBoughtIntoStock.
  ///
  /// In en, this message translates to:
  /// **'This is now bought into stock, so it may be counted twice. Use this only if it was bought separately.'**
  String get reasonBoughtIntoStock;

  /// No description provided for @reasonNewerCrop.
  ///
  /// In en, this message translates to:
  /// **'The pond already has a newer crop.'**
  String get reasonNewerCrop;

  /// No description provided for @sharedCost.
  ///
  /// In en, this message translates to:
  /// **'share of a farm bill'**
  String get sharedCost;

  /// No description provided for @reasonSharedCost.
  ///
  /// In en, this message translates to:
  /// **'This is one share of a bill for the whole farm. Remove the bill on the website.'**
  String get reasonSharedCost;

  /// No description provided for @bannedWord.
  ///
  /// In en, this message translates to:
  /// **'Banned'**
  String get bannedWord;

  /// No description provided for @bannedWarning.
  ///
  /// In en, this message translates to:
  /// **'This is or contains {name}, which is banned in shrimp and fish farming in India. A buyer can reject the whole harvest. Ask your technician before going on.'**
  String bannedWarning(String name);

  /// No description provided for @bannedReason.
  ///
  /// In en, this message translates to:
  /// **'This medicine is banned. Write why it was given.'**
  String get bannedReason;

  /// No description provided for @contents.
  ///
  /// In en, this message translates to:
  /// **'What is inside (from the label)'**
  String get contents;

  /// No description provided for @contentsHint.
  ///
  /// In en, this message translates to:
  /// **'Write the medicine names in English letters. They are checked against the government’s banned list.'**
  String get contentsHint;

  /// No description provided for @contentsMissing.
  ///
  /// In en, this message translates to:
  /// **'Contents not written'**
  String get contentsMissing;

  /// No description provided for @saveAnyway.
  ///
  /// In en, this message translates to:
  /// **'Save anyway'**
  String get saveAnyway;

  /// No description provided for @residueBanned.
  ///
  /// In en, this message translates to:
  /// **'A banned medicine was given to this pond: {names}.'**
  String residueBanned(String names);

  /// No description provided for @residueFound.
  ///
  /// In en, this message translates to:
  /// **'The lab found residue: {found}.'**
  String residueFound(String found);

  /// No description provided for @residueDo.
  ///
  /// In en, this message translates to:
  /// **'The harvest may be rejected. This stays until a later antibiotic test is clear.'**
  String get residueDo;

  /// No description provided for @residueShort.
  ///
  /// In en, this message translates to:
  /// **'Harvest may be rejected'**
  String get residueShort;

  /// No description provided for @labReport.
  ///
  /// In en, this message translates to:
  /// **'Lab report'**
  String get labReport;

  /// No description provided for @labTest.
  ///
  /// In en, this message translates to:
  /// **'Test'**
  String get labTest;

  /// No description provided for @labAntibiotic.
  ///
  /// In en, this message translates to:
  /// **'Antibiotic residue'**
  String get labAntibiotic;

  /// No description provided for @labDisease.
  ///
  /// In en, this message translates to:
  /// **'Disease'**
  String get labDisease;

  /// No description provided for @labOther.
  ///
  /// In en, this message translates to:
  /// **'Other test'**
  String get labOther;

  /// No description provided for @labResult.
  ///
  /// In en, this message translates to:
  /// **'Result'**
  String get labResult;

  /// No description provided for @labClear.
  ///
  /// In en, this message translates to:
  /// **'Clear'**
  String get labClear;

  /// No description provided for @labFound.
  ///
  /// In en, this message translates to:
  /// **'Found'**
  String get labFound;

  /// No description provided for @labWhat.
  ///
  /// In en, this message translates to:
  /// **'What was found'**
  String get labWhat;

  /// No description provided for @sampleDate.
  ///
  /// In en, this message translates to:
  /// **'Sample taken on'**
  String get sampleDate;

  /// No description provided for @labName.
  ///
  /// In en, this message translates to:
  /// **'Laboratory'**
  String get labName;

  /// No description provided for @reportNumber.
  ///
  /// In en, this message translates to:
  /// **'Report number'**
  String get reportNumber;

  /// No description provided for @countStock.
  ///
  /// In en, this message translates to:
  /// **'Count stock in the store'**
  String get countStock;

  /// No description provided for @countNote.
  ///
  /// In en, this message translates to:
  /// **'Record today’s feed and deliveries first'**
  String get countNote;

  /// No description provided for @countedNow.
  ///
  /// In en, this message translates to:
  /// **'Quantity counted'**
  String get countedNow;

  /// No description provided for @countWhy.
  ///
  /// In en, this message translates to:
  /// **'Why it differs from the entries'**
  String get countWhy;

  /// No description provided for @countSame.
  ///
  /// In en, this message translates to:
  /// **'No difference'**
  String get countSame;

  /// No description provided for @countDiffers.
  ///
  /// In en, this message translates to:
  /// **'The entries say {amount}. Choose why it differs.'**
  String countDiffers(String amount);

  /// No description provided for @countResult.
  ///
  /// In en, this message translates to:
  /// **'Difference {amount}'**
  String countResult(String amount);

  /// No description provided for @countMissedEntry.
  ///
  /// In en, this message translates to:
  /// **'An entry was missed or wrong'**
  String get countMissedEntry;

  /// No description provided for @countSpoiled.
  ///
  /// In en, this message translates to:
  /// **'Spoiled or damaged'**
  String get countSpoiled;

  /// No description provided for @countLost.
  ///
  /// In en, this message translates to:
  /// **'Lost or stolen'**
  String get countLost;

  /// No description provided for @countOther.
  ///
  /// In en, this message translates to:
  /// **'Other reason'**
  String get countOther;

  /// No description provided for @stockCount.
  ///
  /// In en, this message translates to:
  /// **'Counted'**
  String get stockCount;

  /// No description provided for @stockCounts.
  ///
  /// In en, this message translates to:
  /// **'Stock counts'**
  String get stockCounts;

  /// No description provided for @lowStock.
  ///
  /// In en, this message translates to:
  /// **'Low stock'**
  String get lowStock;

  /// No description provided for @enoughDays.
  ///
  /// In en, this message translates to:
  /// **'Enough for about {days} days'**
  String enoughDays(int days);

  /// No description provided for @members.
  ///
  /// In en, this message translates to:
  /// **'Staff and roles'**
  String get members;

  /// No description provided for @inviteMember.
  ///
  /// In en, this message translates to:
  /// **'Invite a person'**
  String get inviteMember;

  /// No description provided for @wholeCompany.
  ///
  /// In en, this message translates to:
  /// **'Whole company'**
  String get wholeCompany;

  /// No description provided for @choosePlace.
  ///
  /// In en, this message translates to:
  /// **'Choose at least one farm or pond'**
  String get choosePlace;

  /// No description provided for @invitesWaiting.
  ///
  /// In en, this message translates to:
  /// **'Invitations waiting'**
  String get invitesWaiting;

  /// No description provided for @inviteNote.
  ///
  /// In en, this message translates to:
  /// **'Ask the person to sign in with this number within 7 days. No message is sent yet.'**
  String get inviteNote;

  /// No description provided for @removeMemberQuestion.
  ///
  /// In en, this message translates to:
  /// **'Remove {mobile} from the company?'**
  String removeMemberQuestion(String mobile);

  /// No description provided for @you.
  ///
  /// In en, this message translates to:
  /// **'you'**
  String get you;

  /// No description provided for @invitedAs.
  ///
  /// In en, this message translates to:
  /// **'{company} invited you as {role}'**
  String invitedAs(String company, String role);

  /// No description provided for @joinCompany.
  ///
  /// In en, this message translates to:
  /// **'Join this company'**
  String get joinCompany;

  /// No description provided for @reasonForbidden.
  ///
  /// In en, this message translates to:
  /// **'You do not have access to make this change.'**
  String get reasonForbidden;

  /// No description provided for @roleOwner.
  ///
  /// In en, this message translates to:
  /// **'Owner'**
  String get roleOwner;

  /// No description provided for @roleManager.
  ///
  /// In en, this message translates to:
  /// **'Manager'**
  String get roleManager;

  /// No description provided for @roleSupervisor.
  ///
  /// In en, this message translates to:
  /// **'Supervisor'**
  String get roleSupervisor;

  /// No description provided for @roleWorker.
  ///
  /// In en, this message translates to:
  /// **'Pond worker'**
  String get roleWorker;

  /// No description provided for @roleTechnician.
  ///
  /// In en, this message translates to:
  /// **'Technician'**
  String get roleTechnician;

  /// No description provided for @roleStorekeeper.
  ///
  /// In en, this message translates to:
  /// **'Storekeeper'**
  String get roleStorekeeper;

  /// No description provided for @roleAccountant.
  ///
  /// In en, this message translates to:
  /// **'Accountant'**
  String get roleAccountant;

  /// No description provided for @myWorkToday.
  ///
  /// In en, this message translates to:
  /// **'My work today'**
  String get myWorkToday;

  /// No description provided for @teamToday.
  ///
  /// In en, this message translates to:
  /// **'Today’s work'**
  String get teamToday;

  /// No description provided for @tasksDone.
  ///
  /// In en, this message translates to:
  /// **'Done'**
  String get tasksDone;

  /// No description provided for @tasksDoneMeaning.
  ///
  /// In en, this message translates to:
  /// **'Tasks with an entry saved today, out of all scheduled.'**
  String get tasksDoneMeaning;

  /// No description provided for @tasksLate.
  ///
  /// In en, this message translates to:
  /// **'Late'**
  String get tasksLate;

  /// No description provided for @tasksLateMeaning.
  ///
  /// In en, this message translates to:
  /// **'Time has passed and no record is here. The work may still have been done.'**
  String get tasksLateMeaning;

  /// No description provided for @noNextTask.
  ///
  /// In en, this message translates to:
  /// **'Nothing more is due today.'**
  String get noNextTask;

  /// No description provided for @toCheck.
  ///
  /// In en, this message translates to:
  /// **'To check'**
  String get toCheck;

  /// No description provided for @toCheckMeaning.
  ///
  /// In en, this message translates to:
  /// **'Entries by others waiting for you to accept or send back.'**
  String get toCheckMeaning;

  /// No description provided for @onTime.
  ///
  /// In en, this message translates to:
  /// **'On time'**
  String get onTime;

  /// No description provided for @onTimeMeaning.
  ///
  /// In en, this message translates to:
  /// **'Recorded within the time allowed, out of tasks finished or past their time.'**
  String get onTimeMeaning;

  /// No description provided for @onTimeNothing.
  ///
  /// In en, this message translates to:
  /// **'No task is finished or past its time yet.'**
  String get onTimeNothing;

  /// No description provided for @noTasks.
  ///
  /// In en, this message translates to:
  /// **'No tasks are scheduled for your ponds. Ask your supervisor, or enter from Ponds.'**
  String get noTasks;

  /// No description provided for @noTasksYet.
  ///
  /// In en, this message translates to:
  /// **'No tasks scheduled yet.'**
  String get noTasksYet;

  /// No description provided for @dueAt.
  ///
  /// In en, this message translates to:
  /// **'Due {time}'**
  String dueAt(String time);

  /// No description provided for @lateSince.
  ///
  /// In en, this message translates to:
  /// **'Late · was due {time} · no record received'**
  String lateSince(String time);

  /// No description provided for @doneAt.
  ///
  /// In en, this message translates to:
  /// **'Done {time}'**
  String doneAt(String time);

  /// No description provided for @doneLateAt.
  ///
  /// In en, this message translates to:
  /// **'Done late, {time}'**
  String doneLateAt(String time);

  /// No description provided for @checked.
  ///
  /// In en, this message translates to:
  /// **'Checked'**
  String get checked;

  /// No description provided for @waitingCheck.
  ///
  /// In en, this message translates to:
  /// **'Waiting for check'**
  String get waitingCheck;

  /// No description provided for @saveEntry.
  ///
  /// In en, this message translates to:
  /// **'Save entry'**
  String get saveEntry;

  /// No description provided for @otherWork.
  ///
  /// In en, this message translates to:
  /// **'Other work'**
  String get otherWork;

  /// No description provided for @enterFeed.
  ///
  /// In en, this message translates to:
  /// **'Enter feed given'**
  String get enterFeed;

  /// No description provided for @enterTray.
  ///
  /// In en, this message translates to:
  /// **'Enter check tray'**
  String get enterTray;

  /// No description provided for @enterWater.
  ///
  /// In en, this message translates to:
  /// **'Enter water reading'**
  String get enterWater;

  /// No description provided for @enterDeaths.
  ///
  /// In en, this message translates to:
  /// **'Enter deaths'**
  String get enterDeaths;

  /// No description provided for @addSampling.
  ///
  /// In en, this message translates to:
  /// **'Weigh a shrimp sample'**
  String get addSampling;

  /// No description provided for @addHarvest.
  ///
  /// In en, this message translates to:
  /// **'Record a harvest'**
  String get addHarvest;

  /// No description provided for @addMedicine.
  ///
  /// In en, this message translates to:
  /// **'Record medicine given'**
  String get addMedicine;

  /// No description provided for @addLab.
  ///
  /// In en, this message translates to:
  /// **'Add a lab report'**
  String get addLab;

  /// No description provided for @useStockHere.
  ///
  /// In en, this message translates to:
  /// **'Use stock in this pond'**
  String get useStockHere;

  /// No description provided for @setPrice.
  ///
  /// In en, this message translates to:
  /// **'Set expected selling price'**
  String get setPrice;

  /// No description provided for @setSurvival.
  ///
  /// In en, this message translates to:
  /// **'Set survival percentage'**
  String get setSurvival;

  /// No description provided for @explainDelay.
  ///
  /// In en, this message translates to:
  /// **'Say why it is late'**
  String get explainDelay;

  /// No description provided for @delayGiven.
  ///
  /// In en, this message translates to:
  /// **'Reason given: {reason}'**
  String delayGiven(String reason);

  /// No description provided for @rejectedBecause.
  ///
  /// In en, this message translates to:
  /// **'Entry sent back: {reason}'**
  String rejectedBecause(String reason);

  /// No description provided for @doneToday.
  ///
  /// In en, this message translates to:
  /// **'Done today'**
  String get doneToday;

  /// No description provided for @lateHeading.
  ///
  /// In en, this message translates to:
  /// **'Late: no record received'**
  String get lateHeading;

  /// No description provided for @allToday.
  ///
  /// In en, this message translates to:
  /// **'All tasks today'**
  String get allToday;

  /// No description provided for @verify.
  ///
  /// In en, this message translates to:
  /// **'Correct, accept'**
  String get verify;

  /// No description provided for @reject.
  ///
  /// In en, this message translates to:
  /// **'Wrong, send back'**
  String get reject;

  /// No description provided for @rejectWhy.
  ///
  /// In en, this message translates to:
  /// **'What is wrong with this entry?'**
  String get rejectWhy;

  /// No description provided for @setSchedule.
  ///
  /// In en, this message translates to:
  /// **'Daily schedule'**
  String get setSchedule;

  /// No description provided for @scheduleNote.
  ///
  /// In en, this message translates to:
  /// **'Set what is expected on each pond every day. The times are your own choice.'**
  String get scheduleNote;

  /// No description provided for @addTask.
  ///
  /// In en, this message translates to:
  /// **'Add task'**
  String get addTask;

  /// No description provided for @taskTime.
  ///
  /// In en, this message translates to:
  /// **'Time (HH:MM)'**
  String get taskTime;

  /// No description provided for @minutesAllowed.
  ///
  /// In en, this message translates to:
  /// **'Minutes allowed'**
  String get minutesAllowed;

  /// No description provided for @minutesAllowedHint.
  ///
  /// In en, this message translates to:
  /// **'After the time, how long before the task shows as late.'**
  String get minutesAllowedHint;

  /// No description provided for @allowedMinutes.
  ///
  /// In en, this message translates to:
  /// **'Late after {minutes} minutes'**
  String allowedMinutes(String minutes);

  /// No description provided for @needsCheck.
  ///
  /// In en, this message translates to:
  /// **'A supervisor must check it'**
  String get needsCheck;

  /// No description provided for @taskExists.
  ///
  /// In en, this message translates to:
  /// **'This task is already on the schedule'**
  String get taskExists;

  /// No description provided for @taskFeed.
  ///
  /// In en, this message translates to:
  /// **'Feed, meal {n}'**
  String taskFeed(String n);

  /// No description provided for @taskTray.
  ///
  /// In en, this message translates to:
  /// **'Check tray, meal {n}'**
  String taskTray(String n);

  /// No description provided for @taskWaterAm.
  ///
  /// In en, this message translates to:
  /// **'Morning water test'**
  String get taskWaterAm;

  /// No description provided for @taskWaterPm.
  ///
  /// In en, this message translates to:
  /// **'Evening water test'**
  String get taskWaterPm;

  /// No description provided for @taskDeaths.
  ///
  /// In en, this message translates to:
  /// **'Mortality check'**
  String get taskDeaths;

  /// No description provided for @signInHelp.
  ///
  /// In en, this message translates to:
  /// **'Enter your mobile number. A 6-digit OTP is sent to it. There is no password.'**
  String get signInHelp;

  /// No description provided for @enterCodeTitle.
  ///
  /// In en, this message translates to:
  /// **'Enter the OTP'**
  String get enterCodeTitle;

  /// No description provided for @codeRules.
  ///
  /// In en, this message translates to:
  /// **'The OTP works for 5 minutes. After 5 wrong tries, ask for a new one.'**
  String get codeRules;

  /// No description provided for @checkingCode.
  ///
  /// In en, this message translates to:
  /// **'Checking the OTP…'**
  String get checkingCode;

  /// No description provided for @newCodeSent.
  ///
  /// In en, this message translates to:
  /// **'A new OTP was sent. The earlier one no longer works.'**
  String get newCodeSent;

  /// No description provided for @setUpCompany.
  ///
  /// In en, this message translates to:
  /// **'Set up your company'**
  String get setUpCompany;

  /// No description provided for @createCompany.
  ///
  /// In en, this message translates to:
  /// **'Create company'**
  String get createCompany;

  /// No description provided for @yourWork.
  ///
  /// In en, this message translates to:
  /// **'What is your work?'**
  String get yourWork;

  /// No description provided for @chooseWork.
  ///
  /// In en, this message translates to:
  /// **'Choose at least one kind of work'**
  String get chooseWork;

  /// No description provided for @workSoon.
  ///
  /// In en, this message translates to:
  /// **'Only the shrimp farm screens are ready today. The others are coming soon.'**
  String get workSoon;

  /// No description provided for @btShrimpFarm.
  ///
  /// In en, this message translates to:
  /// **'Shrimp farm'**
  String get btShrimpFarm;

  /// No description provided for @btFishFarm.
  ///
  /// In en, this message translates to:
  /// **'Fish farm'**
  String get btFishFarm;

  /// No description provided for @btHatchery.
  ///
  /// In en, this message translates to:
  /// **'Hatchery'**
  String get btHatchery;

  /// No description provided for @btNursery.
  ///
  /// In en, this message translates to:
  /// **'Nursery'**
  String get btNursery;

  /// No description provided for @btFeedDealer.
  ///
  /// In en, this message translates to:
  /// **'Feed dealer'**
  String get btFeedDealer;

  /// No description provided for @btMedicineShop.
  ///
  /// In en, this message translates to:
  /// **'Medicine / aqua shop'**
  String get btMedicineShop;

  /// No description provided for @btDistributor.
  ///
  /// In en, this message translates to:
  /// **'Feed company distributor'**
  String get btDistributor;

  /// No description provided for @btTechnician.
  ///
  /// In en, this message translates to:
  /// **'Technician / consultant'**
  String get btTechnician;

  /// No description provided for @btLab.
  ///
  /// In en, this message translates to:
  /// **'Aqua lab'**
  String get btLab;

  /// No description provided for @btBuyer.
  ///
  /// In en, this message translates to:
  /// **'Harvest buyer / trader'**
  String get btBuyer;

  /// No description provided for @btHarvestServices.
  ///
  /// In en, this message translates to:
  /// **'Netting, ice, vehicles'**
  String get btHarvestServices;

  /// No description provided for @btProcessing.
  ///
  /// In en, this message translates to:
  /// **'Processing plant / exporter'**
  String get btProcessing;

  /// No description provided for @comingSoonTitle.
  ///
  /// In en, this message translates to:
  /// **'Coming soon'**
  String get comingSoonTitle;

  /// No description provided for @comingSoonBody.
  ///
  /// In en, this message translates to:
  /// **'The screens for your kind of work are not ready yet. If your company grows shrimp, the owner can switch the shrimp farm on from the website, under Company.'**
  String get comingSoonBody;

  /// No description provided for @reasonPackOff.
  ///
  /// In en, this message translates to:
  /// **'This part of AquaFlow is switched off for your company.'**
  String get reasonPackOff;

  /// No description provided for @companyPaused.
  ///
  /// In en, this message translates to:
  /// **'This company is paused. Contact AquaFlow support.'**
  String get companyPaused;

  /// No description provided for @partiesTitle.
  ///
  /// In en, this message translates to:
  /// **'Business contacts'**
  String get partiesTitle;

  /// No description provided for @addParty.
  ///
  /// In en, this message translates to:
  /// **'Add a contact'**
  String get addParty;

  /// No description provided for @partyKind.
  ///
  /// In en, this message translates to:
  /// **'Kind'**
  String get partyKind;

  /// No description provided for @partyName.
  ///
  /// In en, this message translates to:
  /// **'Name'**
  String get partyName;

  /// No description provided for @kindFarmer.
  ///
  /// In en, this message translates to:
  /// **'Farmer'**
  String get kindFarmer;

  /// No description provided for @kindDealer.
  ///
  /// In en, this message translates to:
  /// **'Dealer'**
  String get kindDealer;

  /// No description provided for @kindSupplier.
  ///
  /// In en, this message translates to:
  /// **'Supplier'**
  String get kindSupplier;

  /// No description provided for @kindBuyer.
  ///
  /// In en, this message translates to:
  /// **'Buyer'**
  String get kindBuyer;

  /// No description provided for @kindLab.
  ///
  /// In en, this message translates to:
  /// **'Lab'**
  String get kindLab;

  /// No description provided for @kindTechnician.
  ///
  /// In en, this message translates to:
  /// **'Technician'**
  String get kindTechnician;

  /// No description provided for @kindOther.
  ///
  /// In en, this message translates to:
  /// **'Other'**
  String get kindOther;

  /// No description provided for @village.
  ///
  /// In en, this message translates to:
  /// **'Village'**
  String get village;

  /// No description provided for @gstin.
  ///
  /// In en, this message translates to:
  /// **'GSTIN'**
  String get gstin;

  /// No description provided for @invalidGstin.
  ///
  /// In en, this message translates to:
  /// **'Enter the 15-character GSTIN'**
  String get invalidGstin;

  /// No description provided for @openingSide.
  ///
  /// In en, this message translates to:
  /// **'Opening balance is'**
  String get openingSide;

  /// No description provided for @openNone.
  ///
  /// In en, this message translates to:
  /// **'None'**
  String get openNone;

  /// No description provided for @openWeOwe.
  ///
  /// In en, this message translates to:
  /// **'We owe them'**
  String get openWeOwe;

  /// No description provided for @openTheyOwe.
  ///
  /// In en, this message translates to:
  /// **'They owe us'**
  String get openTheyOwe;

  /// No description provided for @openingAmount.
  ///
  /// In en, this message translates to:
  /// **'Opening amount (₹)'**
  String get openingAmount;

  /// No description provided for @creditLimit.
  ///
  /// In en, this message translates to:
  /// **'Credit limit (₹)'**
  String get creditLimit;

  /// No description provided for @editParty.
  ///
  /// In en, this message translates to:
  /// **'Change details'**
  String get editParty;

  /// No description provided for @hideParty.
  ///
  /// In en, this message translates to:
  /// **'Hide from the list'**
  String get hideParty;

  /// No description provided for @showParty.
  ///
  /// In en, this message translates to:
  /// **'Show in the list again'**
  String get showParty;

  /// No description provided for @hiddenParty.
  ///
  /// In en, this message translates to:
  /// **'Hidden'**
  String get hiddenParty;

  /// No description provided for @showHidden.
  ///
  /// In en, this message translates to:
  /// **'Show hidden contacts'**
  String get showHidden;

  /// No description provided for @sharedMobile.
  ///
  /// In en, this message translates to:
  /// **'Same number as another contact'**
  String get sharedMobile;

  /// No description provided for @noParties.
  ///
  /// In en, this message translates to:
  /// **'No contacts yet'**
  String get noParties;

  /// No description provided for @theyOweYou.
  ///
  /// In en, this message translates to:
  /// **'They owe you'**
  String get theyOweYou;

  /// No description provided for @hidePartyQuestion.
  ///
  /// In en, this message translates to:
  /// **'Hide this contact? The history stays, and no new purchases or payments can be added.'**
  String get hidePartyQuestion;

  /// No description provided for @nothingChanged.
  ///
  /// In en, this message translates to:
  /// **'Nothing was changed'**
  String get nothingChanged;

  /// No description provided for @allKinds.
  ///
  /// In en, this message translates to:
  /// **'All kinds'**
  String get allKinds;

  /// No description provided for @searchParty.
  ///
  /// In en, this message translates to:
  /// **'Search by name, mobile or village'**
  String get searchParty;

  /// No description provided for @alertAck.
  ///
  /// In en, this message translates to:
  /// **'I have seen this'**
  String get alertAck;

  /// No description provided for @alertSeen.
  ///
  /// In en, this message translates to:
  /// **'Seen'**
  String get alertSeen;

  /// No description provided for @call.
  ///
  /// In en, this message translates to:
  /// **'Call'**
  String get call;

  /// No description provided for @whatsapp.
  ///
  /// In en, this message translates to:
  /// **'WhatsApp'**
  String get whatsapp;

  /// No description provided for @openFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not open it on this phone'**
  String get openFailed;

  /// No description provided for @reasonPriceNeeded.
  ///
  /// In en, this message translates to:
  /// **'The earlier entry has a price. Remove it and enter it again with the price.'**
  String get reasonPriceNeeded;

  /// No description provided for @tabHome.
  ///
  /// In en, this message translates to:
  /// **'Home'**
  String get tabHome;

  /// No description provided for @ponds.
  ///
  /// In en, this message translates to:
  /// **'Ponds'**
  String get ponds;

  /// No description provided for @tabTasks.
  ///
  /// In en, this message translates to:
  /// **'Tasks'**
  String get tabTasks;

  /// No description provided for @tabAlerts.
  ///
  /// In en, this message translates to:
  /// **'Alerts'**
  String get tabAlerts;

  /// No description provided for @tabMore.
  ///
  /// In en, this message translates to:
  /// **'More'**
  String get tabMore;

  /// No description provided for @choosePond.
  ///
  /// In en, this message translates to:
  /// **'Choose a pond'**
  String get choosePond;

  /// No description provided for @summaryTab.
  ///
  /// In en, this message translates to:
  /// **'Summary'**
  String get summaryTab;

  /// No description provided for @entriesTab.
  ///
  /// In en, this message translates to:
  /// **'Entries'**
  String get entriesTab;

  /// No description provided for @noEntries.
  ///
  /// In en, this message translates to:
  /// **'No entries yet'**
  String get noEntries;

  /// No description provided for @noPastCrops.
  ///
  /// In en, this message translates to:
  /// **'No past crops yet'**
  String get noPastCrops;

  /// No description provided for @weightShort.
  ///
  /// In en, this message translates to:
  /// **'Weight'**
  String get weightShort;

  /// No description provided for @oxygenShort.
  ///
  /// In en, this message translates to:
  /// **'Oxygen'**
  String get oxygenShort;

  /// No description provided for @pondsWithCrop.
  ///
  /// In en, this message translates to:
  /// **'Ponds with a crop'**
  String get pondsWithCrop;

  /// No description provided for @outOfPonds.
  ///
  /// In en, this message translates to:
  /// **'Out of {count} ponds'**
  String outOfPonds(int count);

  /// No description provided for @fedTodayMeaning.
  ///
  /// In en, this message translates to:
  /// **'In all ponds'**
  String get fedTodayMeaning;

  /// No description provided for @youOweMeaning.
  ///
  /// In en, this message translates to:
  /// **'To dealers and others'**
  String get youOweMeaning;

  /// No description provided for @theyOweMeaning.
  ///
  /// In en, this message translates to:
  /// **'From buyers and others'**
  String get theyOweMeaning;

  /// No description provided for @todayHeading.
  ///
  /// In en, this message translates to:
  /// **'Today'**
  String get todayHeading;

  /// No description provided for @moneyHeading.
  ///
  /// In en, this message translates to:
  /// **'Money'**
  String get moneyHeading;

  /// No description provided for @shrimpHeading.
  ///
  /// In en, this message translates to:
  /// **'Shrimp and feed'**
  String get shrimpHeading;

  /// No description provided for @farmHeading.
  ///
  /// In en, this message translates to:
  /// **'Farm'**
  String get farmHeading;

  /// No description provided for @appHeading.
  ///
  /// In en, this message translates to:
  /// **'App'**
  String get appHeading;

  /// No description provided for @language.
  ///
  /// In en, this message translates to:
  /// **'Language'**
  String get language;

  /// No description provided for @goodMorning.
  ///
  /// In en, this message translates to:
  /// **'Good morning'**
  String get goodMorning;

  /// No description provided for @goodAfternoon.
  ///
  /// In en, this message translates to:
  /// **'Good afternoon'**
  String get goodAfternoon;

  /// No description provided for @goodEvening.
  ///
  /// In en, this message translates to:
  /// **'Good evening'**
  String get goodEvening;

  /// No description provided for @addYourName.
  ///
  /// In en, this message translates to:
  /// **'Add your name'**
  String get addYourName;

  /// No description provided for @noNameYet.
  ///
  /// In en, this message translates to:
  /// **'No name yet'**
  String get noNameYet;

  /// No description provided for @yourName.
  ///
  /// In en, this message translates to:
  /// **'Your name'**
  String get yourName;

  /// No description provided for @yourNameNote.
  ///
  /// In en, this message translates to:
  /// **'People in your company see this name on your entries.'**
  String get yourNameNote;

  /// No description provided for @profile.
  ///
  /// In en, this message translates to:
  /// **'Profile'**
  String get profile;

  /// No description provided for @myDetails.
  ///
  /// In en, this message translates to:
  /// **'My details'**
  String get myDetails;

  /// No description provided for @companyLabel.
  ///
  /// In en, this message translates to:
  /// **'Company'**
  String get companyLabel;

  /// No description provided for @pondsYouSee.
  ///
  /// In en, this message translates to:
  /// **'Ponds you can see'**
  String get pondsYouSee;

  /// No description provided for @securityHeading.
  ///
  /// In en, this message translates to:
  /// **'Security'**
  String get securityHeading;

  /// No description provided for @signOutAll.
  ///
  /// In en, this message translates to:
  /// **'Sign out everywhere'**
  String get signOutAll;

  /// No description provided for @signOutAllNote.
  ///
  /// In en, this message translates to:
  /// **'Use this if you lose a phone'**
  String get signOutAllNote;

  /// No description provided for @signOutAllQuestion.
  ///
  /// In en, this message translates to:
  /// **'Sign out of this phone and every other phone and computer?'**
  String get signOutAllQuestion;

  /// No description provided for @notifications.
  ///
  /// In en, this message translates to:
  /// **'Notifications'**
  String get notifications;

  /// No description provided for @noNotifications.
  ///
  /// In en, this message translates to:
  /// **'All good. Nothing needs a look now.'**
  String get noNotifications;

  /// No description provided for @lateTasks.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 task is late} other{{count} tasks are late}}'**
  String lateTasks(int count);

  /// No description provided for @view.
  ///
  /// In en, this message translates to:
  /// **'View'**
  String get view;

  /// No description provided for @farmManagement.
  ///
  /// In en, this message translates to:
  /// **'My ponds'**
  String get farmManagement;

  /// No description provided for @farmManagementNote.
  ///
  /// In en, this message translates to:
  /// **'See all ponds and crops'**
  String get farmManagementNote;

  /// No description provided for @dailyEntryNote.
  ///
  /// In en, this message translates to:
  /// **'Feed, water, deaths'**
  String get dailyEntryNote;

  /// No description provided for @planNote.
  ///
  /// In en, this message translates to:
  /// **'Plan feed and water tests'**
  String get planNote;

  /// No description provided for @dashboard.
  ///
  /// In en, this message translates to:
  /// **'Dashboard'**
  String get dashboard;

  /// No description provided for @dashboardNote.
  ///
  /// In en, this message translates to:
  /// **'The whole farm in one page'**
  String get dashboardNote;

  /// No description provided for @actionCenter.
  ///
  /// In en, this message translates to:
  /// **'Action center'**
  String get actionCenter;

  /// No description provided for @actionCenterNote.
  ///
  /// In en, this message translates to:
  /// **'The things you use most'**
  String get actionCenterNote;

  /// No description provided for @toDecide.
  ///
  /// In en, this message translates to:
  /// **'Entries to decide'**
  String get toDecide;

  /// No description provided for @pondStatus.
  ///
  /// In en, this message translates to:
  /// **'Pond status'**
  String get pondStatus;

  /// No description provided for @pondsGood.
  ///
  /// In en, this message translates to:
  /// **'Ponds good'**
  String get pondsGood;

  /// No description provided for @pondsIssue.
  ///
  /// In en, this message translates to:
  /// **'Ponds with a problem'**
  String get pondsIssue;

  /// No description provided for @waterQuality.
  ///
  /// In en, this message translates to:
  /// **'Water quality'**
  String get waterQuality;

  /// No description provided for @lastTwoDays.
  ///
  /// In en, this message translates to:
  /// **'Today and yesterday'**
  String get lastTwoDays;

  /// No description provided for @lowestOxygen.
  ///
  /// In en, this message translates to:
  /// **'Lowest oxygen'**
  String get lowestOxygen;

  /// No description provided for @waterTemperature.
  ///
  /// In en, this message translates to:
  /// **'Water temperature'**
  String get waterTemperature;

  /// No description provided for @tasksDoneToday.
  ///
  /// In en, this message translates to:
  /// **'Tasks done today'**
  String get tasksDoneToday;

  /// No description provided for @farmOverview.
  ///
  /// In en, this message translates to:
  /// **'Farm overview'**
  String get farmOverview;

  /// No description provided for @growthHeading.
  ///
  /// In en, this message translates to:
  /// **'Growth and feed'**
  String get growthHeading;

  /// No description provided for @pondsNoReading.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 pond has no recent reading} other{{count} ponds have no recent reading}}'**
  String pondsNoReading(int count);

  /// No description provided for @biomassFrom.
  ///
  /// In en, this message translates to:
  /// **'Biomass from {n} of {total} ponds; the others need a sampling'**
  String biomassFrom(int n, int total);

  /// No description provided for @moneyNote.
  ///
  /// In en, this message translates to:
  /// **'You owe {owe}. They owe you {due}.'**
  String moneyNote(String owe, String due);

  /// No description provided for @registers.
  ///
  /// In en, this message translates to:
  /// **'Registers'**
  String get registers;

  /// No description provided for @regWater.
  ///
  /// In en, this message translates to:
  /// **'Water readings'**
  String get regWater;

  /// No description provided for @regFeed.
  ///
  /// In en, this message translates to:
  /// **'Feed register'**
  String get regFeed;

  /// No description provided for @regGrowth.
  ///
  /// In en, this message translates to:
  /// **'Growth register'**
  String get regGrowth;

  /// No description provided for @regDeaths.
  ///
  /// In en, this message translates to:
  /// **'Deaths register'**
  String get regDeaths;

  /// No description provided for @regMedicine.
  ///
  /// In en, this message translates to:
  /// **'Medicine and stock used'**
  String get regMedicine;

  /// No description provided for @regLab.
  ///
  /// In en, this message translates to:
  /// **'Lab reports'**
  String get regLab;

  /// No description provided for @regHarvest.
  ///
  /// In en, this message translates to:
  /// **'Harvests'**
  String get regHarvest;

  /// No description provided for @regCosts.
  ///
  /// In en, this message translates to:
  /// **'Expenses'**
  String get regCosts;

  /// No description provided for @lastEntry.
  ///
  /// In en, this message translates to:
  /// **'Last entry {date}'**
  String lastEntry(String date);

  /// No description provided for @allReadings.
  ///
  /// In en, this message translates to:
  /// **'All readings'**
  String get allReadings;

  /// No description provided for @allPonds.
  ///
  /// In en, this message translates to:
  /// **'All ponds'**
  String get allPonds;

  /// No description provided for @pastReadings.
  ///
  /// In en, this message translates to:
  /// **'Past water readings'**
  String get pastReadings;

  /// No description provided for @noPondHere.
  ///
  /// In en, this message translates to:
  /// **'No pond is in this list now.'**
  String get noPondHere;

  /// No description provided for @pondsUnread.
  ///
  /// In en, this message translates to:
  /// **'Ponds with no recent reading'**
  String get pondsUnread;

  /// No description provided for @noTaskHere.
  ///
  /// In en, this message translates to:
  /// **'No task is in this list.'**
  String get noTaskHere;

  /// No description provided for @peopleHeading.
  ///
  /// In en, this message translates to:
  /// **'People at work'**
  String get peopleHeading;

  /// No description provided for @entriesToday.
  ///
  /// In en, this message translates to:
  /// **'Entries today: {n}'**
  String entriesToday(int n);

  /// No description provided for @trackFarm.
  ///
  /// In en, this message translates to:
  /// **'Track your farm performance'**
  String get trackFarm;

  /// No description provided for @aquaReport.
  ///
  /// In en, this message translates to:
  /// **'Aquaculture report'**
  String get aquaReport;

  /// No description provided for @monthReport.
  ///
  /// In en, this message translates to:
  /// **'Monthly report'**
  String get monthReport;

  /// No description provided for @monthBefore.
  ///
  /// In en, this message translates to:
  /// **'Previous month'**
  String get monthBefore;

  /// No description provided for @monthAfter.
  ///
  /// In en, this message translates to:
  /// **'Next month'**
  String get monthAfter;

  /// No description provided for @supportSettings.
  ///
  /// In en, this message translates to:
  /// **'Support and settings'**
  String get supportSettings;

  /// No description provided for @resources.
  ///
  /// In en, this message translates to:
  /// **'Resources'**
  String get resources;

  /// No description provided for @raiseIssue.
  ///
  /// In en, this message translates to:
  /// **'Raise an issue'**
  String get raiseIssue;

  /// No description provided for @raiseIssueNote.
  ///
  /// In en, this message translates to:
  /// **'Write what is wrong. WhatsApp opens with your words, and you choose who gets them.'**
  String get raiseIssueNote;

  /// No description provided for @issueLabel.
  ///
  /// In en, this message translates to:
  /// **'What is wrong?'**
  String get issueLabel;

  /// No description provided for @issueEmpty.
  ///
  /// In en, this message translates to:
  /// **'Write a few words first'**
  String get issueEmpty;

  /// No description provided for @sendWhatsapp.
  ///
  /// In en, this message translates to:
  /// **'Send on WhatsApp'**
  String get sendWhatsapp;

  /// No description provided for @howTo.
  ///
  /// In en, this message translates to:
  /// **'How to use the app'**
  String get howTo;

  /// No description provided for @safeWater.
  ///
  /// In en, this message translates to:
  /// **'Safe water'**
  String get safeWater;

  /// No description provided for @atLeast.
  ///
  /// In en, this message translates to:
  /// **'{n} or more'**
  String atLeast(String n);

  /// No description provided for @atMost.
  ///
  /// In en, this message translates to:
  /// **'{n} or less'**
  String atMost(String n);

  /// No description provided for @helpEntry.
  ///
  /// In en, this message translates to:
  /// **'How do I enter feed and water?'**
  String get helpEntry;

  /// No description provided for @helpEntryAnswer.
  ///
  /// In en, this message translates to:
  /// **'Open Ponds and tap your pond, then tap Add daily entry. Fill in what you know and save. Empty boxes are left out.'**
  String get helpEntryAnswer;

  /// No description provided for @helpOffline.
  ///
  /// In en, this message translates to:
  /// **'What if there is no network?'**
  String get helpOffline;

  /// No description provided for @helpOfflineAnswer.
  ///
  /// In en, this message translates to:
  /// **'Keep working. Entries are saved on the phone and sent when the network is back. The line at the bottom shows what is still waiting.'**
  String get helpOfflineAnswer;

  /// No description provided for @helpRed.
  ///
  /// In en, this message translates to:
  /// **'What does red mean?'**
  String get helpRed;

  /// No description provided for @helpRedAnswer.
  ///
  /// In en, this message translates to:
  /// **'A reading is outside the safe range of your farm, or something needs a decision. Tap it to see why.'**
  String get helpRedAnswer;

  /// No description provided for @helpMistake.
  ///
  /// In en, this message translates to:
  /// **'I entered something wrong'**
  String get helpMistake;

  /// No description provided for @helpMistakeAnswer.
  ///
  /// In en, this message translates to:
  /// **'Open the pond, find the entry in its history and remove it, then enter it again. If you cannot remove it, ask your supervisor or manager.'**
  String get helpMistakeAnswer;

  /// No description provided for @noSample.
  ///
  /// In en, this message translates to:
  /// **'No sample'**
  String get noSample;

  /// No description provided for @pondVisits.
  ///
  /// In en, this message translates to:
  /// **'Pond visits'**
  String get pondVisits;

  /// No description provided for @planVisits.
  ///
  /// In en, this message translates to:
  /// **'Plan visits'**
  String get planVisits;

  /// No description provided for @visitWhichPond.
  ///
  /// In en, this message translates to:
  /// **'Which pond?'**
  String get visitWhichPond;

  /// No description provided for @visitYou.
  ///
  /// In en, this message translates to:
  /// **'You'**
  String get visitYou;

  /// No description provided for @visitReason.
  ///
  /// In en, this message translates to:
  /// **'Why the pond needs visits'**
  String get visitReason;

  /// No description provided for @visitReasonHint.
  ///
  /// In en, this message translates to:
  /// **'For example: low oxygen, possible disease, routine check'**
  String get visitReasonHint;

  /// No description provided for @visitReasonNeeded.
  ///
  /// In en, this message translates to:
  /// **'Write why the pond needs visits'**
  String get visitReasonNeeded;

  /// No description provided for @visitPerson.
  ///
  /// In en, this message translates to:
  /// **'Who will go'**
  String get visitPerson;

  /// No description provided for @visitStart.
  ///
  /// In en, this message translates to:
  /// **'First visit'**
  String get visitStart;

  /// No description provided for @visitStartPast.
  ///
  /// In en, this message translates to:
  /// **'The first visit cannot be before today'**
  String get visitStartPast;

  /// No description provided for @visitLength.
  ///
  /// In en, this message translates to:
  /// **'For how many days'**
  String get visitLength;

  /// No description provided for @visitLengthWrong.
  ///
  /// In en, this message translates to:
  /// **'Enter 1 to 60 days'**
  String get visitLengthWrong;

  /// No description provided for @visitEvery.
  ///
  /// In en, this message translates to:
  /// **'How often'**
  String get visitEvery;

  /// No description provided for @visitDaily.
  ///
  /// In en, this message translates to:
  /// **'Every day'**
  String get visitDaily;

  /// No description provided for @visitEveryDays.
  ///
  /// In en, this message translates to:
  /// **'Every {n} days'**
  String visitEveryDays(int n);

  /// No description provided for @visitAlertNote.
  ///
  /// In en, this message translates to:
  /// **'The alert stays open until a new reading is within the safe range.'**
  String get visitAlertNote;

  /// No description provided for @visitsPlanned.
  ///
  /// In en, this message translates to:
  /// **'Visits planned: {who}'**
  String visitsPlanned(String who);

  /// No description provided for @visitsForYou.
  ///
  /// In en, this message translates to:
  /// **'{n, plural, =1{1 pond visit for you today} other{{n} pond visits for you today}}'**
  String visitsForYou(int n);

  /// No description provided for @visitsToDecide.
  ///
  /// In en, this message translates to:
  /// **'{n, plural, =1{1 visit plan to close or extend} other{{n} visit plans to close or extend}}'**
  String visitsToDecide(int n);

  /// No description provided for @visitBy.
  ///
  /// In en, this message translates to:
  /// **'Visitor: {who}'**
  String visitBy(String who);

  /// No description provided for @noVisits.
  ///
  /// In en, this message translates to:
  /// **'No visits are planned.'**
  String get noVisits;

  /// No description provided for @visitsPast.
  ///
  /// In en, this message translates to:
  /// **'Past visits'**
  String get visitsPast;

  /// No description provided for @writeVisit.
  ///
  /// In en, this message translates to:
  /// **'Write what I found'**
  String get writeVisit;

  /// No description provided for @visitDay.
  ///
  /// In en, this message translates to:
  /// **'Which day’s visit'**
  String get visitDay;

  /// No description provided for @visitFound.
  ///
  /// In en, this message translates to:
  /// **'What I found'**
  String get visitFound;

  /// No description provided for @visitFoundHint.
  ///
  /// In en, this message translates to:
  /// **'For example: two aerators were off, shrimp at the edge'**
  String get visitFoundHint;

  /// No description provided for @visitFoundNeeded.
  ///
  /// In en, this message translates to:
  /// **'Write what you found'**
  String get visitFoundNeeded;

  /// No description provided for @visitAdvice.
  ///
  /// In en, this message translates to:
  /// **'What to do next (optional)'**
  String get visitAdvice;

  /// No description provided for @visitAdviceWas.
  ///
  /// In en, this message translates to:
  /// **'To do: {advice}'**
  String visitAdviceWas(String advice);

  /// No description provided for @visitChange.
  ///
  /// In en, this message translates to:
  /// **'Change'**
  String get visitChange;

  /// No description provided for @extendVisits.
  ///
  /// In en, this message translates to:
  /// **'Add more days'**
  String get extendVisits;

  /// No description provided for @extendNote.
  ///
  /// In en, this message translates to:
  /// **'The last visit is now on {date}.'**
  String extendNote(String date);

  /// No description provided for @moreDays.
  ///
  /// In en, this message translates to:
  /// **'How many more days'**
  String get moreDays;

  /// No description provided for @extendWrong.
  ///
  /// In en, this message translates to:
  /// **'Enter 1 to {n} days'**
  String extendWrong(int n);

  /// No description provided for @extendTooShort.
  ///
  /// In en, this message translates to:
  /// **'That adds no visit from today on. Enter more days.'**
  String get extendTooShort;

  /// No description provided for @visitsSolved.
  ///
  /// In en, this message translates to:
  /// **'Problem solved'**
  String get visitsSolved;

  /// No description provided for @visitsSolvedNote.
  ///
  /// In en, this message translates to:
  /// **'End the visits? The findings stay in the history.'**
  String get visitsSolvedNote;

  /// No description provided for @stopVisits.
  ///
  /// In en, this message translates to:
  /// **'Stop visits'**
  String get stopVisits;

  /// No description provided for @stopVisitsNote.
  ///
  /// In en, this message translates to:
  /// **'Stop these visits? What was already found stays.'**
  String get stopVisitsNote;

  /// No description provided for @visitsStopped.
  ///
  /// In en, this message translates to:
  /// **'Stopped'**
  String get visitsStopped;

  /// No description provided for @visitsOver.
  ///
  /// In en, this message translates to:
  /// **'All days are over: solved, or add more days?'**
  String get visitsOver;

  /// No description provided for @visitDone.
  ///
  /// In en, this message translates to:
  /// **'Done'**
  String get visitDone;

  /// No description provided for @visitToday.
  ///
  /// In en, this message translates to:
  /// **'Today'**
  String get visitToday;

  /// No description provided for @visitMissed.
  ///
  /// In en, this message translates to:
  /// **'Missed'**
  String get visitMissed;

  /// No description provided for @visitPlanned.
  ///
  /// In en, this message translates to:
  /// **'Planned'**
  String get visitPlanned;

  /// No description provided for @reasonPersonNoAccess.
  ///
  /// In en, this message translates to:
  /// **'This person does not work at this pond any more.'**
  String get reasonPersonNoAccess;

  /// No description provided for @reasonVisitExists.
  ///
  /// In en, this message translates to:
  /// **'Visits were already planned for this alert.'**
  String get reasonVisitExists;

  /// No description provided for @reasonVisitDone.
  ///
  /// In en, this message translates to:
  /// **'Someone else already wrote about this visit.'**
  String get reasonVisitDone;

  /// No description provided for @reasonVisitClosed.
  ///
  /// In en, this message translates to:
  /// **'These visits were already ended.'**
  String get reasonVisitClosed;
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['en', 'hi', 'te'].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'en':
      return AppLocalizationsEn();
    case 'hi':
      return AppLocalizationsHi();
    case 'te':
      return AppLocalizationsTe();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
