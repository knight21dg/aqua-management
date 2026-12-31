// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Hindi (`hi`).
class AppLocalizationsHi extends AppLocalizations {
  AppLocalizationsHi([String locale = 'hi']) : super(locale);

  @override
  String get appTitle => 'AquaFlow';

  @override
  String get noPonds => 'अभी कोई तालाब नहीं जोड़ा गया';

  @override
  String get changeLanguage => 'भाषा बदलें';

  @override
  String get signIn => 'साइन इन करें';

  @override
  String get signOut => 'साइन आउट';

  @override
  String get mobileNumber => 'मोबाइल नंबर';

  @override
  String get sendCode => 'OTP पाएँ';

  @override
  String get invalidMobile => '10 अंकों का मोबाइल नंबर डालें';

  @override
  String codeSentTo(String mobile) {
    return '$mobile पर OTP भेजा गया';
  }

  @override
  String get enterCode => '6 अंकों का OTP';

  @override
  String get invalidCode => '6 अंकों का OTP डालें';

  @override
  String get resendCode => 'OTP फिर भेजें';

  @override
  String resendIn(int seconds) {
    return '$seconds सेकंड बाद फिर भेजें';
  }

  @override
  String get changeNumber => 'मोबाइल नंबर बदलें';

  @override
  String get noNetwork => 'नेटवर्क नहीं है। कनेक्शन जाँचें और फिर कोशिश करें।';

  @override
  String get somethingWrong => 'कुछ गड़बड़ हुई। फिर कोशिश करें।';

  @override
  String get chooseCompany => 'कंपनी चुनें';

  @override
  String get setUpFarm => 'अपना फार्म सेट करें';

  @override
  String get companyName => 'कंपनी या मालिक का नाम';

  @override
  String get farmName => 'फार्म का नाम';

  @override
  String get species => 'प्रजाति';

  @override
  String get vannamei => 'वनामी';

  @override
  String get blackTiger => 'ब्लैक टाइगर';

  @override
  String get pondCount => 'तालाबों की संख्या';

  @override
  String pondCountRange(int max) {
    return '1 से $max के बीच डालें';
  }

  @override
  String get sizeUnit => 'माप की इकाई';

  @override
  String get acres => 'एकड़';

  @override
  String get cents => 'सेंट';

  @override
  String get squareMetres => 'वर्ग मीटर';

  @override
  String get sizeOfEachPond => 'हर तालाब का क्षेत्रफल';

  @override
  String pondNumber(int number) {
    return 'तालाब $number';
  }

  @override
  String get invalidSize => 'सही क्षेत्रफल डालें';

  @override
  String get required => 'ज़रूरी';

  @override
  String get checkForm => 'चिह्नित जानकारी जाँचें';

  @override
  String get createFarm => 'फार्म बनाएँ';

  @override
  String areaInAcres(String acres) {
    return '$acres एकड़';
  }

  @override
  String get showingSaved => 'नेटवर्क नहीं है। सेव की गई जानकारी दिख रही है।';

  @override
  String get retry => 'फिर कोशिश करें';

  @override
  String get couldNotLoad => 'आपका फार्म नहीं खुल सका। नेटवर्क जाँचें।';

  @override
  String get noAccess => 'आपकी भूमिका को अभी फार्म देखने की अनुमति नहीं है।';

  @override
  String get save => 'सेव करें';

  @override
  String get cancel => 'रद्द करें';

  @override
  String get add => 'तालाब या फार्म जोड़ें';

  @override
  String get remove => 'हटाएँ';

  @override
  String get removeQuestion => 'यह प्रविष्टि हटाएँ?';

  @override
  String get date => 'तारीख';

  @override
  String get enterNumber => 'सही संख्या डालें';

  @override
  String get startCrop => 'नई फसल शुरू करें';

  @override
  String get recordStocking => 'बीज स्टॉकिंग दर्ज करें';

  @override
  String get alreadyStocked => 'बीज डाल दिया गया है';

  @override
  String get stockingDate => 'स्टॉकिंग की तारीख';

  @override
  String get seedCount => 'बीज संख्या (PL)';

  @override
  String get hatchery => 'हैचरी';

  @override
  String get inPreparation => 'तैयारी में';

  @override
  String get sampling => 'सैंपलिंग';

  @override
  String get samplingNote => 'जाल के झींगे गिनें और साथ तौलें।';

  @override
  String get sampleCount => 'झींगों की संख्या';

  @override
  String get sampleWeight => 'कुल वज़न (ग्राम)';

  @override
  String oddSample(int count, int weight, String average) {
    return '$count झींगे मिलाकर $weight g यानी हर एक $average g। इस फसल के लिए यह असामान्य है। दोनों संख्याएँ फिर जाँचें।';
  }

  @override
  String oddSampleAfter(int count, int weight, String average, String last) {
    return '$count झींगे मिलाकर $weight g यानी हर एक $average g। पिछले सैंपल में हर एक $last g था। दोनों संख्याएँ फिर जाँचें।';
  }

  @override
  String get harvest => 'हार्वेस्ट';

  @override
  String get finalHarvest => 'अंतिम हार्वेस्ट';

  @override
  String get finalHarvestNote => 'अंतिम हार्वेस्ट से फसल बंद हो जाती है।';

  @override
  String get weightKg => 'वज़न (किलो)';

  @override
  String get countPerKg => 'प्रति किलो काउंट';

  @override
  String get pricePerKg => 'प्रति किलो दाम (₹)';

  @override
  String get deductions => 'कटौती (₹)';

  @override
  String get buyer => 'खरीदार';

  @override
  String get addExpense => 'खर्च जोड़ें';

  @override
  String get category => 'श्रेणी';

  @override
  String get amountRupees => 'राशि (₹)';

  @override
  String get note => 'टिप्पणी';

  @override
  String get catSeed => 'बीज';

  @override
  String get catFeed => 'चारा';

  @override
  String get catMedicine => 'दवा';

  @override
  String get catPower => 'बिजली';

  @override
  String get catDiesel => 'डीज़ल';

  @override
  String get catLabour => 'मज़दूरी';

  @override
  String get catLease => 'पट्टा';

