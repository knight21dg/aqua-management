// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Telugu (`te`).
class AppLocalizationsTe extends AppLocalizations {
  AppLocalizationsTe([String locale = 'te']) : super(locale);

  @override
  String get appTitle => 'AquaFlow';

  @override
  String get noPonds => 'ఇంకా చెరువులు జోడించలేదు';

  @override
  String get changeLanguage => 'భాష మార్చండి';

  @override
  String get signIn => 'లాగిన్ అవ్వండి';

  @override
  String get signOut => 'లాగ్ అవుట్';

  @override
  String get mobileNumber => 'మొబైల్ నంబర్';

  @override
  String get sendCode => 'OTP పొందండి';

  @override
  String get invalidMobile => '10 అంకెల మొబైల్ నంబర్ ఇవ్వండి';

  @override
  String codeSentTo(String mobile) {
    return '$mobile కు OTP పంపాము';
  }

  @override
  String get enterCode => '6 అంకెల OTP';

  @override
  String get invalidCode => '6 అంకెల OTP ఇవ్వండి';

  @override
  String get resendCode => 'OTP మళ్లీ పంపండి';

  @override
  String resendIn(int seconds) {
    return '$seconds సెకన్ల తర్వాత మళ్లీ పంపవచ్చు';
  }

  @override
  String get changeNumber => 'మొబైల్ నంబర్ మార్చండి';

  @override
  String get noNetwork => 'నెట్‌వర్క్ లేదు. కనెక్షన్ చూసి మళ్లీ ప్రయత్నించండి.';

  @override
  String get somethingWrong => 'ఏదో పొరపాటు జరిగింది. మళ్లీ ప్రయత్నించండి.';

  @override
  String get chooseCompany => 'సంస్థను ఎంచుకోండి';

  @override
  String get setUpFarm => 'మీ ఫారం సెటప్ చేయండి';

  @override
  String get companyName => 'సంస్థ లేదా యజమాని పేరు';

  @override
  String get farmName => 'ఫారం పేరు';

  @override
  String get species => 'రకం';

  @override
  String get vannamei => 'వనామి';

  @override
  String get blackTiger => 'టైగర్ రొయ్య';

  @override
  String get pondCount => 'చెరువుల సంఖ్య';

  @override
  String pondCountRange(int max) {
    return '1 నుండి $max మధ్య ఇవ్వండి';
  }

  @override
  String get sizeUnit => 'కొలత యూనిట్';

  @override
  String get acres => 'ఎకరాలు';

  @override
  String get cents => 'సెంట్లు';

  @override
  String get squareMetres => 'చదరపు మీటర్లు';

  @override
  String get sizeOfEachPond => 'ఒక్కో చెరువు విస్తీర్ణం';

  @override
  String pondNumber(int number) {
    return 'చెరువు $number';
  }

  @override
  String get invalidSize => 'సరైన విస్తీర్ణం ఇవ్వండి';

  @override
  String get required => 'తప్పనిసరి';

  @override
  String get checkForm => 'గుర్తించిన వివరాలను సరిచూడండి';

  @override
  String get createFarm => 'ఫారం సృష్టించండి';

  @override
  String areaInAcres(String acres) {
    return '$acres ఎకరాలు';
  }

  @override
  String get showingSaved =>
      'నెట్‌వర్క్ లేదు. ఫోన్‌లో సేవ్ చేసిన వివరాలు చూపుతున్నాము.';

  @override
  String get retry => 'మళ్లీ ప్రయత్నించండి';

  @override
  String get couldNotLoad =>
      'మీ ఫారం వివరాలు తెరవలేకపోయాము. నెట్‌వర్క్ చూడండి.';

  @override
  String get noAccess => 'మీ పాత్రకు ఫారం వివరాలు చూసే అనుమతి ఇంకా లేదు.';

  @override
  String get save => 'సేవ్ చేయండి';

  @override
  String get cancel => 'రద్దు';

  @override
  String get add => 'చెరువు లేదా ఫారం జోడించండి';

  @override
  String get remove => 'తొలగించండి';

  @override
  String get removeQuestion => 'ఈ నమోదును తొలగించాలా?';

  @override
  String get date => 'తేదీ';

  @override
  String get enterNumber => 'సరైన సంఖ్య ఇవ్వండి';

  @override
  String get startCrop => 'కొత్త పంట ప్రారంభించండి';

  @override
  String get recordStocking => 'సీడ్ స్టాకింగ్ నమోదు చేయండి';

  @override
  String get alreadyStocked => 'సీడ్ ఇప్పటికే వేశారు';

  @override
  String get stockingDate => 'స్టాకింగ్ తేదీ';

  @override
  String get seedCount => 'సీడ్ సంఖ్య (PL)';

  @override
  String get hatchery => 'హేచరీ';

  @override
  String get inPreparation => 'సిద్ధం చేస్తున్నారు';

  @override
  String get sampling => 'శాంప్లింగ్';

  @override
  String get samplingNote => 'వలలోని రొయ్యలను లెక్కించి కలిపి తూచండి.';

  @override
  String get sampleCount => 'రొయ్యల సంఖ్య';

  @override
  String get sampleWeight => 'మొత్తం బరువు (గ్రాములు)';

  @override
  String oddSample(int count, int weight, String average) {
    return '$count రొయ్యలు కలిపి $weight g అంటే ఒక్కొక్కటి $average g. ఈ పంటకు ఇది అసాధారణం. రెండు సంఖ్యలూ మళ్లీ చూడండి.';
  }

  @override
  String oddSampleAfter(int count, int weight, String average, String last) {
    return '$count రొయ్యలు కలిపి $weight g అంటే ఒక్కొక్కటి $average g. గత శాంపిల్‌లో ఒక్కొక్కటి $last g. రెండు సంఖ్యలూ మళ్లీ చూడండి.';
  }

  @override
  String get harvest => 'హార్వెస్ట్';

  @override
  String get finalHarvest => 'చివరి హార్వెస్ట్';

  @override
  String get finalHarvestNote => 'చివరి హార్వెస్ట్‌తో పంట ముగుస్తుంది.';

  @override
  String get weightKg => 'బరువు (కేజీలు)';

  @override
  String get countPerKg => 'కేజీకి కౌంట్';

  @override
  String get pricePerKg => 'కేజీ ధర (₹)';

  @override
  String get deductions => 'కోతలు (₹)';

  @override
  String get buyer => 'కొనుగోలుదారు';

  @override
  String get addExpense => 'ఖర్చు జోడించండి';

  @override
  String get category => 'రకం';

  @override
  String get amountRupees => 'మొత్తం (₹)';

  @override
  String get note => 'గమనిక';

  @override
  String get catSeed => 'సీడ్';

  @override
  String get catFeed => 'మేత';

  @override
  String get catMedicine => 'మందులు';

  @override
  String get catPower => 'కరెంట్';

  @override
  String get catDiesel => 'డీజిల్';

  @override
  String get catLabour => 'కూలీ';

  @override
  String get catLease => 'కౌలు';

  @override
  String get catRepairs => 'మరమ్మతులు';

  @override
  String get catOther => 'ఇతరాలు';

