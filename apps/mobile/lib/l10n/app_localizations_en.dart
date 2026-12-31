// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appTitle => 'AquaFlow';

  @override
  String get noPonds => 'No ponds added yet';

  @override
  String get changeLanguage => 'Change language';

  @override
  String get signIn => 'Sign in';

  @override
  String get signOut => 'Sign out';

  @override
  String get mobileNumber => 'Mobile number';

  @override
  String get sendCode => 'Get OTP';

  @override
  String get invalidMobile => 'Enter a 10-digit mobile number';

  @override
  String codeSentTo(String mobile) {
    return 'OTP sent to $mobile';
  }

  @override
  String get enterCode => '6-digit OTP';

  @override
  String get invalidCode => 'Enter the 6-digit OTP';

  @override
  String get resendCode => 'Send OTP again';

  @override
  String resendIn(int seconds) {
    return 'Send again in $seconds s';
  }

  @override
  String get changeNumber => 'Change mobile number';

  @override
  String get noNetwork => 'No network. Check your connection and try again.';

  @override
  String get somethingWrong => 'Something went wrong. Try again.';

  @override
  String get chooseCompany => 'Choose company';

  @override
  String get setUpFarm => 'Set up your farm';

  @override
  String get companyName => 'Company or owner name';

  @override
  String get farmName => 'Farm name';

  @override
  String get species => 'Species';

  @override
  String get vannamei => 'Vannamei';

  @override
  String get blackTiger => 'Black tiger';

  @override
  String get pondCount => 'Number of ponds';

  @override
  String pondCountRange(int max) {
    return 'Enter 1 to $max';
  }

  @override
  String get sizeUnit => 'Size unit';

  @override
  String get acres => 'Acres';

  @override
  String get cents => 'Cents';

  @override
  String get squareMetres => 'Square metres';

  @override
  String get sizeOfEachPond => 'Size of each pond';

  @override
  String pondNumber(int number) {
    return 'Pond $number';
  }

  @override
  String get invalidSize => 'Enter a valid size';

  @override
  String get required => 'Required';

  @override
  String get checkForm => 'Check the highlighted fields';

  @override
  String get createFarm => 'Create farm';

  @override
  String areaInAcres(String acres) {
    return '$acres acres';
  }

  @override
  String get showingSaved => 'No network. Showing saved information.';

  @override
  String get retry => 'Try again';

  @override
  String get couldNotLoad => 'Could not load your farm. Check the network.';

  @override
  String get noAccess => 'Your role cannot view farms yet.';

  @override
  String get save => 'Save';

  @override
  String get cancel => 'Cancel';

  @override
  String get add => 'Add a pond or farm';

  @override
  String get remove => 'Remove';

  @override
  String get removeQuestion => 'Remove this entry?';

  @override
  String get date => 'Date';

  @override
  String get enterNumber => 'Enter a valid number';

  @override
  String get startCrop => 'Start a new crop';

  @override
  String get recordStocking => 'Record seed stocking';

  @override
  String get alreadyStocked => 'Seed already stocked';

  @override
  String get stockingDate => 'Stocking date';

  @override
  String get seedCount => 'Seed count (PL)';

  @override
  String get hatchery => 'Hatchery';

  @override
  String get inPreparation => 'In preparation';

  @override
  String get sampling => 'Sampling';

  @override
  String get samplingNote =>
      'Count the shrimp in the net and weigh them together.';

  @override
  String get sampleCount => 'Number of shrimp';

  @override
  String get sampleWeight => 'Total weight (g)';

  @override
  String oddSample(int count, int weight, String average) {
    return '$count shrimp weighing $weight g together is $average g each. That is unusual for this crop. Check both numbers.';
  }

  @override
  String oddSampleAfter(int count, int weight, String average, String last) {
    return '$count shrimp weighing $weight g together is $average g each. The last sample was $last g each. Check both numbers.';
  }

  @override
  String get harvest => 'Harvest';

  @override
  String get finalHarvest => 'Final harvest';

  @override
  String get finalHarvestNote => 'A final harvest closes the crop.';

  @override
  String get weightKg => 'Weight (kg)';

  @override
  String get countPerKg => 'Count per kg';

  @override
  String get pricePerKg => 'Price per kg (₹)';

  @override
  String get deductions => 'Deductions (₹)';

  @override
  String get buyer => 'Buyer';

  @override
  String get addExpense => 'Add expense';

  @override
  String get category => 'Category';

  @override
  String get amountRupees => 'Amount (₹)';

  @override
  String get note => 'Note';

  @override
  String get catSeed => 'Seed';

  @override
  String get catFeed => 'Feed';

  @override
  String get catMedicine => 'Medicine';

  @override
  String get catPower => 'Electricity';

  @override
  String get catDiesel => 'Diesel';

  @override
  String get catLabour => 'Labour';

  @override
  String get catLease => 'Lease';

  @override
  String get catRepairs => 'Repairs';

  @override
  String get catOther => 'Other';

  @override
  String get expectedPrice => 'Expected price';

  @override
  String get expectedPriceNote =>
      'Used to estimate profit. Enter the price for the current count.';

  @override
  String get deductionPercent => 'Deductions (%)';

  @override
  String get survival => 'Survival';

  @override
  String get survivalNote =>
      'Your estimate replaces the figure worked out from recorded deaths.';

  @override
  String get survivalPercentLabel => 'Survival (%)';

  @override
  String get byOwner => 'your estimate';

  @override
  String get fromDeaths => 'from recorded deaths';

  @override
  String get addPond => 'Add pond';

  @override
  String get addFarm => 'Add farm';

  @override
  String get place => 'Place';

  @override
  String get pondName => 'Pond name';

  @override
  String get pondSize => 'Pond size';

  @override
  String get depthM => 'Depth (m)';

  @override
  String get pondType => 'Pond type';

  @override
  String get earthen => 'Earthen';

  @override
  String get lined => 'Lined';

  @override
  String get aerators => 'Number of aerators';

  @override
  String get dailyEntry => 'Add daily entry';

  @override
  String get meal => 'Meal';

  @override
  String get feed => 'Feed';

  @override
  String get feedKg => 'Feed (kg)';

  @override
  String get recordThisFeed => 'Record this feed';

  @override
  String get lastValueCheck => 'Last value. Check before saving.';

  @override
  String alreadyRecorded(String amount) {
    return 'Already recorded: $amount kg. Saving corrects it.';
  }

  @override
  String suggestedFeed(String amount) {
    return 'Suggested from check tray: $amount kg';
  }

  @override
  String get checkTray => 'Check tray';

  @override
  String get trayEmpty => 'Empty';

  @override
  String get traySome => 'Some left';

  @override
  String get trayMuch => 'Much left';

  @override
  String get water => 'Water';

  @override
  String get morning => 'Morning';

  @override
  String get evening => 'Evening';

  @override
  String get otherTime => 'Other time';

  @override
  String get oxygen => 'Dissolved oxygen (mg/L)';

  @override
  String get temperature => 'Temperature (°C)';

  @override
  String get salinity => 'Salinity (ppt)';

  @override
  String get mortality => 'Mortality';

  @override
  String get deadCount => 'Dead count';

  @override
  String get symptoms => 'Symptoms';

  @override
  String get nothingToSave => 'Nothing to save yet';

  @override
  String savedOnPhoneCount(int count) {
    return 'On phone, not sent: $count';
  }

  @override
  String get sending => 'Sending…';

  @override
  String get synced => 'All sent';

  @override
  String get noNetworkShort => 'No network';

  @override
  String get syncFailed => 'Could not send. Tap to retry.';

  @override
  String get demoMode => 'Demo farm';

  @override
  String get tryDemo => 'Try the demo farm';

  @override
  String get leaveDemo => 'Leave demo';

  @override
  String get noReading => 'No reading';

  @override
  String get good => 'Good';

  @override
  String get watch => 'Watch';

  @override
  String get danger => 'Danger';

  @override
  String get noCrop => 'No crop';

  @override
  String get fedToday => 'Fed today';

  @override
  String get cultureDay => 'DOC';

  @override
  String get averageWeight => 'Average weight';

  @override
  String get dailyGrowth => 'Daily growth';

  @override
  String get biomass => 'Biomass';

  @override
  String get feedUsed => 'Feed used';

  @override
  String get costSoFar => 'Cost so far';

  @override
  String get costPerKg => 'Cost per kg';

  @override
  String get harvested => 'Harvested';

  @override
  String get revenue => 'Revenue';

  @override
  String get expectedProfit => 'Expected profit';

  @override
  String get expectedProfitNote =>
      'If harvested today. Future costs are not included.';

  @override
  String get profit => 'Profit';

  @override
  String get totalCost => 'Total cost';

  @override
  String get profitPerAcre => 'Profit per acre';

  @override
  String get needsSampling => 'Needs a sampling';

  @override
  String get needsTwoSamplings => 'Needs two samplings';

  @override
  String get needsPrice => 'Enter an expected price';

  @override
  String get closeCrop => 'End this crop';

  @override
  String get closeCropQuestion =>
      'End this crop without a final harvest? Only the owner can open it again.';

  @override
  String get reopenCrop => 'Open this crop again';

  @override
  String get reopenCropQuestion =>
      'Open this closed crop again to correct a mistake? Its entries stay.';

  @override
  String get pastCrops => 'Past crops';

  @override
  String get needsAttention => 'Needs attention';

  @override
  String attentionCount(int count) {
    return '$count entries need your decision';
  }

  @override
  String get nothingWaiting => 'Nothing is waiting';

  @override
  String get reasonDuplicate => 'This was already recorded.';

  @override
  String get reasonClosed => 'The crop is already closed.';

  @override
  String get reasonCorrected => 'Someone else corrected this first.';

  @override
  String get reasonActiveCrop => 'This pond already has a crop.';

  @override
  String get reasonServerError =>
      'The server could not save it. Enter it again; if it happens again, contact support.';

  @override
  String get reasonOther => 'The server did not accept it';

  @override
  String get useThis => 'Keep this entry';

  @override
  String get discard => 'Remove this entry';

  @override
  String get notAccepted => 'Not accepted';

  @override
  String get dismissQuestion =>
      'Remove this entry? It was not saved on the server.';

  @override
  String unsentWarning(int count) {
    return '$count entries have not been sent. They stay on this phone and are sent when you sign in again.';
  }

  @override
  String get couldNotOpen => 'Could not open the farm data on this phone.';

  @override
  String get stock => 'Stock';

  @override
  String get dealers => 'Dealer accounts';

  @override
  String get addProduct => 'Add product';

  @override
  String get productName => 'Product name';

  @override
  String get productType => 'Type';

  @override
  String get unit => 'Unit';

  @override
  String get litres => 'litres';

  @override
  String get pieces => 'pieces';

  @override
  String get typeMineral => 'Mineral';

  @override
  String get typeProbiotic => 'Probiotic';

  @override
  String get typeChemical => 'Chemical';

  @override
  String get product => 'Product';

  @override
  String get quantity => 'Quantity';

  @override
  String quantityIn(String unit) {
    return 'Quantity ($unit)';
  }

  @override
  String get purchase => 'Purchase';

  @override
  String get delivery => 'Delivery';

  @override
  String get deliveries => 'Deliveries';

  @override
  String get addDelivery => 'Record a delivery';

  @override
  String get deliveryNote =>
      'The owner or accountant adds the price from the bill.';

  @override
  String get addPrice => 'Add the bill price';

  @override
  String get waitingPrice => 'Waiting for a price';

  @override
  String get waitingPriceNote =>
      'Already counted in stock. Value and crop cost stay low until priced.';

  @override
  String get reasonAlreadyPriced => 'This delivery already has a price.';

  @override
  String get addPurchase => 'Record a purchase';

  @override
  String get totalPrice => 'Total price (₹)';

  @override
  String get payment => 'Payment';

  @override
  String get onCredit => 'On credit';

  @override
  String get cashPaid => 'Cash';

  @override
  String get dealer => 'Dealer';

  @override
  String get noDealer => 'No dealer';

  @override
  String get chooseDealer => 'Choose the dealer for a credit purchase';

  @override
  String get batchNumber => 'Batch number';

  @override
  String get expiryDate => 'Expiry date (YYYY-MM-DD)';

  @override
  String get invalidDate => 'Enter the date as YYYY-MM-DD';

  @override
  String get addDealer => 'Add dealer';

  @override
  String get dealerName => 'Dealer name';

  @override
  String get youOwe => 'You owe';

  @override
  String get paidAhead => 'Paid in advance';

  @override
  String get payDealer => 'Record payment to dealer';

  @override
  String get noDealers => 'No dealers yet';

  @override
  String get noProducts => 'Add a product before recording stock';

  @override
  String get nothingInStock => 'Nothing in stock yet';

  @override
  String usedWithoutBill(String amount) {
    return 'Used without a purchase: $amount';
  }

  @override
  String get stockValue => 'Value';

  @override
  String get medicineDose => 'Medicine dose';

  @override
  String get issueStock => 'Stock used';

  @override
  String get withdrawalDays => 'Withdrawal days';

  @override
  String get reason => 'Reason';

  @override
  String withdrawalWarning(String date) {
    return 'Medicine withdrawal runs until $date';
  }

  @override
  String get harvestAnyway => 'Harvest anyway';

  @override
  String get useStock =>
      'This is bought into stock. Record the use from stock instead.';

  @override
  String get feedFromStock => 'Feed from stock';

  @override
  String get fromStock => 'Of which from stock';

  @override
  String get costIncomplete =>
      'Some stock used has no purchase price yet, so cost is too low.';

  @override
  String get farmLimits => 'Water limits and reminder';

  @override
  String get limitsNote =>
      'Defaults still need a technician to confirm them. Leave a box empty for no alert.';

  @override
  String get reminderTime => 'Reminder time (HH:MM), empty for none';

  @override
  String get invalidTime => 'Enter the time as HH:MM';

  @override
  String get minimum => 'minimum';

  @override
  String get maximum => 'maximum';

  @override
  String get criticalBelow => 'danger below';

  @override
  String get phSwing => 'pH change in one day, maximum';

  @override
  String get lowAboveHigh => 'Must not be above the upper limit';

  @override
  String get ammonia => 'Ammonia (mg/L)';

  @override
  String get nitrite => 'Nitrite (mg/L)';

  @override
  String get alkalinity => 'Alkalinity (mg/L)';

  @override
  String get transparency => 'Transparency (cm)';

  @override
  String get waterColour => 'Water colour';

  @override
  String get moreReadings => 'Add more water readings';

  @override
  String belowRange(String limit) {
    return 'Below the safe limit of $limit';
  }

  @override
  String aboveRange(String limit) {
    return 'Above the safe limit of $limit';
  }

  @override
  String get waterAlerts => 'Water alerts';

  @override
  String get noAlerts => 'All recent readings are within range';

  @override
  String alertCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count water alerts',
      one: '1 water alert',
    );
    return '$_temp0';
  }

  @override
  String alertLow(String name, String value, String limit) {
    return '$name $value, below $limit';
  }

  @override
  String alertHigh(String name, String value, String limit) {
    return '$name $value, above $limit';
  }

  @override
  String alertSwing(String value, String limit) {
    return 'pH changed by $value in a day, limit $limit';
  }

  @override
  String notRecordedToday(String ponds) {
    return 'Not recorded today: $ponds';
  }

  @override
  String get reminderTitle => 'Today\'s pond entry is due';

  @override
  String get undoHarvest => 'Undo the final harvest';

  @override
  String get undoHarvestQuestion =>
      'Remove the final harvest and open this crop again?';

  @override
  String stockCostNow(String amount) {
    return 'Bills changed after this crop closed. Its stock cost would now be $amount.';
  }

  @override
  String get updateStockCost => 'Update stock cost';

  @override
  String get reasonDuplicatePurchase =>
      'A purchase like this is already recorded. Use this only if it is a second delivery.';

  @override
  String get reasonDuplicateMoney =>
      'The same amount is already recorded for this day. Use this only if it was paid twice.';

  @override
  String get reasonBoughtIntoStock =>
      'This is now bought into stock, so it may be counted twice. Use this only if it was bought separately.';

  @override
  String get reasonNewerCrop => 'The pond already has a newer crop.';

  @override
  String get sharedCost => 'share of a farm bill';

  @override
  String get reasonSharedCost =>
      'This is one share of a bill for the whole farm. Remove the bill on the website.';

  @override
  String get bannedWord => 'Banned';

  @override
  String bannedWarning(String name) {
    return 'This is or contains $name, which is banned in shrimp and fish farming in India. A buyer can reject the whole harvest. Ask your technician before going on.';
  }

  @override
  String get bannedReason => 'This medicine is banned. Write why it was given.';

  @override
  String get contents => 'What is inside (from the label)';

  @override
  String get contentsHint =>
      'Write the medicine names in English letters. They are checked against the government’s banned list.';

  @override
  String get contentsMissing => 'Contents not written';

  @override
  String get saveAnyway => 'Save anyway';

  @override
  String residueBanned(String names) {
    return 'A banned medicine was given to this pond: $names.';
  }

  @override
  String residueFound(String found) {
    return 'The lab found residue: $found.';
  }

  @override
  String get residueDo =>
      'The harvest may be rejected. This stays until a later antibiotic test is clear.';

  @override
  String get residueShort => 'Harvest may be rejected';

  @override
  String get labReport => 'Lab report';

  @override
  String get labTest => 'Test';

  @override
  String get labAntibiotic => 'Antibiotic residue';

  @override
  String get labDisease => 'Disease';

  @override
  String get labOther => 'Other test';

  @override
  String get labResult => 'Result';

  @override
  String get labClear => 'Clear';

  @override
  String get labFound => 'Found';

  @override
  String get labWhat => 'What was found';

  @override
  String get sampleDate => 'Sample taken on';

  @override
  String get labName => 'Laboratory';

  @override
  String get reportNumber => 'Report number';

  @override
  String get countStock => 'Count stock in the store';

  @override
  String get countNote => 'Record today’s feed and deliveries first';

  @override
  String get countedNow => 'Quantity counted';

  @override
  String get countWhy => 'Why it differs from the entries';

  @override
  String get countSame => 'No difference';

  @override
  String countDiffers(String amount) {
    return 'The entries say $amount. Choose why it differs.';
  }

  @override
  String countResult(String amount) {
    return 'Difference $amount';
  }

  @override
  String get countMissedEntry => 'An entry was missed or wrong';

  @override
  String get countSpoiled => 'Spoiled or damaged';

  @override
  String get countLost => 'Lost or stolen';

  @override
  String get countOther => 'Other reason';

  @override
  String get stockCount => 'Counted';

  @override
  String get stockCounts => 'Stock counts';

  @override
  String get lowStock => 'Low stock';

  @override
  String enoughDays(int days) {
    return 'Enough for about $days days';
  }

  @override
  String get members => 'Staff and roles';

  @override
  String get inviteMember => 'Invite a person';

  @override
  String get wholeCompany => 'Whole company';

  @override
  String get choosePlace => 'Choose at least one farm or pond';

  @override
  String get invitesWaiting => 'Invitations waiting';

  @override
  String get inviteNote =>
      'Ask the person to sign in with this number within 7 days. No message is sent yet.';

  @override
  String removeMemberQuestion(String mobile) {
    return 'Remove $mobile from the company?';
  }

  @override
  String get you => 'you';

  @override
  String invitedAs(String company, String role) {
    return '$company invited you as $role';
  }

  @override
  String get joinCompany => 'Join this company';

  @override
  String get reasonForbidden => 'You do not have access to make this change.';

  @override
  String get roleOwner => 'Owner';

  @override
  String get roleManager => 'Manager';

  @override
  String get roleSupervisor => 'Supervisor';

  @override
  String get roleWorker => 'Pond worker';

  @override
  String get roleTechnician => 'Technician';

  @override
  String get roleStorekeeper => 'Storekeeper';

  @override
  String get roleAccountant => 'Accountant';

  @override
  String get myWorkToday => 'My work today';

  @override
  String get teamToday => 'Today’s work';

  @override
  String get tasksDone => 'Done';

  @override
  String get tasksDoneMeaning =>
      'Tasks with an entry saved today, out of all scheduled.';

  @override
  String get tasksLate => 'Late';

  @override
  String get tasksLateMeaning =>
      'Time has passed and no record is here. The work may still have been done.';

  @override
  String get noNextTask => 'Nothing more is due today.';

  @override
  String get toCheck => 'To check';

  @override
  String get toCheckMeaning =>
      'Entries by others waiting for you to accept or send back.';

  @override
  String get onTime => 'On time';

  @override
  String get onTimeMeaning =>
      'Recorded within the time allowed, out of tasks finished or past their time.';

  @override
  String get onTimeNothing => 'No task is finished or past its time yet.';

  @override
  String get noTasks =>
      'No tasks are scheduled for your ponds. Ask your supervisor, or enter from Ponds.';

  @override
  String get noTasksYet => 'No tasks scheduled yet.';

  @override
  String dueAt(String time) {
    return 'Due $time';
  }

  @override
  String lateSince(String time) {
    return 'Late · was due $time · no record received';
  }

  @override
  String doneAt(String time) {
    return 'Done $time';
  }

  @override
  String doneLateAt(String time) {
    return 'Done late, $time';
  }

  @override
  String get checked => 'Checked';

  @override
  String get waitingCheck => 'Waiting for check';

  @override
  String get saveEntry => 'Save entry';

  @override
  String get otherWork => 'Other work';

  @override
  String get enterFeed => 'Enter feed given';

  @override
  String get enterTray => 'Enter check tray';

  @override
  String get enterWater => 'Enter water reading';

  @override
  String get enterDeaths => 'Enter deaths';

  @override
  String get addSampling => 'Weigh a shrimp sample';

  @override
  String get addHarvest => 'Record a harvest';

  @override
  String get addMedicine => 'Record medicine given';

  @override
  String get addLab => 'Add a lab report';

  @override
  String get useStockHere => 'Use stock in this pond';

  @override
  String get setPrice => 'Set expected selling price';

  @override
  String get setSurvival => 'Set survival percentage';

  @override
  String get explainDelay => 'Say why it is late';

  @override
  String delayGiven(String reason) {
    return 'Reason given: $reason';
  }

  @override
  String rejectedBecause(String reason) {
    return 'Entry sent back: $reason';
  }

  @override
  String get doneToday => 'Done today';

  @override
  String get lateHeading => 'Late: no record received';

  @override
  String get allToday => 'All tasks today';

  @override
  String get verify => 'Correct, accept';

  @override
  String get reject => 'Wrong, send back';

  @override
  String get rejectWhy => 'What is wrong with this entry?';

  @override
  String get setSchedule => 'Daily schedule';

  @override
  String get scheduleNote =>
      'Set what is expected on each pond every day. The times are your own choice.';

  @override
  String get addTask => 'Add task';

  @override
  String get taskTime => 'Time (HH:MM)';

  @override
  String get minutesAllowed => 'Minutes allowed';

  @override
  String get minutesAllowedHint =>
      'After the time, how long before the task shows as late.';

  @override
  String allowedMinutes(String minutes) {
    return 'Late after $minutes minutes';
  }

  @override
  String get needsCheck => 'A supervisor must check it';

  @override
  String get taskExists => 'This task is already on the schedule';

  @override
  String taskFeed(String n) {
    return 'Feed, meal $n';
  }

  @override
  String taskTray(String n) {
    return 'Check tray, meal $n';
  }

  @override
  String get taskWaterAm => 'Morning water test';

  @override
  String get taskWaterPm => 'Evening water test';

  @override
  String get taskDeaths => 'Mortality check';

  @override
  String get signInHelp =>
      'Enter your mobile number. A 6-digit OTP is sent to it. There is no password.';

  @override
  String get enterCodeTitle => 'Enter the OTP';

  @override
  String get codeRules =>
      'The OTP works for 5 minutes. After 5 wrong tries, ask for a new one.';

  @override
  String get checkingCode => 'Checking the OTP…';

  @override
  String get newCodeSent =>
      'A new OTP was sent. The earlier one no longer works.';

  @override
  String get setUpCompany => 'Set up your company';

  @override
  String get createCompany => 'Create company';

  @override
  String get yourWork => 'What is your work?';

  @override
  String get chooseWork => 'Choose at least one kind of work';

  @override
  String get workSoon =>
      'Only the shrimp farm screens are ready today. The others are coming soon.';

  @override
  String get btShrimpFarm => 'Shrimp farm';

  @override
  String get btFishFarm => 'Fish farm';

  @override
  String get btHatchery => 'Hatchery';

  @override
  String get btNursery => 'Nursery';

  @override
  String get btFeedDealer => 'Feed dealer';

  @override
  String get btMedicineShop => 'Medicine / aqua shop';

  @override
  String get btDistributor => 'Feed company distributor';

  @override
  String get btTechnician => 'Technician / consultant';

  @override
  String get btLab => 'Aqua lab';

  @override
  String get btBuyer => 'Harvest buyer / trader';

  @override
  String get btHarvestServices => 'Netting, ice, vehicles';

  @override
  String get btProcessing => 'Processing plant / exporter';

  @override
  String get comingSoonTitle => 'Coming soon';

  @override
  String get comingSoonBody =>
      'The screens for your kind of work are not ready yet. If your company grows shrimp, the owner can switch the shrimp farm on from the website, under Company.';

  @override
  String get reasonPackOff =>
      'This part of AquaFlow is switched off for your company.';

  @override
  String get companyPaused =>
      'This company is paused. Contact AquaFlow support.';

  @override
  String get partiesTitle => 'Business contacts';

  @override
  String get addParty => 'Add a contact';

  @override
  String get partyKind => 'Kind';

  @override
  String get partyName => 'Name';

  @override
  String get kindFarmer => 'Farmer';

  @override
  String get kindDealer => 'Dealer';

  @override
  String get kindSupplier => 'Supplier';

  @override
  String get kindBuyer => 'Buyer';

  @override
  String get kindLab => 'Lab';

  @override
  String get kindTechnician => 'Technician';

  @override
  String get kindOther => 'Other';

  @override
  String get village => 'Village';

  @override
  String get gstin => 'GSTIN';

  @override
  String get invalidGstin => 'Enter the 15-character GSTIN';

  @override
  String get openingSide => 'Opening balance is';

  @override
  String get openNone => 'None';

  @override
  String get openWeOwe => 'We owe them';

  @override
  String get openTheyOwe => 'They owe us';

  @override
  String get openingAmount => 'Opening amount (₹)';

  @override
  String get creditLimit => 'Credit limit (₹)';

  @override
  String get editParty => 'Change details';

  @override
  String get hideParty => 'Hide from the list';

  @override
  String get showParty => 'Show in the list again';

  @override
  String get hiddenParty => 'Hidden';

  @override
  String get showHidden => 'Show hidden contacts';

  @override
  String get sharedMobile => 'Same number as another contact';

  @override
  String get noParties => 'No contacts yet';

  @override
  String get theyOweYou => 'They owe you';

  @override
  String get hidePartyQuestion =>
      'Hide this contact? The history stays, and no new purchases or payments can be added.';

  @override
  String get nothingChanged => 'Nothing was changed';

  @override
  String get allKinds => 'All kinds';

  @override
  String get searchParty => 'Search by name, mobile or village';

  @override
  String get alertAck => 'I have seen this';

  @override
  String get alertSeen => 'Seen';

  @override
  String get call => 'Call';

  @override
  String get whatsapp => 'WhatsApp';

  @override
  String get openFailed => 'Could not open it on this phone';

  @override
  String get reasonPriceNeeded =>
      'The earlier entry has a price. Remove it and enter it again with the price.';

  @override
  String get tabHome => 'Home';

  @override
  String get ponds => 'Ponds';

  @override
  String get tabTasks => 'Tasks';

  @override
  String get tabAlerts => 'Alerts';

  @override
  String get tabMore => 'More';

  @override
  String get choosePond => 'Choose a pond';

  @override
  String get summaryTab => 'Summary';

  @override
  String get entriesTab => 'Entries';

  @override
  String get noEntries => 'No entries yet';

  @override
  String get noPastCrops => 'No past crops yet';

  @override
  String get weightShort => 'Weight';

  @override
  String get oxygenShort => 'Oxygen';

  @override
  String get pondsWithCrop => 'Ponds with a crop';

  @override
  String outOfPonds(int count) {
    return 'Out of $count ponds';
  }

  @override
  String get fedTodayMeaning => 'In all ponds';

  @override
  String get youOweMeaning => 'To dealers and others';

  @override
  String get theyOweMeaning => 'From buyers and others';

  @override
  String get todayHeading => 'Today';

  @override
  String get moneyHeading => 'Money';

  @override
  String get shrimpHeading => 'Shrimp and feed';

  @override
  String get farmHeading => 'Farm';

  @override
  String get appHeading => 'App';

  @override
  String get language => 'Language';

  @override
  String get goodMorning => 'Good morning';

  @override
  String get goodAfternoon => 'Good afternoon';

  @override
  String get goodEvening => 'Good evening';

  @override
  String get addYourName => 'Add your name';

  @override
  String get noNameYet => 'No name yet';

  @override
  String get yourName => 'Your name';

  @override
  String get yourNameNote =>
      'People in your company see this name on your entries.';

  @override
  String get profile => 'Profile';

  @override
  String get myDetails => 'My details';

  @override
  String get companyLabel => 'Company';

  @override
  String get pondsYouSee => 'Ponds you can see';

  @override
  String get securityHeading => 'Security';

  @override
  String get signOutAll => 'Sign out everywhere';

  @override
  String get signOutAllNote => 'Use this if you lose a phone';

  @override
  String get signOutAllQuestion =>
      'Sign out of this phone and every other phone and computer?';

  @override
  String get notifications => 'Notifications';

  @override
  String get noNotifications => 'All good. Nothing needs a look now.';

  @override
  String lateTasks(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count tasks are late',
      one: '1 task is late',
    );
    return '$_temp0';
  }

  @override
  String get view => 'View';

  @override
  String get farmManagement => 'My ponds';

  @override
  String get farmManagementNote => 'See all ponds and crops';

  @override
  String get dailyEntryNote => 'Feed, water, deaths';

  @override
  String get planNote => 'Plan feed and water tests';

  @override
  String get dashboard => 'Dashboard';

  @override
  String get dashboardNote => 'The whole farm in one page';

  @override
  String get actionCenter => 'Action center';

  @override
  String get actionCenterNote => 'The things you use most';

  @override
  String get toDecide => 'Entries to decide';

  @override
  String get pondStatus => 'Pond status';

  @override
  String get pondsGood => 'Ponds good';

  @override
  String get pondsIssue => 'Ponds with a problem';

  @override
  String get waterQuality => 'Water quality';

  @override
  String get lastTwoDays => 'Today and yesterday';

  @override
  String get lowestOxygen => 'Lowest oxygen';

  @override
  String get waterTemperature => 'Water temperature';

  @override
  String get tasksDoneToday => 'Tasks done today';

  @override
  String get farmOverview => 'Farm overview';

  @override
  String get growthHeading => 'Growth and feed';

  @override
  String pondsNoReading(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count ponds have no recent reading',
      one: '1 pond has no recent reading',
    );
    return '$_temp0';
  }

  @override
  String biomassFrom(int n, int total) {
    return 'Biomass from $n of $total ponds; the others need a sampling';
  }

  @override
  String moneyNote(String owe, String due) {
    return 'You owe $owe. They owe you $due.';
  }

  @override
  String get registers => 'Registers';

  @override
  String get regWater => 'Water readings';

  @override
  String get regFeed => 'Feed register';

  @override
  String get regGrowth => 'Growth register';

  @override
  String get regDeaths => 'Deaths register';

  @override
  String get regMedicine => 'Medicine and stock used';

  @override
  String get regLab => 'Lab reports';

  @override
  String get regHarvest => 'Harvests';

  @override
  String get regCosts => 'Expenses';

  @override
  String lastEntry(String date) {
    return 'Last entry $date';
  }

  @override
  String get allReadings => 'All readings';

  @override
  String get allPonds => 'All ponds';

  @override
  String get pastReadings => 'Past water readings';

  @override
  String get noPondHere => 'No pond is in this list now.';

  @override
  String get pondsUnread => 'Ponds with no recent reading';

  @override
  String get noTaskHere => 'No task is in this list.';

  @override
  String get peopleHeading => 'People at work';

  @override
  String entriesToday(int n) {
    return 'Entries today: $n';
  }

  @override
  String get trackFarm => 'Track your farm performance';

  @override
  String get aquaReport => 'Aquaculture report';

  @override
  String get monthReport => 'Monthly report';

  @override
  String get monthBefore => 'Previous month';

  @override
  String get monthAfter => 'Next month';

  @override
  String get supportSettings => 'Support and settings';

  @override
  String get resources => 'Resources';

  @override
  String get raiseIssue => 'Raise an issue';

  @override
  String get raiseIssueNote =>
      'Write what is wrong. WhatsApp opens with your words, and you choose who gets them.';

  @override
  String get issueLabel => 'What is wrong?';

  @override
  String get issueEmpty => 'Write a few words first';

  @override
  String get sendWhatsapp => 'Send on WhatsApp';

  @override
  String get howTo => 'How to use the app';

  @override
  String get safeWater => 'Safe water';

  @override
  String atLeast(String n) {
    return '$n or more';
  }

  @override
  String atMost(String n) {
    return '$n or less';
  }

  @override
  String get helpEntry => 'How do I enter feed and water?';

  @override
  String get helpEntryAnswer =>
      'Open Ponds and tap your pond, then tap Add daily entry. Fill in what you know and save. Empty boxes are left out.';

  @override
  String get helpOffline => 'What if there is no network?';

  @override
  String get helpOfflineAnswer =>
      'Keep working. Entries are saved on the phone and sent when the network is back. The line at the bottom shows what is still waiting.';

  @override
  String get helpRed => 'What does red mean?';

  @override
  String get helpRedAnswer =>
      'A reading is outside the safe range of your farm, or something needs a decision. Tap it to see why.';

  @override
  String get helpMistake => 'I entered something wrong';

  @override
  String get helpMistakeAnswer =>
      'Open the pond, find the entry in its history and remove it, then enter it again. If you cannot remove it, ask your supervisor or manager.';

  @override
  String get noSample => 'No sample';

  @override
  String get pondVisits => 'Pond visits';

  @override
  String get planVisits => 'Plan visits';

  @override
  String get visitWhichPond => 'Which pond?';

  @override
  String get visitYou => 'You';

  @override
  String get visitReason => 'Why the pond needs visits';

  @override
  String get visitReasonHint =>
      'For example: low oxygen, possible disease, routine check';

  @override
  String get visitReasonNeeded => 'Write why the pond needs visits';

  @override
  String get visitPerson => 'Who will go';

  @override
  String get visitStart => 'First visit';

  @override
  String get visitStartPast => 'The first visit cannot be before today';

  @override
  String get visitLength => 'For how many days';

  @override
  String get visitLengthWrong => 'Enter 1 to 60 days';

  @override
  String get visitEvery => 'How often';

  @override
  String get visitDaily => 'Every day';

  @override
  String visitEveryDays(int n) {
    return 'Every $n days';
  }

  @override
  String get visitAlertNote =>
      'The alert stays open until a new reading is within the safe range.';

  @override
  String visitsPlanned(String who) {
    return 'Visits planned: $who';
  }

  @override
  String visitsForYou(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n pond visits for you today',
      one: '1 pond visit for you today',
    );
    return '$_temp0';
  }

  @override
  String visitsToDecide(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n visit plans to close or extend',
      one: '1 visit plan to close or extend',
    );
    return '$_temp0';
  }

  @override
  String visitBy(String who) {
    return 'Visitor: $who';
  }

  @override
  String get noVisits => 'No visits are planned.';

  @override
  String get visitsPast => 'Past visits';

  @override
  String get writeVisit => 'Write what I found';

  @override
  String get visitDay => 'Which day’s visit';

  @override
  String get visitFound => 'What I found';

  @override
  String get visitFoundHint =>
      'For example: two aerators were off, shrimp at the edge';

  @override
  String get visitFoundNeeded => 'Write what you found';

  @override
  String get visitAdvice => 'What to do next (optional)';

  @override
  String visitAdviceWas(String advice) {
    return 'To do: $advice';
  }

  @override
  String get visitChange => 'Change';

  @override
  String get extendVisits => 'Add more days';

  @override
  String extendNote(String date) {
    return 'The last visit is now on $date.';
  }

  @override
  String get moreDays => 'How many more days';

  @override
  String extendWrong(int n) {
    return 'Enter 1 to $n days';
  }

  @override
  String get extendTooShort =>
      'That adds no visit from today on. Enter more days.';

  @override
  String get visitsSolved => 'Problem solved';

  @override
  String get visitsSolvedNote =>
      'End the visits? The findings stay in the history.';

  @override
  String get stopVisits => 'Stop visits';

  @override
  String get stopVisitsNote =>
      'Stop these visits? What was already found stays.';

  @override
  String get visitsStopped => 'Stopped';

  @override
  String get visitsOver => 'All days are over: solved, or add more days?';

  @override
  String get visitDone => 'Done';

  @override
  String get visitToday => 'Today';

  @override
  String get visitMissed => 'Missed';

  @override
  String get visitPlanned => 'Planned';

  @override
  String get reasonPersonNoAccess =>
      'This person does not work at this pond any more.';

  @override
  String get reasonVisitExists => 'Visits were already planned for this alert.';

  @override
  String get reasonVisitDone => 'Someone else already wrote about this visit.';

  @override
  String get reasonVisitClosed => 'These visits were already ended.';
}