  @override
  String get catRepairs => 'मरम्मत';

  @override
  String get catOther => 'अन्य';

  @override
  String get expectedPrice => 'अनुमानित दाम';

  @override
  String get expectedPriceNote =>
      'मुनाफ़े के अनुमान के लिए। मौजूदा काउंट का दाम डालें।';

  @override
  String get deductionPercent => 'कटौती (%)';

  @override
  String get survival => 'जीवित दर';

  @override
  String get survivalNote =>
      'दर्ज मौतों के हिसाब की जगह आपका अनुमान लिया जाएगा।';

  @override
  String get survivalPercentLabel => 'जीवित दर (%)';

  @override
  String get byOwner => 'आपका अनुमान';

  @override
  String get fromDeaths => 'दर्ज मौतों से';

  @override
  String get addPond => 'तालाब जोड़ें';

  @override
  String get addFarm => 'फार्म जोड़ें';

  @override
  String get place => 'स्थान';

  @override
  String get pondName => 'तालाब का नाम';

  @override
  String get pondSize => 'तालाब का क्षेत्रफल';

  @override
  String get depthM => 'गहराई (मीटर)';

  @override
  String get pondType => 'तालाब का प्रकार';

  @override
  String get earthen => 'कच्चा';

  @override
  String get lined => 'लाइनिंग वाला';

  @override
  String get aerators => 'एरेटर की संख्या';

  @override
  String get dailyEntry => 'रोज़ की प्रविष्टि भरें';

  @override
  String get meal => 'खुराक';

  @override
  String get feed => 'चारा';

  @override
  String get feedKg => 'चारा (किलो)';

  @override
  String get recordThisFeed => 'यह चारा दर्ज करें';

  @override
  String get lastValueCheck => 'पिछली मात्रा। सेव से पहले जाँचें।';

  @override
  String alreadyRecorded(String amount) {
    return 'पहले से दर्ज: $amount किलो। सेव करने पर सुधरेगा।';
  }

  @override
  String suggestedFeed(String amount) {
    return 'चेक ट्रे से सुझाव: $amount किलो';
  }

  @override
  String get checkTray => 'चेक ट्रे';

  @override
  String get trayEmpty => 'खाली';

  @override
  String get traySome => 'थोड़ा बचा';

  @override
  String get trayMuch => 'ज़्यादा बचा';

  @override
  String get water => 'पानी';

  @override
  String get morning => 'सुबह';

  @override
  String get evening => 'शाम';

  @override
  String get otherTime => 'अन्य समय';

  @override
  String get oxygen => 'घुली ऑक्सीजन (mg/L)';

  @override
  String get temperature => 'तापमान (°C)';

  @override
  String get salinity => 'लवणता (ppt)';

  @override
  String get mortality => 'मृत्यु';

  @override
  String get deadCount => 'मृत संख्या';

  @override
  String get symptoms => 'लक्षण';

  @override
  String get nothingToSave => 'सेव करने को कुछ नहीं';

  @override
  String savedOnPhoneCount(int count) {
    return 'फ़ोन में, भेजे नहीं: $count';
  }

  @override
  String get sending => 'भेज रहे हैं…';

  @override
  String get synced => 'सब भेज दिया';

  @override
  String get noNetworkShort => 'नेटवर्क नहीं';

  @override
  String get syncFailed => 'भेज नहीं सके। फिर दबाएँ।';

  @override
  String get demoMode => 'डेमो फार्म';

  @override
  String get tryDemo => 'डेमो फार्म देखें';

  @override
  String get leaveDemo => 'डेमो से बाहर';

  @override
  String get noReading => 'रीडिंग नहीं';

  @override
  String get good => 'ठीक';

  @override
  String get watch => 'ध्यान दें';

  @override
  String get danger => 'खतरा';

  @override
  String get noCrop => 'कोई फसल नहीं';

  @override
  String get fedToday => 'आज का चारा';

  @override
  String get cultureDay => 'DOC';

  @override
  String get averageWeight => 'औसत वज़न';

  @override
  String get dailyGrowth => 'रोज़ की बढ़त';

  @override
  String get biomass => 'बायोमास';

  @override
  String get feedUsed => 'इस्तेमाल चारा';

  @override
  String get costSoFar => 'अब तक की लागत';

  @override
  String get costPerKg => 'प्रति किलो लागत';

  @override
  String get harvested => 'निकाली गई फसल';

  @override
  String get revenue => 'आमदनी';

  @override
  String get expectedProfit => 'अनुमानित मुनाफ़ा';

  @override
  String get expectedProfitNote => 'आज निकालें तो। आगे की लागत शामिल नहीं।';

  @override
  String get profit => 'मुनाफ़ा';

  @override
  String get totalCost => 'कुल लागत';

  @override
  String get profitPerAcre => 'प्रति एकड़ मुनाफ़ा';

  @override
  String get needsSampling => 'सैंपलिंग चाहिए';

  @override
  String get needsTwoSamplings => 'दो सैंपलिंग चाहिए';

  @override
  String get needsPrice => 'अनुमानित दाम डालें';

  @override
  String get closeCrop => 'यह फसल समाप्त करें';

  @override
  String get closeCropQuestion =>
      'अंतिम हार्वेस्ट के बिना फसल बंद करें? इसे केवल मालिक दोबारा खोल सकते हैं।';

  @override
  String get reopenCrop => 'यह फसल फिर खोलें';

  @override
  String get reopenCropQuestion =>
      'गलती सुधारने के लिए बंद फसल दोबारा खोलें? प्रविष्टियाँ बनी रहेंगी।';

  @override
  String get pastCrops => 'पिछली फसलें';

  @override
  String get needsAttention => 'ध्यान दें';

  @override
  String attentionCount(int count) {
    return '$count प्रविष्टियों पर आपका निर्णय चाहिए';
  }

  @override
  String get nothingWaiting => 'कुछ बाकी नहीं';

  @override
  String get reasonDuplicate => 'यह पहले से दर्ज है।';

  @override
  String get reasonClosed => 'फसल पहले ही बंद है।';

  @override
  String get reasonCorrected => 'किसी और ने पहले सुधार दिया।';