  @override
  String get expectedPrice => 'అంచనా ధర';

  @override
  String get expectedPriceNote =>
      'లాభం అంచనాకు వాడతారు. ప్రస్తుత కౌంట్ ధర ఇవ్వండి.';

  @override
  String get deductionPercent => 'కోతలు (%)';

  @override
  String get survival => 'సర్వైవల్';

  @override
  String get survivalNote => 'నమోదైన మరణాల లెక్కకు బదులు మీ అంచనా వాడతారు.';

  @override
  String get survivalPercentLabel => 'సర్వైవల్ (%)';

  @override
  String get byOwner => 'మీ అంచనా';

  @override
  String get fromDeaths => 'నమోదైన మరణాల బట్టి';

  @override
  String get addPond => 'చెరువు జోడించండి';

  @override
  String get addFarm => 'ఫారం జోడించండి';

  @override
  String get place => 'ఊరు';

  @override
  String get pondName => 'చెరువు పేరు';

  @override
  String get pondSize => 'చెరువు విస్తీర్ణం';

  @override
  String get depthM => 'లోతు (మీటర్లు)';

  @override
  String get pondType => 'చెరువు రకం';

  @override
  String get earthen => 'మట్టి';

  @override
  String get lined => 'లైనింగ్';

  @override
  String get aerators => 'ఏరియేటర్ల సంఖ్య';

  @override
  String get dailyEntry => 'రోజువారీ నమోదు చేయండి';

  @override
  String get meal => 'మేత పూట';

  @override
  String get feed => 'మేత';

  @override
  String get feedKg => 'మేత (కేజీలు)';

  @override
  String get recordThisFeed => 'ఈ మేత నమోదు చేయండి';

  @override
  String get lastValueCheck => 'చివరి విలువ. సేవ్ చేసే ముందు చూడండి.';

  @override
  String alreadyRecorded(String amount) {
    return 'ఇప్పటికే నమోదు: $amount కేజీలు. సేవ్ చేస్తే సరిచేస్తుంది.';
  }

  @override
  String suggestedFeed(String amount) {
    return 'చెక్ ట్రే ప్రకారం సూచన: $amount కేజీలు';
  }

  @override
  String get checkTray => 'చెక్ ట్రే';

  @override
  String get trayEmpty => 'ఖాళీ';

  @override
  String get traySome => 'కొంత మిగిలింది';

  @override
  String get trayMuch => 'ఎక్కువ మిగిలింది';

  @override
  String get water => 'నీరు';

  @override
  String get morning => 'ఉదయం';

  @override
  String get evening => 'సాయంత్రం';

  @override
  String get otherTime => 'ఇతర సమయం';

  @override
  String get oxygen => 'కరిగిన ఆక్సిజన్ (mg/L)';

  @override
  String get temperature => 'ఉష్ణోగ్రత (°C)';

  @override
  String get salinity => 'ఉప్పు శాతం (ppt)';

  @override
  String get mortality => 'మరణాలు';

  @override
  String get deadCount => 'చనిపోయిన సంఖ్య';

  @override
  String get symptoms => 'లక్షణాలు';

  @override
  String get nothingToSave => 'సేవ్ చేయడానికి ఏమీ లేదు';

  @override
  String savedOnPhoneCount(int count) {
    return 'ఫోన్‌లో ఉన్నవి, పంపనివి: $count';
  }

  @override
  String get sending => 'పంపుతోంది…';

  @override
  String get synced => 'అన్నీ పంపాము';

  @override
  String get noNetworkShort => 'నెట్‌వర్క్ లేదు';

  @override
  String get syncFailed => 'పంపలేకపోయాము. మళ్లీ నొక్కండి.';

  @override
  String get demoMode => 'డెమో ఫారం';

  @override
  String get tryDemo => 'డెమో ఫారం చూడండి';

  @override
  String get leaveDemo => 'డెమో నుండి బయటకు';

  @override
  String get noReading => 'రీడింగ్ లేదు';

  @override
  String get good => 'బాగుంది';

  @override
  String get watch => 'గమనించండి';

  @override
  String get danger => 'ప్రమాదం';

  @override
  String get noCrop => 'పంట లేదు';

  @override
  String get fedToday => 'ఈ రోజు మేత';

  @override
  String get cultureDay => 'DOC';

  @override
  String get averageWeight => 'సగటు బరువు';

  @override
  String get dailyGrowth => 'రోజువారీ పెరుగుదల';

  @override
  String get biomass => 'మొత్తం బయోమాస్';

  @override
  String get feedUsed => 'వాడిన మేత';

  @override
  String get costSoFar => 'ఇప్పటి వరకు ఖర్చు';

  @override
  String get costPerKg => 'కేజీకి ఖర్చు';

  @override
  String get harvested => 'తీసిన పంట';

  @override
  String get revenue => 'ఆదాయం';

  @override
  String get expectedProfit => 'అంచనా లాభం';

  @override
  String get expectedProfitNote => 'ఈ రోజు తీస్తే. భవిష్యత్ ఖర్చులు లేవు.';

  @override
  String get profit => 'లాభం';

  @override
  String get totalCost => 'మొత్తం ఖర్చు';

  @override
  String get profitPerAcre => 'ఎకరాకు లాభం';

  @override
  String get needsSampling => 'శాంప్లింగ్ అవసరం';

  @override
  String get needsTwoSamplings => 'రెండు శాంప్లింగ్‌లు అవసరం';

  @override
  String get needsPrice => 'అంచనా ధర ఇవ్వండి';

  @override
  String get closeCrop => 'ఈ పంటను ముగించండి';

  @override
  String get closeCropQuestion =>
      'చివరి హార్వెస్ట్ లేకుండా పంట ముగించాలా? యజమాని మాత్రమే దీన్ని తిరిగి తెరవగలరు.';

  @override
  String get reopenCrop => 'ఈ పంటను మళ్లీ తెరవండి';

  @override
  String get reopenCropQuestion =>
      'పొరపాటు సరిచేయడానికి ముగిసిన పంటను తిరిగి తెరవాలా? నమోదులు అలాగే ఉంటాయి.';

  @override
  String get pastCrops => 'గత పంటలు';

  @override
  String get needsAttention => 'చూడవలసినవి';

  @override
  String attentionCount(int count) {
    return '$count నమోదులపై మీ నిర్ణయం కావాలి';
  }

  @override
  String get nothingWaiting => 'ఏమీ పెండింగ్ లేదు';

  @override
  String get reasonDuplicate => 'ఇది ఇప్పటికే నమోదైంది.';

  @override
  String get reasonClosed => 'పంట ఇప్పటికే ముగిసింది.';

  @override
  String get reasonCorrected => 'వేరొకరు ముందే సరిచేశారు.';

  @override
  String get reasonActiveCrop => 'ఈ చెరువులో ఇప్పటికే పంట ఉంది.';

  @override
  String get reasonServerError =>
      'సర్వర్ దీన్ని సేవ్ చేయలేకపోయింది. మళ్లీ నమోదు చేయండి; మళ్లీ జరిగితే సహాయాన్ని సంప్రదించండి.';