  @override
  String get reasonActiveCrop => 'इस तालाब में पहले से फसल है।';

  @override
  String get reasonServerError =>
      'सर्वर इसे सहेज नहीं सका। इसे फिर से दर्ज करें; दोबारा ऐसा हो तो सहायता से संपर्क करें।';

  @override
  String get reasonOther => 'सर्वर ने स्वीकार नहीं किया';

  @override
  String get useThis => 'यह प्रविष्टि रखें';

  @override
  String get discard => 'यह प्रविष्टि हटाएँ';

  @override
  String get notAccepted => 'अस्वीकृत';

  @override
  String get dismissQuestion => 'हटाएँ? यह सर्वर पर सेव नहीं हुआ।';

  @override
  String unsentWarning(int count) {
    return '$count प्रविष्टियाँ भेजी नहीं गईं। वे इसी फ़ोन में रहेंगी और दोबारा साइन इन पर भेजी जाएँगी।';
  }

  @override
  String get couldNotOpen => 'इस फ़ोन का फार्म डेटा नहीं खुल सका।';

  @override
  String get stock => 'स्टॉक';

  @override
  String get dealers => 'डीलर खाते';

  @override
  String get addProduct => 'सामान जोड़ें';

  @override
  String get productName => 'सामान का नाम';

  @override
  String get productType => 'प्रकार';

  @override
  String get unit => 'इकाई';

  @override
  String get litres => 'लीटर';

  @override
  String get pieces => 'नग';

  @override
  String get typeMineral => 'मिनरल';

  @override
  String get typeProbiotic => 'प्रोबायोटिक';

  @override
  String get typeChemical => 'रसायन';

  @override
  String get product => 'सामान';

  @override
  String get quantity => 'मात्रा';

  @override
  String quantityIn(String unit) {
    return 'मात्रा ($unit)';
  }

  @override
  String get purchase => 'खरीद';

  @override
  String get delivery => 'डिलीवरी';

  @override
  String get deliveries => 'डिलीवरी सूची';

  @override
  String get addDelivery => 'डिलीवरी दर्ज करें';

  @override
  String get deliveryNote => 'बिल देखकर मालिक या अकाउंटेंट कीमत जोड़ेंगे।';

  @override
  String get addPrice => 'बिल की कीमत जोड़ें';

  @override
  String get waitingPrice => 'कीमत बाकी है';

  @override
  String get waitingPriceNote =>
      'स्टॉक में गिना जा चुका है। कीमत जोड़ने तक स्टॉक मूल्य और फसल लागत कम दिखेगी।';

  @override
  String get reasonAlreadyPriced => 'इस डिलीवरी की कीमत पहले से दर्ज है।';

  @override
  String get addPurchase => 'खरीद दर्ज करें';

  @override
  String get totalPrice => 'कुल दाम (₹)';

  @override
  String get payment => 'भुगतान';

  @override
  String get onCredit => 'उधार';

  @override
  String get cashPaid => 'नकद';

  @override
  String get dealer => 'डीलर';

  @override
  String get noDealer => 'कोई डीलर नहीं';

  @override
  String get chooseDealer => 'उधार खरीद के लिए डीलर चुनें';

  @override
  String get batchNumber => 'बैच नंबर';

  @override
  String get expiryDate => 'समाप्ति तारीख (YYYY-MM-DD)';

  @override
  String get invalidDate => 'तारीख YYYY-MM-DD में डालें';

  @override
  String get addDealer => 'डीलर जोड़ें';

  @override
  String get dealerName => 'डीलर का नाम';

  @override
  String get youOwe => 'आप पर बकाया';

  @override
  String get paidAhead => 'अग्रिम भुगतान';

  @override
  String get payDealer => 'डीलर को भुगतान दर्ज करें';

  @override
  String get noDealers => 'अभी कोई डीलर नहीं';

  @override
  String get noProducts => 'स्टॉक से पहले सामान जोड़ें';

  @override
  String get nothingInStock => 'अभी स्टॉक नहीं';

  @override
  String usedWithoutBill(String amount) {
    return 'बिना खरीद के इस्तेमाल: $amount';
  }

  @override
  String get stockValue => 'कीमत';

  @override
  String get medicineDose => 'दवा की खुराक';

  @override
  String get issueStock => 'इस्तेमाल किया स्टॉक';

  @override
  String get withdrawalDays => 'विड्रॉल दिन';

  @override
  String get reason => 'कारण';

  @override
  String withdrawalWarning(String date) {
    return 'दवा का विड्रॉल समय $date तक है';
  }

  @override
  String get harvestAnyway => 'फिर भी हार्वेस्ट करें';

  @override
  String get useStock =>
      'यह स्टॉक में खरीदा जाता है। स्टॉक से इस्तेमाल दर्ज करें।';

  @override
  String get feedFromStock => 'स्टॉक का चारा';

  @override
  String get fromStock => 'इसमें स्टॉक से';

  @override
  String get costIncomplete =>
      'कुछ इस्तेमाल स्टॉक की खरीद कीमत अभी दर्ज नहीं है, इसलिए लागत कम दिख रही है।';

  @override
  String get farmLimits => 'पानी की सीमा और रिमाइंडर';

  @override
  String get limitsNote =>
      'शुरुआती मान तकनीशियन से पक्के कराने हैं। चेतावनी नहीं चाहिए तो खाली छोड़ें।';

  @override
  String get reminderTime => 'रिमाइंडर समय (HH:MM), नहीं चाहिए तो खाली';

  @override
  String get invalidTime => 'समय HH:MM में डालें';

  @override
  String get minimum => 'न्यूनतम';

  @override
  String get maximum => 'अधिकतम';

  @override
  String get criticalBelow => 'इससे कम खतरा';

  @override
  String get phSwing => 'एक दिन में pH बदलाव, अधिकतम';

  @override
  String get lowAboveHigh => 'ऊपरी सीमा से ज़्यादा नहीं';

  @override
  String get ammonia => 'अमोनिया (mg/L)';

  @override
  String get nitrite => 'नाइट्राइट (mg/L)';

  @override
  String get alkalinity => 'क्षारीयता (mg/L)';

  @override
  String get transparency => 'पारदर्शिता (से.मी)';

  @override
  String get waterColour => 'पानी का रंग';

  @override
  String get moreReadings => 'और पानी रीडिंग जोड़ें';

  @override
  String belowRange(String limit) {
    return 'सुरक्षित सीमा $limit से कम';
  }

  @override
  String aboveRange(String limit) {
    return 'सुरक्षित सीमा $limit से ज़्यादा';
  }

  @override
  String get waterAlerts => 'पानी की चेतावनी';

  @override
  String get noAlerts => 'हाल की सभी रीडिंग सीमा में हैं';

  @override
  String alertCount(int count) {
    return '$count पानी चेतावनी';
  }

  @override
  String alertLow(String name, String value, String limit) {
    return '$name $value, $limit से कम';
  }

  @override
  String alertHigh(String name, String value, String limit) {
    return '$name $value, $limit से ज़्यादा';
  }

  @override
  String alertSwing(String value, String limit) {
    return 'एक दिन में pH $value बदला, सीमा $limit';
  }

  @override
  String notRecordedToday(String ponds) {
    return 'आज दर्ज नहीं: $ponds';
  }

  @override
  String get reminderTitle => 'आज की तालाब प्रविष्टि बाकी है';

  @override
  String get undoHarvest => 'आखिरी हार्वेस्ट रद्द करें';

  @override
  String get undoHarvestQuestion => 'आखिरी हार्वेस्ट हटाकर यह फसल फिर खोलें?';

  @override
  String stockCostNow(String amount) {
    return 'फसल बंद होने के बाद बिल बदले हैं। अब स्टॉक का खर्च $amount होगा।';
  }

  @override
  String get updateStockCost => 'स्टॉक खर्च अपडेट करें';

  @override
  String get reasonDuplicatePurchase =>
      'ऐसी खरीद पहले से दर्ज है। दूसरी डिलीवरी हो तभी इसे लें।';

  @override
  String get reasonDuplicateMoney =>
      'इस दिन के लिए यही रकम पहले से दर्ज है। दो बार दी हो तभी इसे लें।';

  @override
  String get reasonBoughtIntoStock =>
      'यह अब स्टॉक में खरीदा जाता है, इसलिए दो बार गिना जा सकता है। अलग से खरीदा हो तभी इसे लें।';

  @override
  String get reasonNewerCrop => 'इस तालाब में पहले से नई फसल है।';

  @override
  String get sharedCost => 'फार्म के बिल का हिस्सा';

  @override
  String get reasonSharedCost =>
      'यह पूरे फार्म के बिल का एक हिस्सा है। बिल को वेबसाइट पर हटाएँ।';

  @override
  String get bannedWord => 'प्रतिबंधित';

  @override
  String bannedWarning(String name) {
    return 'इसमें $name है, जो भारत में झींगा और मछली पालन में प्रतिबंधित है। खरीदार पूरी फसल लौटा सकता है। आगे बढ़ने से पहले अपने टेक्नीशियन से पूछें।';
  }

  @override
  String get bannedReason => 'यह दवा प्रतिबंधित है। लिखें कि क्यों दी गई।';

  @override
  String get contents => 'अंदर क्या है (लेबल से)';

  @override
  String get contentsHint =>
      'दवाओं के नाम अंग्रेज़ी अक्षरों में लिखें। इन्हें सरकार की प्रतिबंधित सूची से मिलाया जाता है।';

  @override
  String get contentsMissing => 'अंदर क्या है, नहीं लिखा';

  @override
  String get saveAnyway => 'फिर भी सेव करें';

  @override
  String residueBanned(String names) {
    return 'इस तालाब में प्रतिबंधित दवा दी गई: $names।';
  }

  @override
  String residueFound(String found) {
    return 'लैब को अवशेष मिला: $found।';
  }

  @override
  String get residueDo =>
      'फसल लौटाई जा सकती है। बाद की एंटीबायोटिक जाँच साफ़ आने तक यह रहेगा।';

  @override
  String get residueShort => 'फसल लौटाई जा सकती है';

  @override
  String get labReport => 'लैब रिपोर्ट';

  @override
  String get labTest => 'जाँच';

  @override
  String get labAntibiotic => 'एंटीबायोटिक अवशेष';

  @override
  String get labDisease => 'बीमारी';

  @override
  String get labOther => 'दूसरी जाँच';

  @override
  String get labResult => 'नतीजा';

  @override
  String get labClear => 'साफ़';

  @override
  String get labFound => 'मिला';

  @override
  String get labWhat => 'क्या मिला';

  @override
  String get sampleDate => 'नमूना लेने की तारीख';

  @override
  String get labName => 'लैब का नाम';

  @override
  String get reportNumber => 'रिपोर्ट नंबर';

  @override
  String get countStock => 'स्टोर का स्टॉक गिनें';

  @override
  String get countNote => 'पहले आज का चारा और डिलीवरी दर्ज करें';

  @override
  String get countedNow => 'गिनी गई मात्रा';

  @override
  String get countWhy => 'एंट्री से फर्क क्यों है';

  @override
  String get countSame => 'कोई फर्क नहीं';

  @override
  String countDiffers(String amount) {
    return 'एंट्री के अनुसार $amount है। फर्क का कारण चुनें।';
  }

  @override
  String countResult(String amount) {
    return 'फर्क $amount';
  }

  @override
  String get countMissedEntry => 'एंट्री छूटी या गलत थी';

  @override
  String get countSpoiled => 'खराब हो गया';

  @override
  String get countLost => 'खो गया या चोरी';

  @override
  String get countOther => 'दूसरा कारण';

  @override
  String get stockCount => 'गिना गया';

  @override
  String get stockCounts => 'स्टॉक की गिनती';

  @override
  String get lowStock => 'कम स्टॉक';

  @override
  String enoughDays(int days) {
    return 'लगभग $days दिन के लिए काफी';
  }

  @override
  String get members => 'कर्मचारी और भूमिकाएँ';

  @override
  String get inviteMember => 'व्यक्ति को बुलाएँ';

  @override
  String get wholeCompany => 'पूरी कंपनी';