  @override
  String get reasonOther => 'సర్వర్ అంగీకరించలేదు';

  @override
  String get useThis => 'ఈ నమోదును ఉంచండి';

  @override
  String get discard => 'ఈ నమోదును తీసేయండి';

  @override
  String get notAccepted => 'అంగీకరించలేదు';

  @override
  String get dismissQuestion => 'తీసేయాలా? ఇది సర్వర్‌లో సేవ్ కాలేదు.';

  @override
  String unsentWarning(int count) {
    return '$count నమోదులు ఇంకా పంపలేదు. అవి ఈ ఫోన్‌లోనే ఉంటాయి, మళ్లీ లాగిన్ అయినప్పుడు పంపుతాం.';
  }

  @override
  String get couldNotOpen => 'ఈ ఫోన్‌లోని ఫారం వివరాలు తెరవలేకపోయాము.';

  @override
  String get stock => 'స్టాక్';

  @override
  String get dealers => 'డీలర్ ఖాతాలు';

  @override
  String get addProduct => 'సరుకు జోడించండి';

  @override
  String get productName => 'సరుకు పేరు';

  @override
  String get productType => 'రకం';

  @override
  String get unit => 'యూనిట్';

  @override
  String get litres => 'లీటర్లు';

  @override
  String get pieces => 'సంఖ్య';

  @override
  String get typeMineral => 'మినరల్';

  @override
  String get typeProbiotic => 'ప్రోబయాటిక్';

  @override
  String get typeChemical => 'రసాయనం';

  @override
  String get product => 'సరుకు';

  @override
  String get quantity => 'పరిమాణం';

  @override
  String quantityIn(String unit) {
    return 'పరిమాణం ($unit)';
  }

  @override
  String get purchase => 'కొనుగోలు';

  @override
  String get delivery => 'డెలివరీ';

  @override
  String get deliveries => 'డెలివరీలు';

  @override
  String get addDelivery => 'డెలివరీ నమోదు చేయండి';

  @override
  String get deliveryNote => 'బిల్లు చూసి యజమాని లేదా అకౌంటెంట్ ధర చేర్చుతారు.';

  @override
  String get addPrice => 'బిల్ ధర చేర్చండి';

  @override
  String get waitingPrice => 'ధర కోసం వేచి ఉన్నవి';

  @override
  String get waitingPriceNote =>
      'స్టాక్‌లో ఇప్పటికే లెక్కించబడింది. ధర చేర్చే వరకు విలువ, పంట ఖర్చు తక్కువగా ఉంటాయి.';

  @override
  String get reasonAlreadyPriced => 'ఈ డెలివరీకి ధర ఇప్పటికే ఉంది.';

  @override
  String get addPurchase => 'కొనుగోలు నమోదు చేయండి';

  @override
  String get totalPrice => 'మొత్తం ధర (₹)';

  @override
  String get payment => 'చెల్లింపు';

  @override
  String get onCredit => 'అప్పుగా';

  @override
  String get cashPaid => 'నగదు';

  @override
  String get dealer => 'డీలర్';

  @override
  String get noDealer => 'డీలర్ లేరు';

  @override
  String get chooseDealer => 'అప్పు కొనుగోలుకు డీలర్‌ను ఎంచుకోండి';

  @override
  String get batchNumber => 'బ్యాచ్ నంబర్';

  @override
  String get expiryDate => 'గడువు తేదీ (YYYY-MM-DD)';

  @override
  String get invalidDate => 'తేదీని YYYY-MM-DD గా ఇవ్వండి';

  @override
  String get addDealer => 'డీలర్ జోడించండి';

  @override
  String get dealerName => 'డీలర్ పేరు';

  @override
  String get youOwe => 'మీరు బాకీ';

  @override
  String get paidAhead => 'ముందుగా చెల్లించారు';

  @override
  String get payDealer => 'డీలర్‌కు చెల్లింపు నమోదు చేయండి';

  @override
  String get noDealers => 'ఇంకా డీలర్లు లేరు';

  @override
  String get noProducts => 'స్టాక్ నమోదుకు ముందు సరుకు జోడించండి';

  @override
  String get nothingInStock => 'ఇంకా స్టాక్ లేదు';

  @override
  String usedWithoutBill(String amount) {
    return 'కొనుగోలు లేకుండా వాడినది: $amount';
  }

  @override
  String get stockValue => 'విలువ';

  @override
  String get medicineDose => 'మందు వాడకం';

  @override
  String get issueStock => 'వాడిన స్టాక్';

  @override
  String get withdrawalDays => 'విత్‌డ్రాల్ రోజులు';

  @override
  String get reason => 'కారణం';

  @override
  String withdrawalWarning(String date) {
    return 'మందు విత్‌డ్రాల్ కాలం $date వరకు ఉంది';
  }

  @override
  String get harvestAnyway => 'అయినా హార్వెస్ట్ చేయాలి';

  @override
  String get useStock =>
      'ఇది స్టాక్‌లో కొంటున్నారు. స్టాక్ నుండి వాడకం నమోదు చేయండి.';

  @override
  String get feedFromStock => 'స్టాక్ మేత';

  @override
  String get fromStock => 'అందులో స్టాక్ నుండి';

  @override
  String get costIncomplete =>
      'వాడిన కొంత స్టాక్‌కు ఇంకా కొనుగోలు ధర లేదు, కాబట్టి ఖర్చు తక్కువగా ఉంది.';

  @override
  String get farmLimits => 'నీటి పరిమితులు, గుర్తు సమయం';

  @override
  String get limitsNote =>
      'ప్రాథమిక విలువలను టెక్నీషియన్ నిర్ధారించాలి. హెచ్చరిక వద్దంటే ఖాళీగా ఉంచండి.';

  @override
  String get reminderTime => 'గుర్తు చేసే సమయం (HH:MM), వద్దంటే ఖాళీ';

  @override
  String get invalidTime => 'సమయాన్ని HH:MM గా ఇవ్వండి';

  @override
  String get minimum => 'కనిష్టం';

  @override
  String get maximum => 'గరిష్టం';

  @override
  String get criticalBelow => 'ఇంతకంటే తక్కువైతే ప్రమాదం';

  @override
  String get phSwing => 'ఒక రోజులో pH మార్పు, గరిష్టం';

  @override
  String get lowAboveHigh => 'పై పరిమితిని మించకూడదు';

  @override
  String get ammonia => 'అమ్మోనియా (mg/L)';

  @override
  String get nitrite => 'నైట్రైట్ (mg/L)';

  @override
  String get alkalinity => 'ఆల్కలినిటీ (mg/L)';

  @override
  String get transparency => 'పారదర్శకత (సెం.మీ)';

  @override
  String get waterColour => 'నీటి రంగు';

  @override
  String get moreReadings => 'మరిన్ని నీటి రీడింగ్‌లు జోడించండి';

  @override
  String belowRange(String limit) {
    return 'సురక్షిత పరిమితి $limit కంటే తక్కువ';
  }

  @override
  String aboveRange(String limit) {
    return 'సురక్షిత పరిమితి $limit కంటే ఎక్కువ';
  }

  @override
  String get waterAlerts => 'నీటి హెచ్చరికలు';