  @override
  String get choosePlace => 'कम से कम एक फार्म या तालाब चुनें';

  @override
  String get invitesWaiting => 'लंबित निमंत्रण';

  @override
  String get inviteNote =>
      '7 दिनों में इसी नंबर से साइन इन करने को कहें। अभी कोई संदेश नहीं भेजा जाता।';

  @override
  String removeMemberQuestion(String mobile) {
    return '$mobile को कंपनी से हटाएँ?';
  }

  @override
  String get you => 'आप';

  @override
  String invitedAs(String company, String role) {
    return '$company ने आपको $role के रूप में बुलाया है';
  }

  @override
  String get joinCompany => 'इस कंपनी से जुड़ें';

  @override
  String get reasonForbidden => 'यह बदलाव करने की आपको अनुमति नहीं है।';

  @override
  String get roleOwner => 'मालिक';

  @override
  String get roleManager => 'मैनेजर';

  @override
  String get roleSupervisor => 'सुपरवाइज़र';

  @override
  String get roleWorker => 'तालाब कर्मी';

  @override
  String get roleTechnician => 'तकनीशियन';

  @override
  String get roleStorekeeper => 'स्टोरकीपर';

  @override
  String get roleAccountant => 'लेखाकार';

  @override
  String get myWorkToday => 'आज का मेरा काम';

  @override
  String get teamToday => 'आज का काम';

  @override
  String get tasksDone => 'पूरे';

  @override
  String get tasksDoneMeaning =>
      'आज जिन कामों की प्रविष्टि सेव हुई, कुल कामों में से।';

  @override
  String get tasksLate => 'देर';

  @override
  String get tasksLateMeaning =>
      'समय निकल गया और रिकॉर्ड नहीं आया। काम हुआ भी हो सकता है।';

  @override
  String get noNextTask => 'आज और कोई काम बाकी नहीं।';

  @override
  String get toCheck => 'जाँचने हैं';

  @override
  String get toCheckMeaning =>
      'दूसरों की प्रविष्टियाँ जिन्हें आपको मानना या लौटाना है।';

  @override
  String get onTime => 'समय पर';

  @override
  String get onTimeMeaning =>
      'पूरे या समय पार कर चुके कामों में से समय के भीतर दर्ज।';

  @override
  String get onTimeNothing => 'अभी कोई काम पूरा या समय पार नहीं हुआ।';

  @override
  String get noTasks =>
      'आपके तालाबों के लिए काम तय नहीं हैं। सुपरवाइज़र से पूछें या तालाब से दर्ज करें।';

  @override
  String get noTasksYet => 'अभी कोई काम तय नहीं।';

  @override
  String dueAt(String time) {
    return '$time बजे करना है';
  }

  @override
  String lateSince(String time) {
    return 'देर · $time बजे था · रिकॉर्ड नहीं आया';
  }

  @override
  String doneAt(String time) {
    return '$time बजे पूरा';
  }

  @override
  String doneLateAt(String time) {
    return 'देर से $time बजे पूरा';
  }

  @override
  String get checked => 'जाँचा गया';

  @override
  String get waitingCheck => 'जाँच बाकी';

  @override
  String get saveEntry => 'प्रविष्टि सेव करें';

  @override
  String get otherWork => 'दूसरे काम';

  @override
  String get enterFeed => 'दिया चारा भरें';

  @override
  String get enterTray => 'चेक ट्रे भरें';

  @override
  String get enterWater => 'पानी रीडिंग भरें';

  @override
  String get enterDeaths => 'मृत्यु भरें';

  @override
  String get addSampling => 'झींगा सैंपल का वज़न भरें';

  @override
  String get addHarvest => 'हार्वेस्ट दर्ज करें';

  @override
  String get addMedicine => 'दी गई दवा दर्ज करें';

  @override
  String get addLab => 'लैब रिपोर्ट जोड़ें';

  @override
  String get useStockHere => 'इस तालाब में स्टॉक लगाएँ';

  @override
  String get setPrice => 'अनुमानित बिक्री दाम भरें';

  @override
  String get setSurvival => 'जीवित दर (%) भरें';

  @override
  String get explainDelay => 'बताएँ देरी क्यों हुई';

  @override
  String delayGiven(String reason) {
    return 'बताया गया कारण: $reason';
  }

  @override
  String rejectedBecause(String reason) {
    return 'प्रविष्टि लौटाई गई: $reason';
  }

  @override
  String get doneToday => 'आज पूरे हुए';

  @override
  String get lateHeading => 'देर: रिकॉर्ड नहीं आया';

  @override
  String get allToday => 'आज के सभी काम';

  @override
  String get verify => 'सही है, मानें';

  @override
  String get reject => 'ग़लत है, लौटाएँ';

  @override
  String get rejectWhy => 'इस प्रविष्टि में क्या ग़लत है?';

  @override
  String get setSchedule => 'रोज़ की समय-सारणी';

  @override
  String get scheduleNote => 'हर तालाब पर रोज़ के काम तय करें। समय आप चुनें।';

  @override
  String get addTask => 'काम जोड़ें';

  @override
  String get taskTime => 'समय (HH:MM)';

  @override
  String get minutesAllowed => 'मिनट की छूट';

  @override
  String get minutesAllowedHint => 'समय के कितने मिनट बाद काम देर दिखे।';

  @override
  String allowedMinutes(String minutes) {
    return '$minutes मिनट बाद देर';
  }

  @override
  String get needsCheck => 'सुपरवाइज़र की जाँच ज़रूरी';

  @override
  String get taskExists => 'यह काम पहले से सारणी में है';

  @override
  String taskFeed(String n) {
    return 'चारा, खुराक $n';
  }

  @override
  String taskTray(String n) {
    return 'चेक ट्रे, खुराक $n';
  }

  @override
  String get taskWaterAm => 'सुबह पानी की जाँच';

  @override
  String get taskWaterPm => 'शाम पानी की जाँच';

  @override
  String get taskDeaths => 'मृत्यु जाँच';

  @override
  String get signInHelp =>
      'अपना मोबाइल नंबर डालें। उस पर 6 अंकों का OTP भेजा जाएगा। पासवर्ड की ज़रूरत नहीं।';

  @override
  String get enterCodeTitle => 'OTP डालें';

  @override
  String get codeRules =>
      'OTP 5 मिनट तक चलता है। 5 बार गलत होने पर नया OTP मँगाएँ।';

  @override
  String get checkingCode => 'OTP जाँचा जा रहा है…';

  @override
  String get newCodeSent => 'नया OTP भेजा गया। पुराना OTP अब नहीं चलेगा।';

  @override
  String get setUpCompany => 'अपनी कंपनी सेट करें';

  @override
  String get createCompany => 'कंपनी बनाएँ';

  @override
  String get yourWork => 'आपका काम क्या है?';

  @override
  String get chooseWork => 'कम से कम एक तरह का काम चुनें';

  @override
  String get workSoon =>
      'अभी केवल झींगा फार्म की स्क्रीन तैयार हैं। बाकी जल्द आएँगी।';

  @override
  String get btShrimpFarm => 'झींगा फार्म';

  @override
  String get btFishFarm => 'मछली फार्म';

  @override
  String get btHatchery => 'हैचरी';

  @override
  String get btNursery => 'नर्सरी';

  @override
  String get btFeedDealer => 'फ़ीड डीलर';

  @override
  String get btMedicineShop => 'दवा / एक्वा दुकान';

  @override
  String get btDistributor => 'फ़ीड कंपनी डिस्ट्रीब्यूटर';

  @override
  String get btTechnician => 'तकनीशियन / सलाहकार';

  @override
  String get btLab => 'एक्वा लैब';

  @override
  String get btBuyer => 'फसल खरीदार / व्यापारी';

  @override
  String get btHarvestServices => 'जाल, बर्फ़, गाड़ियाँ';

  @override
  String get btProcessing => 'प्रोसेसिंग प्लांट / निर्यातक';

  @override
  String get comingSoonTitle => 'जल्द आ रहा है';

  @override
  String get comingSoonBody =>
      'आपके तरह के काम की स्क्रीन अभी तैयार नहीं हैं। अगर आपकी कंपनी झींगा पालती है, तो मालिक वेबसाइट पर कंपनी पेज से झींगा फार्म चालू कर सकते हैं।';

  @override
  String get reasonPackOff => 'AquaFlow का यह हिस्सा आपकी कंपनी के लिए बंद है।';

  @override
  String get companyPaused =>
      'यह कंपनी रोकी गई है। AquaFlow सहायता से संपर्क करें।';

  @override
  String get partiesTitle => 'व्यापार संपर्क';

  @override
  String get addParty => 'संपर्क जोड़ें';

  @override
  String get partyKind => 'प्रकार';

  @override
  String get partyName => 'नाम';

  @override
  String get kindFarmer => 'किसान';

  @override
  String get kindDealer => 'डीलर';

  @override
  String get kindSupplier => 'सप्लायर';

  @override
  String get kindBuyer => 'खरीदार';

  @override
  String get kindLab => 'लैब';

  @override
  String get kindTechnician => 'टेक्नीशियन';

  @override
  String get kindOther => 'अन्य';

  @override
  String get village => 'गांव';

  @override
  String get gstin => 'GSTIN';

  @override
  String get invalidGstin => '15 अक्षर का GSTIN डालें';

  @override
  String get openingSide => 'शुरुआती बकाया';

  @override
  String get openNone => 'कोई नहीं';

  @override
  String get openWeOwe => 'हम पर उनका बकाया';

  @override
  String get openTheyOwe => 'उन पर हमारा बकाया';

  @override
  String get openingAmount => 'शुरुआती रकम (₹)';

  @override
  String get creditLimit => 'उधार सीमा (₹)';

  @override
  String get editParty => 'विवरण बदलें';

  @override
  String get hideParty => 'सूची से छिपाएँ';

  @override
  String get showParty => 'सूची में फिर दिखाएँ';

  @override
  String get hiddenParty => 'छिपी हुई';

  @override
  String get showHidden => 'छिपे संपर्क दिखाएँ';

  @override
  String get sharedMobile => 'किसी दूसरे संपर्क का यही नंबर है';

  @override
  String get noParties => 'अभी कोई संपर्क नहीं';

  @override
  String get theyOweYou => 'उन पर आपका बकाया';

  @override
  String get hidePartyQuestion =>
      'इस संपर्क को छिपाएँ? इतिहास रहेगा, पर नई खरीद या भुगतान नहीं जुड़ सकेंगे।';

  @override
  String get nothingChanged => 'कुछ नहीं बदला';

  @override
  String get allKinds => 'सभी प्रकार';

  @override
  String get searchParty => 'नाम, मोबाइल या गांव से खोजें';

  @override
  String get alertAck => 'मैंने देख लिया';

  @override
  String get alertSeen => 'देख लिया गया';

  @override
  String get call => 'कॉल';

  @override
  String get whatsapp => 'व्हाट्सऐप';

  @override
  String get openFailed => 'इस फ़ोन पर नहीं खुल सका';

  @override
  String get reasonPriceNeeded =>
      'पहले वाली एंट्री पर कीमत है। उसे हटाकर कीमत के साथ फिर से दर्ज करें।';

  @override
  String get tabHome => 'होम';

  @override
  String get ponds => 'तालाब';

  @override
  String get tabTasks => 'काम';

  @override
  String get tabAlerts => 'चेतावनी';

  @override
  String get tabMore => 'और';

  @override
  String get choosePond => 'तालाब चुनें';

  @override
  String get summaryTab => 'सारांश';

  @override
  String get entriesTab => 'प्रविष्टियाँ';

  @override
  String get noEntries => 'अभी कोई प्रविष्टि नहीं';

  @override
  String get noPastCrops => 'अभी कोई पिछली फसल नहीं';

  @override
  String get weightShort => 'वज़न';

  @override
  String get oxygenShort => 'ऑक्सीजन';

  @override
  String get pondsWithCrop => 'फसल वाले तालाब';

  @override
  String outOfPonds(int count) {
    return 'कुल $count तालाबों में से';
  }

  @override
  String get fedTodayMeaning => 'सभी तालाबों में';