  @override
  String get noAlerts => 'ఇటీవలి రీడింగ్‌లన్నీ పరిమితిలో ఉన్నాయి';

  @override
  String alertCount(int count) {
    return '$count నీటి హెచ్చరికలు';
  }

  @override
  String alertLow(String name, String value, String limit) {
    return '$name $value, $limit కంటే తక్కువ';
  }

  @override
  String alertHigh(String name, String value, String limit) {
    return '$name $value, $limit కంటే ఎక్కువ';
  }

  @override
  String alertSwing(String value, String limit) {
    return 'ఒక రోజులో pH $value మారింది, పరిమితి $limit';
  }

  @override
  String notRecordedToday(String ponds) {
    return 'ఈ రోజు నమోదు కానివి: $ponds';
  }

  @override
  String get reminderTitle => 'ఈ రోజు చెరువు నమోదు చేయాలి';

  @override
  String get undoHarvest => 'చివరి హార్వెస్ట్ రద్దు చేయండి';

  @override
  String get undoHarvestQuestion =>
      'చివరి హార్వెస్ట్ తొలగించి ఈ పంటను మళ్లీ తెరవాలా?';

  @override
  String stockCostNow(String amount) {
    return 'పంట ముగిసిన తర్వాత బిల్లులు మారాయి. ఇప్పుడు స్టాక్ ఖర్చు $amount అవుతుంది.';
  }

  @override
  String get updateStockCost => 'స్టాక్ ఖర్చు తాజా చేయండి';

  @override
  String get reasonDuplicatePurchase =>
      'ఇలాంటి కొనుగోలు ఇప్పటికే నమోదైంది. ఇది రెండో డెలివరీ అయితేనే వాడండి.';

  @override
  String get reasonDuplicateMoney =>
      'ఈ రోజుకు ఇదే మొత్తం ఇప్పటికే నమోదైంది. రెండుసార్లు చెల్లించినట్లయితేనే వాడండి.';

  @override
  String get reasonBoughtIntoStock =>
      'ఇది ఇప్పుడు స్టాక్‌గా కొంటున్నారు, రెండుసార్లు లెక్కకు రావచ్చు. విడిగా కొన్నదైతేనే వాడండి.';

  @override
  String get reasonNewerCrop => 'ఈ చెరువులో ఇప్పటికే కొత్త పంట ఉంది.';

  @override
  String get sharedCost => 'ఫారం బిల్లులో వాటా';

  @override
  String get reasonSharedCost =>
      'ఇది మొత్తం ఫారం బిల్లులో ఒక వాటా. బిల్లును వెబ్‌సైట్‌లో తీసివేయండి.';

  @override
  String get bannedWord => 'నిషేధం';

  @override
  String bannedWarning(String name) {
    return 'ఇందులో $name ఉంది. భారతదేశంలో రొయ్యలు, చేపల పెంపకంలో ఇది నిషేధం. కొనుగోలుదారు మొత్తం పంటను తిరస్కరించవచ్చు. ముందుకు వెళ్లే ముందు మీ టెక్నీషియన్‌ను అడగండి.';
  }

  @override
  String get bannedReason => 'ఈ మందు నిషేధించబడింది. ఎందుకు ఇచ్చారో రాయండి.';

  @override
  String get contents => 'లోపల ఏముంది (లేబుల్ నుండి)';

  @override
  String get contentsHint =>
      'మందుల పేర్లు ఇంగ్లీష్ అక్షరాల్లో రాయండి. వాటిని ప్రభుత్వ నిషేధిత జాబితాతో పోలుస్తాం.';

  @override
  String get contentsMissing => 'లోపల ఏముందో రాయలేదు';

  @override
  String get saveAnyway => 'అయినా సేవ్ చేయండి';

  @override
  String residueBanned(String names) {
    return 'ఈ చెరువుకు నిషేధిత మందు ఇచ్చారు: $names.';
  }

  @override
  String residueFound(String found) {
    return 'ల్యాబ్‌లో అవశేషాలు కనిపించాయి: $found.';
  }

  @override
  String get residueDo =>
      'పంటను తిరస్కరించవచ్చు. తర్వాతి యాంటీబయాటిక్ పరీక్షలో ఏమీ లేదని వచ్చే వరకు ఇది ఉంటుంది.';

  @override
  String get residueShort => 'పంటను తిరస్కరించవచ్చు';

  @override
  String get labReport => 'ల్యాబ్ రిపోర్ట్';

  @override
  String get labTest => 'పరీక్ష';

  @override
  String get labAntibiotic => 'యాంటీబయాటిక్ అవశేషాలు';

  @override
  String get labDisease => 'వ్యాధి';

  @override
  String get labOther => 'వేరే పరీక్ష';

  @override
  String get labResult => 'ఫలితం';

  @override
  String get labClear => 'ఏమీ లేదు';

  @override
  String get labFound => 'కనిపించింది';

  @override
  String get labWhat => 'ఏమి కనిపించింది';

  @override
  String get sampleDate => 'నమూనా తీసిన తేదీ';

  @override
  String get labName => 'ల్యాబ్ పేరు';

  @override
  String get reportNumber => 'రిపోర్ట్ నంబర్';

  @override
  String get countStock => 'స్టోర్‌లో స్టాక్ లెక్కించండి';

  @override
  String get countNote => 'ముందు ఈరోజు మేత, డెలివరీలు నమోదు చేయండి';

  @override
  String get countedNow => 'లెక్కించిన పరిమాణం';

  @override
  String get countWhy => 'ఎంట్రీలతో తేడా ఎందుకు';

  @override
  String get countSame => 'తేడా లేదు';

  @override
  String countDiffers(String amount) {
    return 'ఎంట్రీల ప్రకారం $amount. తేడా ఎందుకో ఎంచుకోండి.';
  }

  @override
  String countResult(String amount) {
    return 'తేడా $amount';
  }

  @override
  String get countMissedEntry => 'ఎంట్రీ మరిచిపోయారు లేదా తప్పు';

  @override
  String get countSpoiled => 'పాడైంది';

  @override
  String get countLost => 'పోయింది లేదా దొంగతనం';

  @override
  String get countOther => 'వేరే కారణం';

  @override
  String get stockCount => 'లెక్కించినది';

  @override
  String get stockCounts => 'స్టాక్ లెక్కింపులు';

  @override
  String get lowStock => 'తక్కువ స్టాక్';

  @override
  String enoughDays(int days) {
    return 'సుమారు $days రోజులకు సరిపోతుంది';
  }

  @override
  String get members => 'సిబ్బంది, పాత్రలు';

  @override
  String get inviteMember => 'వ్యక్తిని ఆహ్వానించండి';

  @override
  String get wholeCompany => 'మొత్తం సంస్థ';

  @override
  String get choosePlace => 'కనీసం ఒక ఫారం లేదా చెరువు ఎంచుకోండి';

  @override
  String get invitesWaiting => 'ఎదురుచూస్తున్న ఆహ్వానాలు';

  @override
  String get inviteNote =>
      '7 రోజుల్లో ఈ నంబర్‌తో లాగిన్ అవ్వమని చెప్పండి. ఇంకా సందేశం పంపడం లేదు.';

  @override
  String removeMemberQuestion(String mobile) {
    return '$mobile ను సంస్థ నుండి తొలగించాలా?';
  }

  @override
  String get you => 'మీరు';

  @override
  String invitedAs(String company, String role) {
    return '$company మిమ్మల్ని $role గా ఆహ్వానించింది';
  }

  @override
  String get joinCompany => 'ఈ కంపెనీలో చేరండి';

  @override
  String get reasonForbidden => 'ఈ మార్పు చేయడానికి మీకు అనుమతి లేదు.';

  @override
  String get roleOwner => 'యజమాని';

  @override
  String get roleManager => 'మేనేజర్';

  @override
  String get roleSupervisor => 'సూపర్‌వైజర్';

  @override
  String get roleWorker => 'చెరువు పనివారు';

  @override
  String get roleTechnician => 'టెక్నీషియన్';

  @override
  String get roleStorekeeper => 'స్టోర్ కీపర్';

  @override
  String get roleAccountant => 'అకౌంటెంట్';

  @override
  String get myWorkToday => 'ఈరోజు నా పని';

  @override
  String get teamToday => 'ఈరోజు పని';

  @override
  String get tasksDone => 'పూర్తయినవి';

  @override
  String get tasksDoneMeaning => 'ఈరోజు నమోదు సేవ్ అయిన పనులు, మొత్తం పనుల్లో.';

  @override
  String get tasksLate => 'ఆలస్యం';

  @override
  String get tasksLateMeaning =>
      'సమయం దాటింది, నమోదు రాలేదు. పని జరిగి ఉండవచ్చు.';

  @override
  String get noNextTask => 'ఈరోజు ఇక పనులు లేవు.';

  @override
  String get toCheck => 'తనిఖీ చేయాల్సినవి';

  @override
  String get toCheckMeaning =>
      'మీరు అంగీకరించాల్సిన లేదా తిరిగి పంపాల్సిన ఇతరుల నమోదులు.';

  @override
  String get onTime => 'సమయానికి';

  @override
  String get onTimeMeaning =>
      'పూర్తయిన లేదా సమయం దాటిన పనుల్లో అనుమతించిన సమయంలో నమోదైనవి.';

  @override
  String get onTimeNothing => 'ఇంకా ఏ పని పూర్తి కాలేదు, సమయం దాటలేదు.';

  @override
  String get noTasks =>
      'మీ చెరువులకు పనులు షెడ్యూల్ చేయలేదు. సూపర్‌వైజర్‌ను అడగండి, లేదా నా చెరువుల నుండి నమోదు చేయండి.';

  @override
  String get noTasksYet => 'ఇంకా పనులు షెడ్యూల్ చేయలేదు.';

  @override
  String dueAt(String time) {
    return '$time కు చేయాలి';
  }

  @override
  String lateSince(String time) {
    return 'ఆలస్యం · $time కు చేయాల్సింది · నమోదు రాలేదు';
  }

  @override
  String doneAt(String time) {
    return '$time కు పూర్తి';
  }

  @override
  String doneLateAt(String time) {
    return 'ఆలస్యంగా $time కు పూర్తి';
  }

  @override
  String get checked => 'తనిఖీ అయింది';

  @override
  String get waitingCheck => 'తనిఖీ కోసం ఎదురుచూస్తోంది';

  @override
  String get saveEntry => 'నమోదును సేవ్ చేయండి';

  @override
  String get otherWork => 'ఇతర పనులు';

  @override
  String get enterFeed => 'ఇచ్చిన మేత నమోదు చేయండి';

  @override
  String get enterTray => 'చెక్ ట్రే నమోదు చేయండి';

  @override
  String get enterWater => 'నీటి రీడింగ్ నమోదు చేయండి';

  @override
  String get enterDeaths => 'మరణాలు నమోదు చేయండి';

  @override
  String get addSampling => 'రొయ్యల శాంపిల్ బరువు నమోదు చేయండి';

  @override
  String get addHarvest => 'హార్వెస్ట్ నమోదు చేయండి';

  @override
  String get addMedicine => 'ఇచ్చిన మందు నమోదు చేయండి';

  @override
  String get addLab => 'ల్యాబ్ రిపోర్ట్ జోడించండి';

  @override
  String get useStockHere => 'ఈ చెరువులో స్టాక్ వాడండి';

  @override
  String get setPrice => 'అంచనా అమ్మకం ధర పెట్టండి';

  @override
  String get setSurvival => 'బతికిన శాతం నమోదు చేయండి';

  @override
  String get explainDelay => 'ఎందుకు ఆలస్యమైందో చెప్పండి';

  @override
  String delayGiven(String reason) {
    return 'చెప్పిన కారణం: $reason';
  }

  @override
  String rejectedBecause(String reason) {
    return 'నమోదు తిరిగి పంపారు: $reason';
  }

  @override
  String get doneToday => 'ఈరోజు పూర్తయినవి';

  @override
  String get lateHeading => 'ఆలస్యం: నమోదు రాలేదు';

  @override
  String get allToday => 'ఈరోజు అన్ని పనులు';

  @override
  String get verify => 'సరైనది, అంగీకరించండి';

  @override
  String get reject => 'తప్పు, తిరిగి పంపండి';

  @override
  String get rejectWhy => 'ఈ నమోదులో ఏం తప్పు ఉంది?';

  @override
  String get setSchedule => 'రోజువారీ షెడ్యూల్';

  @override
  String get scheduleNote =>
      'ప్రతి చెరువులో రోజూ చేయాల్సిన పనులు పెట్టండి. సమయాలు మీ ఇష్టం.';

  @override
  String get addTask => 'పని జోడించండి';

  @override
  String get taskTime => 'సమయం (HH:MM)';

  @override
  String get minutesAllowed => 'అనుమతించే నిమిషాలు';

  @override
  String get minutesAllowedHint =>
      'సమయం తర్వాత ఎన్ని నిమిషాలకు ఆలస్యంగా చూపాలి.';

  @override
  String allowedMinutes(String minutes) {
    return '$minutes నిమిషాల తర్వాత ఆలస్యం';
  }

  @override
  String get needsCheck => 'సూపర్‌వైజర్ తనిఖీ చేయాలి';

  @override
  String get taskExists => 'ఈ పని ఇప్పటికే షెడ్యూల్‌లో ఉంది';

  @override
  String taskFeed(String n) {
    return 'మేత, పూట $n';
  }

  @override
  String taskTray(String n) {
    return 'చెక్ ట్రే, పూట $n';
  }

  @override
  String get taskWaterAm => 'ఉదయం నీటి పరీక్ష';

  @override
  String get taskWaterPm => 'సాయంత్రం నీటి పరీక్ష';

  @override
  String get taskDeaths => 'మరణాల పరిశీలన';

  @override
  String get signInHelp =>
      'మీ మొబైల్ నంబర్ నమోదు చేయండి. దానికి 6 అంకెల OTP పంపుతాం. పాస్‌వర్డ్ అవసరం లేదు.';

  @override
  String get enterCodeTitle => 'OTP నమోదు చేయండి';