  @override
  String get youOweMeaning => 'डीलर और दूसरों को';

  @override
  String get theyOweMeaning => 'खरीदार और दूसरों से';

  @override
  String get todayHeading => 'आज';

  @override
  String get moneyHeading => 'पैसा';

  @override
  String get shrimpHeading => 'झींगा और चारा';

  @override
  String get farmHeading => 'फार्म';

  @override
  String get appHeading => 'ऐप';

  @override
  String get language => 'भाषा';

  @override
  String get goodMorning => 'सुप्रभात';

  @override
  String get goodAfternoon => 'शुभ दोपहर';

  @override
  String get goodEvening => 'शुभ संध्या';

  @override
  String get addYourName => 'अपना नाम जोड़ें';

  @override
  String get noNameYet => 'अभी नाम नहीं है';

  @override
  String get yourName => 'आपका नाम';

  @override
  String get yourNameNote =>
      'आपकी कंपनी के लोग आपकी प्रविष्टियों पर यह नाम देखेंगे।';

  @override
  String get profile => 'प्रोफ़ाइल';

  @override
  String get myDetails => 'मेरा विवरण';

  @override
  String get companyLabel => 'कंपनी';

  @override
  String get pondsYouSee => 'आप जो तालाब देख सकते हैं';

  @override
  String get securityHeading => 'सुरक्षा';

  @override
  String get signOutAll => 'हर जगह से साइन आउट';

  @override
  String get signOutAllNote => 'फ़ोन खो जाए तो इसका उपयोग करें';

  @override
  String get signOutAllQuestion =>
      'इस फ़ोन और बाकी सभी फ़ोन व कंप्यूटर से साइन आउट करें?';

  @override
  String get notifications => 'सूचनाएँ';

  @override
  String get noNotifications => 'सब ठीक है। अभी देखने लायक कुछ नहीं।';