  @override
  String get codeRules =>
      'OTP 5 నిమిషాలు పనిచేస్తుంది. 5 సార్లు తప్పితే కొత్త OTP కోరండి.';

  @override
  String get checkingCode => 'OTP పరిశీలిస్తున్నాం…';

  @override
  String get newCodeSent => 'కొత్త OTP పంపాం. పాత OTP ఇక పనిచేయదు.';

  @override
  String get setUpCompany => 'మీ సంస్థను సెటప్ చేయండి';

  @override
  String get createCompany => 'సంస్థను సృష్టించండి';

  @override
  String get yourWork => 'మీ పని ఏమిటి?';

  @override
  String get chooseWork => 'కనీసం ఒక రకం పనిని ఎంచుకోండి';

  @override
  String get workSoon =>
      'ప్రస్తుతం రొయ్యల ఫారం స్క్రీన్లు మాత్రమే సిద్ధంగా ఉన్నాయి. మిగతావి త్వరలో వస్తాయి.';

  @override
  String get btShrimpFarm => 'రొయ్యల ఫారం';

  @override
  String get btFishFarm => 'చేపల ఫారం';

  @override
  String get btHatchery => 'హేచరీ';

  @override
  String get btNursery => 'నర్సరీ';

  @override
  String get btFeedDealer => 'ఫీడ్ డీలర్';

  @override
  String get btMedicineShop => 'మందుల / ఆక్వా షాపు';

  @override
  String get btDistributor => 'ఫీడ్ కంపెనీ డిస్ట్రిబ్యూటర్';

  @override
  String get btTechnician => 'టెక్నీషియన్ / కన్సల్టెంట్';

  @override
  String get btLab => 'ఆక్వా ల్యాబ్';

  @override
  String get btBuyer => 'పంట కొనుగోలుదారు / వ్యాపారి';

  @override
  String get btHarvestServices => 'వలలు, ఐస్, వాహనాలు';

  @override
  String get btProcessing => 'ప్రాసెసింగ్ ప్లాంట్ / ఎగుమతిదారు';

  @override
  String get comingSoonTitle => 'త్వరలో';

  @override
  String get comingSoonBody =>
      'మీ రకం పనికి సంబంధించిన స్క్రీన్లు ఇంకా సిద్ధం కాలేదు. మీ సంస్థ రొయ్యలు పెంచుతుంటే, యజమాని వెబ్‌సైట్‌లోని సంస్థ పేజీలో రొయ్యల ఫారంను ఆన్ చేయవచ్చు.';

  @override
  String get reasonPackOff => 'AquaFlow లో ఈ భాగం మీ సంస్థకు ఆఫ్‌లో ఉంది.';

  @override
  String get companyPaused =>
      'ఈ సంస్థను నిలిపివేశారు. AquaFlow సహాయాన్ని సంప్రదించండి.';

  @override
  String get partiesTitle => 'వ్యాపార పరిచయాలు';

  @override
  String get addParty => 'పరిచయాన్ని జోడించండి';

  @override
  String get partyKind => 'రకం';

  @override
  String get partyName => 'పేరు';

  @override
  String get kindFarmer => 'రైతు';

  @override
  String get kindDealer => 'డీలర్';

  @override
  String get kindSupplier => 'సరఫరాదారు';

  @override
  String get kindBuyer => 'కొనుగోలుదారు';

  @override
  String get kindLab => 'ల్యాబ్';

  @override
  String get kindTechnician => 'టెక్నీషియన్';

  @override
  String get kindOther => 'ఇతర';

  @override
  String get village => 'గ్రామం';

  @override
  String get gstin => 'GSTIN';

  @override
  String get invalidGstin => '15 అక్షరాల GSTIN ఇవ్వండి';

  @override
  String get openingSide => 'ప్రారంభ బాకీ';

  @override
  String get openNone => 'లేదు';

  @override
  String get openWeOwe => 'మనం వారికి ఇవ్వాలి';

  @override
  String get openTheyOwe => 'వారు మనకు ఇవ్వాలి';

  @override
  String get openingAmount => 'ప్రారంభ మొత్తం (₹)';

  @override
  String get creditLimit => 'అప్పు పరిమితి (₹)';

  @override
  String get editParty => 'వివరాలు మార్చండి';

  @override
  String get hideParty => 'జాబితా నుంచి దాచండి';

  @override
  String get showParty => 'జాబితాలో మళ్లీ చూపించండి';

  @override
  String get hiddenParty => 'దాచబడింది';

  @override
  String get showHidden => 'దాచిన పరిచయాలను చూపించండి';

  @override
  String get sharedMobile => 'మరొక పరిచయం నంబర్ ఇదే';

  @override
  String get noParties => 'ఇంకా పరిచయాలు లేవు';

  @override
  String get theyOweYou => 'వారు మీకు బాకీ';

  @override
  String get hidePartyQuestion =>
      'ఈ పరిచయాన్ని దాచాలా? చరిత్ర అలాగే ఉంటుంది, కొత్త కొనుగోళ్లు లేదా చెల్లింపులు జోడించలేరు.';

  @override
  String get nothingChanged => 'ఏమీ మార్చలేదు';

  @override
  String get allKinds => 'అన్ని రకాలు';

  @override
  String get searchParty => 'పేరు, మొబైల్ లేదా గ్రామంతో వెతకండి';

  @override
  String get alertAck => 'నేను చూశాను';

  @override
  String get alertSeen => 'చూశారు';

  @override
  String get call => 'కాల్';

  @override
  String get whatsapp => 'వాట్సాప్';

  @override
  String get openFailed => 'ఈ ఫోన్‌లో తెరవలేకపోయాం';

  @override
  String get reasonPriceNeeded =>
      'ముందు నమోదుకు ధర ఉంది. దాన్ని తీసివేసి, ధరతో మళ్లీ నమోదు చేయండి.';

  @override
  String get tabHome => 'హోమ్';

  @override
  String get ponds => 'చెరువులు';

  @override
  String get tabTasks => 'పనులు';

  @override
  String get tabAlerts => 'హెచ్చరికలు';

  @override
  String get tabMore => 'మరిన్ని';

  @override
  String get choosePond => 'చెరువును ఎంచుకోండి';

  @override
  String get summaryTab => 'సారాంశం';

  @override
  String get entriesTab => 'నమోదులు';

  @override
  String get noEntries => 'ఇంకా నమోదులు లేవు';

  @override
  String get noPastCrops => 'ఇంకా గత పంటలు లేవు';

  @override
  String get weightShort => 'బరువు';

  @override
  String get oxygenShort => 'ఆక్సిజన్';

  @override
  String get pondsWithCrop => 'పంట ఉన్న చెరువులు';

  @override
  String outOfPonds(int count) {
    return 'మొత్తం $count చెరువుల్లో';
  }

  @override
  String get fedTodayMeaning => 'అన్ని చెరువుల్లో';

  @override
  String get youOweMeaning => 'డీలర్లకు, ఇతరులకు';

  @override
  String get theyOweMeaning => 'కొనుగోలుదారులు, ఇతరుల నుండి';

  @override
  String get todayHeading => 'ఈ రోజు';

  @override
  String get moneyHeading => 'డబ్బు';

  @override
  String get shrimpHeading => 'రొయ్యలు, మేత';

  @override
  String get farmHeading => 'ఫారం';

  @override
  String get appHeading => 'యాప్';

  @override
  String get language => 'భాష';

  @override
  String get goodMorning => 'శుభోదయం';

  @override
  String get goodAfternoon => 'శుభ మధ్యాహ్నం';

  @override
  String get goodEvening => 'శుభ సాయంత్రం';

  @override
  String get addYourName => 'మీ పేరు జోడించండి';

  @override
  String get noNameYet => 'ఇంకా పేరు లేదు';

  @override
  String get yourName => 'మీ పేరు';

  @override
  String get yourNameNote => 'మీ కంపెనీలోని వారు మీ నమోదులపై ఈ పేరు చూస్తారు.';

  @override
  String get profile => 'ప్రొఫైల్';

  @override
  String get myDetails => 'నా వివరాలు';

  @override
  String get companyLabel => 'కంపెనీ';

  @override
  String get pondsYouSee => 'మీరు చూడగల చెరువులు';

  @override
  String get securityHeading => 'భద్రత';

  @override
  String get signOutAll => 'అన్ని చోట్లా సైన్ అవుట్';

  @override
  String get signOutAllNote => 'ఫోన్ పోతే ఇది వాడండి';

  @override
  String get signOutAllQuestion =>
      'ఈ ఫోన్‌తో పాటు మిగతా అన్ని ఫోన్లు, కంప్యూటర్ల నుండి సైన్ అవుట్ చేయాలా?';

  @override
  String get notifications => 'నోటిఫికేషన్లు';

  @override
  String get noNotifications => 'అంతా బాగుంది. ఇప్పుడు చూడాల్సినది ఏమీ లేదు.';