  @override
  String lateTasks(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count काम देर से हैं',
      one: '1 काम देर से है',
    );
    return '$_temp0';
  }

  @override
  String get view => 'देखें';

  @override
  String get farmManagement => 'मेरे तालाब';

  @override
  String get farmManagementNote => 'सभी तालाब और फसलें';

  @override
  String get dailyEntryNote => 'चारा, पानी, मृत्यु';

  @override
  String get planNote => 'चारा और पानी जाँच का समय';

  @override
  String get dashboard => 'डैशबोर्ड';

  @override
  String get dashboardNote => 'पूरा फार्म एक पेज पर';

  @override
  String get actionCenter => 'कार्य केंद्र';

  @override
  String get actionCenterNote => 'जो आप सबसे ज़्यादा इस्तेमाल करते हैं';

  @override
  String get toDecide => 'निर्णय बाकी';

  @override
  String get pondStatus => 'तालाब की स्थिति';

  @override
  String get pondsGood => 'अच्छे तालाब';

  @override
  String get pondsIssue => 'समस्या वाले तालाब';

  @override
  String get waterQuality => 'पानी की गुणवत्ता';

  @override
  String get lastTwoDays => 'आज और कल';

  @override
  String get lowestOxygen => 'सबसे कम ऑक्सीजन';

  @override
  String get waterTemperature => 'पानी का तापमान';

  @override
  String get tasksDoneToday => 'आज पूरे हुए काम';

  @override
  String get farmOverview => 'फार्म का हाल';

  @override
  String get growthHeading => 'वृद्धि और चारा';

  @override
  String pondsNoReading(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count तालाबों की हाल की रीडिंग नहीं',
      one: '1 तालाब की हाल की रीडिंग नहीं',
    );
    return '$_temp0';
  }

  @override
  String biomassFrom(int n, int total) {
    return '$total में से $n तालाबों का बायोमास; बाकी में सैंपलिंग चाहिए';
  }

  @override
  String moneyNote(String owe, String due) {
    return 'आपको देना है $owe। आपको मिलना है $due।';
  }

  @override
  String get registers => 'रजिस्टर';

  @override
  String get regWater => 'पानी की रीडिंग';

  @override
  String get regFeed => 'चारा रजिस्टर';

  @override
  String get regGrowth => 'वृद्धि रजिस्टर';

  @override
  String get regDeaths => 'मृत्यु रजिस्टर';

  @override
  String get regMedicine => 'इस्तेमाल दवा और स्टॉक';

  @override
  String get regLab => 'लैब रिपोर्ट';

  @override
  String get regHarvest => 'हार्वेस्ट';

  @override
  String get regCosts => 'खर्च';

  @override
  String lastEntry(String date) {
    return 'आखिरी एंट्री $date';
  }

  @override
  String get allReadings => 'सभी रीडिंग';

  @override
  String get allPonds => 'सभी तालाब';

  @override
  String get pastReadings => 'पिछली पानी की रीडिंग';

  @override
  String get noPondHere => 'अभी इस सूची में कोई तालाब नहीं।';

  @override
  String get pondsUnread => 'हाल की रीडिंग बिना तालाब';

  @override
  String get noTaskHere => 'इस सूची में कोई काम नहीं।';

  @override
  String get peopleHeading => 'काम पर लोग';

  @override
  String entriesToday(int n) {
    return 'आज की एंट्री: $n';
  }

  @override
  String get trackFarm => 'अपने फार्म का प्रदर्शन देखें';

  @override
  String get aquaReport => 'एक्वाकल्चर रिपोर्ट';

  @override
  String get monthReport => 'मासिक रिपोर्ट';

  @override
  String get monthBefore => 'पिछला महीना';

  @override
  String get monthAfter => 'अगला महीना';

  @override
  String get supportSettings => 'सहायता और सेटिंग';

  @override
  String get resources => 'जानकारी';

  @override
  String get raiseIssue => 'समस्या बताएं';

  @override
  String get raiseIssueNote =>
      'क्या समस्या है, लिखें। आपके शब्दों के साथ व्हाट्सऐप खुलेगा, किसे भेजना है आप चुनें।';

  @override
  String get issueLabel => 'क्या समस्या है?';

  @override
  String get issueEmpty => 'पहले कुछ शब्द लिखें';

  @override
  String get sendWhatsapp => 'व्हाट्सऐप पर भेजें';

  @override
  String get howTo => 'ऐप कैसे चलाएं';

  @override
  String get safeWater => 'सुरक्षित पानी';

  @override
  String atLeast(String n) {
    return '$n या ज़्यादा';
  }

  @override
  String atMost(String n) {
    return '$n या कम';
  }

  @override
  String get helpEntry => 'चारा और पानी कैसे दर्ज करें?';

  @override
  String get helpEntryAnswer =>
      'तालाब खोलें, अपना तालाब दबाएं, फिर “रोज़ की प्रविष्टि भरें” दबाएं। जो पता है वह भरें और सेव करें। खाली खाने छोड़ दिए जाते हैं।';

  @override
  String get helpOffline => 'नेटवर्क न हो तो?';

  @override
  String get helpOfflineAnswer =>
      'काम करते रहें। एंट्री फ़ोन में सेव होती हैं और नेटवर्क आने पर भेजी जाती हैं। नीचे की पट्टी बताती है कि क्या बाकी है।';

  @override
  String get helpRed => 'लाल रंग का क्या मतलब है?';

  @override
  String get helpRedAnswer =>
      'रीडिंग आपके फार्म की सुरक्षित सीमा से बाहर है, या कोई फ़ैसला लेना है। कारण देखने के लिए उसे दबाएं।';

  @override
  String get helpMistake => 'मैंने गलत एंट्री कर दी';

  @override
  String get helpMistakeAnswer =>
      'तालाब खोलें, इतिहास में एंट्री ढूंढकर हटाएं, फिर दोबारा दर्ज करें। न हटा सकें तो सुपरवाइज़र या मैनेजर से कहें।';

  @override
  String get noSample => 'नमूना नहीं';

  @override
  String get pondVisits => 'तालाब के दौरे';

  @override
  String get planVisits => 'दौरे तय करें';

  @override
  String get visitWhichPond => 'कौन सा तालाब?';

  @override
  String get visitYou => 'आप';

  @override
  String get visitReason => 'तालाब पर दौरे क्यों चाहिए';

  @override
  String get visitReasonHint => 'जैसे: कम ऑक्सीजन, बीमारी का शक, सामान्य जाँच';

  @override
  String get visitReasonNeeded => 'लिखें कि दौरे क्यों चाहिए';

  @override
  String get visitPerson => 'कौन जाएगा';

  @override
  String get visitStart => 'पहला दौरा';

  @override
  String get visitStartPast => 'पहला दौरा आज से पहले नहीं हो सकता';

  @override
  String get visitLength => 'कितने दिन तक';

  @override
  String get visitLengthWrong => '1 से 60 दिन लिखें';

  @override
  String get visitEvery => 'कितनी बार';

  @override
  String get visitDaily => 'हर दिन';

  @override
  String visitEveryDays(int n) {
    return 'हर $n दिन में';
  }

  @override
  String get visitAlertNote =>
      'नई रीडिंग सुरक्षित सीमा में आने तक चेतावनी बनी रहेगी।';

  @override
  String visitsPlanned(String who) {
    return 'दौरे तय हैं: $who';
  }

  @override
  String visitsForYou(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'आज आपके $n तालाब दौरे',
      one: 'आज आपका 1 तालाब दौरा',
    );
    return '$_temp0';
  }

  @override
  String visitsToDecide(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n दौरा योजनाएँ बंद करनी या बढ़ानी हैं',
      one: '1 दौरा योजना बंद करनी या बढ़ानी है',
    );
    return '$_temp0';
  }

  @override
  String visitBy(String who) {
    return 'जाने वाले: $who';
  }

  @override
  String get noVisits => 'कोई दौरा तय नहीं है।';

  @override
  String get visitsPast => 'पिछले दौरे';

  @override
  String get writeVisit => 'जो देखा वह लिखें';

  @override
  String get visitDay => 'किस दिन का दौरा';

  @override
  String get visitFound => 'मैंने क्या देखा';

  @override
  String get visitFoundHint => 'जैसे: दो एरेटर बंद थे, झींगे किनारे पर थे';

  @override
  String get visitFoundNeeded => 'आपने जो देखा वह लिखें';

  @override
  String get visitAdvice => 'आगे क्या करना है (वैकल्पिक)';

  @override
  String visitAdviceWas(String advice) {
    return 'करना है: $advice';
  }

  @override
  String get visitChange => 'बदलें';

  @override
  String get extendVisits => 'और दिन जोड़ें';

  @override
  String extendNote(String date) {
    return 'अभी आखिरी दौरा $date को है।';
  }

  @override
  String get moreDays => 'और कितने दिन';

  @override
  String extendWrong(int n) {
    return '1 से $n दिन लिखें';
  }

  @override
  String get extendTooShort =>
      'इससे आज से कोई नया दौरा नहीं जुड़ता। ज़्यादा दिन लिखें।';

  @override
  String get visitsSolved => 'समस्या हल हो गई';

  @override
  String get visitsSolvedNote =>
      'दौरे खत्म करें? लिखी हुई बातें इतिहास में रहेंगी।';

  @override
  String get stopVisits => 'दौरे रोकें';

  @override
  String get stopVisitsNote => 'ये दौरे रोकें? पहले से लिखी बातें रहेंगी।';

  @override
  String get visitsStopped => 'रोके गए';

  @override
  String get visitsOver => 'सभी दिन पूरे हुए: हल हो गया, या और दिन जोड़ें?';

  @override
  String get visitDone => 'हो गया';

  @override
  String get visitToday => 'आज';

  @override
  String get visitMissed => 'छूट गया';

  @override
  String get visitPlanned => 'तय है';

  @override
  String get reasonPersonNoAccess => 'यह व्यक्ति अब इस तालाब पर काम नहीं करता।';

  @override
  String get reasonVisitExists => 'इस चेतावनी के लिए दौरे पहले से तय हैं।';

  @override
  String get reasonVisitDone =>
      'इस दौरे के बारे में किसी और ने पहले ही लिख दिया है।';

  @override
  String get reasonVisitClosed => 'ये दौरे पहले ही खत्म हो चुके हैं।';
}