  @override
  String lateTasks(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count పనులు ఆలస్యమయ్యాయి',
      one: '1 పని ఆలస్యమైంది',
    );
    return '$_temp0';
  }

  @override
  String get view => 'చూడండి';

  @override
  String get farmManagement => 'నా చెరువులు';

  @override
  String get farmManagementNote => 'అన్ని చెరువులు, పంటలు';

  @override
  String get dailyEntryNote => 'మేత, నీరు, మరణాలు';

  @override
  String get planNote => 'మేత, నీటి పరీక్షల సమయాలు';

  @override
  String get dashboard => 'డాష్‌బోర్డ్';

  @override
  String get dashboardNote => 'ఫారం మొత్తం ఒకే పేజీలో';

  @override
  String get actionCenter => 'పనుల కేంద్రం';

  @override
  String get actionCenterNote => 'మీరు ఎక్కువగా వాడేవి';

  @override
  String get toDecide => 'నిర్ణయించాల్సినవి';

  @override
  String get pondStatus => 'చెరువుల స్థితి';

  @override
  String get pondsGood => 'బాగున్న చెరువులు';

  @override
  String get pondsIssue => 'సమస్య ఉన్న చెరువులు';

  @override
  String get waterQuality => 'నీటి నాణ్యత';

  @override
  String get lastTwoDays => 'ఈ రోజు, నిన్న';

  @override
  String get lowestOxygen => 'అతి తక్కువ ఆక్సిజన్';

  @override
  String get waterTemperature => 'నీటి ఉష్ణోగ్రత';

  @override
  String get tasksDoneToday => 'ఈ రోజు పూర్తైన పనులు';

  @override
  String get farmOverview => 'ఫారం వివరాలు';

  @override
  String get growthHeading => 'పెరుగుదల, మేత';

  @override
  String pondsNoReading(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count చెరువులకు ఇటీవలి రీడింగ్ లేదు',
      one: '1 చెరువుకు ఇటీవలి రీడింగ్ లేదు',
    );
    return '$_temp0';
  }

  @override
  String biomassFrom(int n, int total) {
    return '$total చెరువుల్లో $n నుండి బయోమాస్; మిగతావాటికి శాంప్లింగ్ కావాలి';
  }

  @override
  String moneyNote(String owe, String due) {
    return 'మీరు ఇవ్వాల్సింది $owe. మీకు రావాల్సింది $due.';
  }

  @override
  String get registers => 'రిజిస్టర్లు';

  @override
  String get regWater => 'నీటి రీడింగ్‌లు';

  @override
  String get regFeed => 'మేత రిజిస్టర్';

  @override
  String get regGrowth => 'పెరుగుదల రిజిస్టర్';

  @override
  String get regDeaths => 'మరణాల రిజిస్టర్';

  @override
  String get regMedicine => 'వాడిన మందులు, స్టాక్';

  @override
  String get regLab => 'ల్యాబ్ రిపోర్ట్‌లు';

  @override
  String get regHarvest => 'పట్టుబడులు';

  @override
  String get regCosts => 'ఖర్చులు';

  @override
  String lastEntry(String date) {
    return 'చివరి నమోదు $date';
  }

  @override
  String get allReadings => 'అన్ని రీడింగ్‌లు';

  @override
  String get allPonds => 'అన్ని చెరువులు';

  @override
  String get pastReadings => 'గత నీటి రీడింగ్‌లు';

  @override
  String get noPondHere => 'ఇప్పుడు ఈ జాబితాలో చెరువు లేదు.';

  @override
  String get pondsUnread => 'ఇటీవలి రీడింగ్ లేని చెరువులు';

  @override
  String get noTaskHere => 'ఈ జాబితాలో పని లేదు.';

  @override
  String get peopleHeading => 'పనిలో ఉన్నవారు';

  @override
  String entriesToday(int n) {
    return 'ఈ రోజు నమోదులు: $n';
  }

  @override
  String get trackFarm => 'మీ ఫారం పనితీరు చూడండి';

  @override
  String get aquaReport => 'ఆక్వాకల్చర్ నివేదిక';

  @override
  String get monthReport => 'నెలవారీ నివేదిక';

  @override
  String get monthBefore => 'ముందు నెల';

  @override
  String get monthAfter => 'తర్వాత నెల';

  @override
  String get supportSettings => 'సహాయం, సెట్టింగ్‌లు';

  @override
  String get resources => 'సమాచారం';

  @override
  String get raiseIssue => 'సమస్య తెలపండి';

  @override
  String get raiseIssueNote =>
      'సమస్య ఏమిటో రాయండి. మీ మాటలతో వాట్సాప్ తెరుచుకుంటుంది, ఎవరికి పంపాలో మీరే ఎంచుకోండి.';

  @override
  String get issueLabel => 'సమస్య ఏమిటి?';

  @override
  String get issueEmpty => 'ముందు కొన్ని మాటలు రాయండి';

  @override
  String get sendWhatsapp => 'వాట్సాప్‌లో పంపండి';

  @override
  String get howTo => 'యాప్ ఎలా వాడాలి';

  @override
  String get safeWater => 'సురక్షిత నీరు';

  @override
  String atLeast(String n) {
    return '$n లేదా ఎక్కువ';
  }

  @override
  String atMost(String n) {
    return '$n లేదా తక్కువ';
  }

  @override
  String get helpEntry => 'మేత, నీటి వివరాలు ఎలా నమోదు చేయాలి?';

  @override
  String get helpEntryAnswer =>
      'చెరువులు తెరిచి మీ చెరువును నొక్కండి, తర్వాత “రోజువారీ నమోదు చేయండి” నొక్కండి. తెలిసినవి నింపి సేవ్ చేయండి. ఖాళీ పెట్టెలు వదిలేస్తారు.';

  @override
  String get helpOffline => 'నెట్‌వర్క్ లేకపోతే?';

  @override
  String get helpOfflineAnswer =>
      'పని కొనసాగించండి. నమోదులు ఫోన్‌లో సేవ్ అయి, నెట్‌వర్క్ వచ్చినప్పుడు వెళ్తాయి. ఇంకా పంపాల్సినవి కింది గీతలో కనిపిస్తాయి.';

  @override
  String get helpRed => 'ఎరుపు అంటే ఏమిటి?';

  @override
  String get helpRedAnswer =>
      'రీడింగ్ మీ ఫారం సురక్షిత పరిధి బయట ఉంది, లేదా ఏదో నిర్ణయించాలి. ఎందుకో చూడడానికి దాన్ని నొక్కండి.';

  @override
  String get helpMistake => 'నేను తప్పుగా నమోదు చేశాను';

  @override
  String get helpMistakeAnswer =>
      'చెరువు తెరిచి, చరిత్రలో ఆ నమోదును కనుగొని తొలగించి, మళ్లీ నమోదు చేయండి. తొలగించలేకపోతే సూపర్‌వైజర్ లేదా మేనేజర్‌ను అడగండి.';

  @override
  String get noSample => 'నమూనా లేదు';

  @override
  String get pondVisits => 'చెరువు సందర్శనలు';

  @override
  String get planVisits => 'సందర్శనలు ప్లాన్ చేయండి';

  @override
  String get visitWhichPond => 'ఏ చెరువు?';

  @override
  String get visitYou => 'మీరు';

  @override
  String get visitReason => 'చెరువును ఎందుకు సందర్శించాలి';

  @override
  String get visitReasonHint =>
      'ఉదాహరణకు: తక్కువ ఆక్సిజన్, వ్యాధి అనుమానం, సాధారణ తనిఖీ';

  @override
  String get visitReasonNeeded => 'చెరువును ఎందుకు సందర్శించాలో రాయండి';

  @override
  String get visitPerson => 'ఎవరు వెళ్తారు';

  @override
  String get visitStart => 'మొదటి సందర్శన';

  @override
  String get visitStartPast => 'మొదటి సందర్శన ఈరోజు కంటే ముందు ఉండకూడదు';

  @override
  String get visitLength => 'ఎన్ని రోజులు';

  @override
  String get visitLengthWrong => '1 నుండి 60 రోజులు రాయండి';

  @override
  String get visitEvery => 'ఎంత తరచుగా';

  @override
  String get visitDaily => 'ప్రతి రోజు';

  @override
  String visitEveryDays(int n) {
    return 'ప్రతి $n రోజులకు';
  }

  @override
  String get visitAlertNote =>
      'కొత్త రీడింగ్ సురక్షిత పరిధిలో వచ్చే వరకు హెచ్చరిక ఉంటుంది.';

  @override
  String visitsPlanned(String who) {
    return 'సందర్శనలు ప్లాన్ అయ్యాయి: $who';
  }

  @override
  String visitsForYou(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: 'ఈరోజు మీకు $n చెరువు సందర్శనలు',
      one: 'ఈరోజు మీకు 1 చెరువు సందర్శన',
    );
    return '$_temp0';
  }

  @override
  String visitsToDecide(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n సందర్శన ప్లాన్‌లు ముగించాలి లేదా పొడిగించాలి',
      one: '1 సందర్శన ప్లాన్ ముగించాలి లేదా పొడిగించాలి',
    );
    return '$_temp0';
  }

  @override
  String visitBy(String who) {
    return 'వెళ్లేవారు: $who';
  }

  @override
  String get noVisits => 'సందర్శనలు ఏవీ ప్లాన్ కాలేదు.';

  @override
  String get visitsPast => 'గత సందర్శనలు';

  @override
  String get writeVisit => 'నేను గమనించినది రాయండి';

  @override
  String get visitDay => 'ఏ రోజు సందర్శన';

  @override
  String get visitFound => 'నేను గమనించినది';

  @override
  String get visitFoundHint =>
      'ఉదాహరణకు: రెండు ఏరేటర్లు ఆగి ఉన్నాయి, రొయ్యలు గట్టు దగ్గర ఉన్నాయి';

  @override
  String get visitFoundNeeded => 'మీరు గమనించినది రాయండి';

  @override
  String get visitAdvice => 'తర్వాత ఏమి చేయాలి (ఐచ్ఛికం)';

  @override
  String visitAdviceWas(String advice) {
    return 'చేయాల్సినది: $advice';
  }

  @override
  String get visitChange => 'మార్చండి';

  @override
  String get extendVisits => 'మరిన్ని రోజులు చేర్చండి';

  @override
  String extendNote(String date) {
    return 'ప్రస్తుతం చివరి సందర్శన $date న.';
  }

  @override
  String get moreDays => 'ఇంకా ఎన్ని రోజులు';

  @override
  String extendWrong(int n) {
    return '1 నుండి $n రోజులు రాయండి';
  }

  @override
  String get extendTooShort =>
      'దీనితో ఈరోజు నుండి కొత్త సందర్శన చేరదు. ఎక్కువ రోజులు రాయండి.';

  @override
  String get visitsSolved => 'సమస్య తీరింది';

  @override
  String get visitsSolvedNote =>
      'సందర్శనలు ముగించాలా? గమనించినవి చరిత్రలో ఉంటాయి.';

  @override
  String get stopVisits => 'సందర్శనలు ఆపండి';

  @override
  String get stopVisitsNote => 'ఈ సందర్శనలు ఆపాలా? ఇప్పటికే గమనించినవి ఉంటాయి.';

  @override
  String get visitsStopped => 'ఆపారు';

  @override
  String get visitsOver =>
      'అన్ని రోజులు ముగిశాయి: సమస్య తీరిందా, మరిన్ని రోజులు కావాలా?';

  @override
  String get visitDone => 'పూర్తయింది';

  @override
  String get visitToday => 'ఈరోజు';

  @override
  String get visitMissed => 'జరగలేదు';

  @override
  String get visitPlanned => 'ప్లాన్ అయింది';

  @override
  String get reasonPersonNoAccess =>
      'ఈ వ్యక్తి ఇప్పుడు ఈ చెరువులో పనిచేయడం లేదు.';

  @override
  String get reasonVisitExists =>
      'ఈ హెచ్చరికకు ఇప్పటికే సందర్శనలు ప్లాన్ అయ్యాయి.';

  @override
  String get reasonVisitDone => 'ఈ సందర్శన గురించి ఇప్పటికే మరొకరు రాశారు.';

  @override
  String get reasonVisitClosed => 'ఈ సందర్శనలు ఇప్పటికే ముగిశాయి.';
}
