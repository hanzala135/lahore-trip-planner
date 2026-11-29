/* =====================================================================
   DATA SOURCES AND HONESTY NOTE
   REAL (from public sources, checked 29 Nov 2026):
     - Orange Line: 26 station names and order; distance-based fare Rs 25–45
       (Rs 25 up to 4 km, 30 up to 8, 35 up to 12, 40 up to 16, 45 beyond);
       hours 06:15–22:00. Source: en.wikipedia.org/wiki/Orange_Line_(Lahore_Metro)
       (the fare text there is marked "citation needed").
     - Metro Bus: 27 station names and order (graana.com Metro Bus guide);
       flat fare Rs 30; hours 06:00–22:00 (en.wikipedia.org/wiki/Lahore_Metrobus).
   APPROXIMATE / SAMPLE (NOT verified):
     - Station coordinates are approximate (estimated, not surveyed).
     - Speeds and waiting times are estimates (Metro Bus avg speed 26 km/h from Wikipedia).
     - Feeder F1 and F2 are MADE-UP sample routes and stops.
     - Landmark locations are approximate.
   To change data: edit this file only. No code changes needed.
   ===================================================================== */
window.TP_DATA = {
  dataNote: "Station names and fares from public sources; map positions and times are estimates; Feeder F1/F2 are samples. Prototype only.",

  // speedKmh = average speed incl. stops (estimate); headwayMin = minutes between vehicles (estimate);
  // fare = flat fare per boarding (Rs), or fareByKm = [[up to km, Rs], ...] for distance-based fares
  lines: [
    { id: "OL", name: "Orange Line Metro Train", short: "Orange Line", mode: "Train", color: "#C2410C", speedKmh: 34, headwayMin: 8, fare: 35,
      fareByKm: [[4, 25], [8, 30], [12, 35], [16, 40], [999, 45]], hours: "06:15–22:00",
      stops: ["ALI", "THK", "CNV", "HNJ", "WAH", "AWN", "SBZ", "KEN", "SLD", "BND", "SAM", "GSR", "CHB", "ANK", "GPO", "LKS", "RLY", "SLT", "UET", "BGP", "SHG", "PKM", "MBT", "SLP", "ISP", "DGJ"] },
    { id: "MB", name: "Metro Bus (Shahdara – Gajjumata)", short: "Metro Bus", mode: "Bus", color: "#B91C1C", speedKmh: 26, headwayMin: 5, fare: 30, hours: "06:00–22:00",
      stops: ["SHD", "NZC", "TMB", "AZC", "BHC", "KCH", "CSC", "MAO", "JNZ", "QRT", "SHM", "ICH", "CNL", "GDS", "KAL", "MTN", "NSB", "ITH", "QNC", "GZC", "CAS", "KMH", "ATS", "NSC", "YHB", "DLK", "GJM"] },
    { id: "F1", name: "Sample Feeder F1", short: "Feeder F1", mode: "Feeder bus", color: "#1D4ED8", speedKmh: 18, headwayMin: 12, fare: 20,
      stops: ["THK", "JHR", "PUC", "KAL", "LIB"] },
    { id: "F2", name: "Sample Feeder F2", short: "Feeder F2", mode: "Feeder bus", color: "#047857", speedKmh: 18, headwayMin: 12, fare: 20,
      stops: ["ICH", "CHX", "GPO", "RLY"] }
  ],

  stops: {
    // Orange Line (26 stations, real names and order)
    ALI: { name: "Ali Town", ur: "علی ٹاؤن", lat: 31.4625, lng: 74.2380 },
    THK: { name: "Thokar Niaz Baig", ur: "ٹھوکر نیاز بیگ", lat: 31.4710, lng: 74.2425 },
    CNV: { name: "Canal View", ur: "کینال ویو", lat: 31.4800, lng: 74.2470 },
    HNJ: { name: "Hanjarwal", ur: "ہنجروال", lat: 31.4880, lng: 74.2530 },
    WAH: { name: "Wahdat Road", ur: "وحدت روڈ", lat: 31.4960, lng: 74.2600 },
    AWN: { name: "Awan Road", ur: "اعوان روڈ", lat: 31.5030, lng: 74.2650 },
    SBZ: { name: "Sabzazar", ur: "سبزہ زار", lat: 31.5110, lng: 74.2700 },
    KEN: { name: "Khatam-e-Nabuwat", ur: "ختم نبوت", lat: 31.5180, lng: 74.2750 },
    SLD: { name: "Salahudin Road", ur: "صلاح الدین روڈ", lat: 31.5250, lng: 74.2800 },
    BND: { name: "Bund Road", ur: "بند روڈ", lat: 31.5300, lng: 74.2850 },
    SAM: { name: "Samanabad", ur: "سمن آباد", lat: 31.5370, lng: 74.2900 },
    GSR: { name: "Gulshan-e-Ravi", ur: "گلشن راوی", lat: 31.5440, lng: 74.2950 },
    CHB: { name: "Chauburji", ur: "چوبرجی", lat: 31.5510, lng: 74.3010 },
    ANK: { name: "Anarkali", ur: "انارکلی", lat: 31.5640, lng: 74.3090 },
    GPO: { name: "GPO", ur: "جی پی او", lat: 31.5680, lng: 74.3160 },
    LKS: { name: "Lakshmi Chowk", ur: "لکشمی چوک", lat: 31.5700, lng: 74.3250 },
    RLY: { name: "Railway Station", ur: "ریلوے اسٹیشن", lat: 31.5770, lng: 74.3360 },
    SLT: { name: "Sultanpura", ur: "سلطان پورہ", lat: 31.5790, lng: 74.3450 },
    UET: { name: "UET", ur: "یو ای ٹی", lat: 31.5790, lng: 74.3560 },
    BGP: { name: "Baghbanpura", ur: "باغبانپورہ", lat: 31.5820, lng: 74.3680 },
    SHG: { name: "Shalamar Gardens", ur: "شالامار باغ", lat: 31.5850, lng: 74.3800 },
    PKM: { name: "Pakistan Mint", ur: "پاکستان منٹ", lat: 31.5880, lng: 74.3880 },
    MBT: { name: "Mahmood Booti", ur: "محمود بوٹی", lat: 31.5900, lng: 74.3950 },
    SLP: { name: "Salamatpura", ur: "سلامت پورہ", lat: 31.5920, lng: 74.4010 },
    ISP: { name: "Islam Park", ur: "اسلام پارک", lat: 31.5935, lng: 74.4060 },
    DGJ: { name: "Dera Gujran", ur: "ڈیرہ گجراں", lat: 31.5950, lng: 74.4110 },
    // Metro Bus (27 stations, real names and order)
    SHD: { name: "Shahdara", ur: "شاہدرہ", lat: 31.6170, lng: 74.2870 },
    NZC: { name: "Niazi Chowk", ur: "نیازی چوک", lat: 31.6000, lng: 74.3000 },
    TMB: { name: "Timber Market", ur: "ٹمبر مارکیٹ", lat: 31.5940, lng: 74.3040 },
    AZC: { name: "Azadi Chowk", ur: "آزادی چوک", lat: 31.5890, lng: 74.3070 },
    BHC: { name: "Bhatti Chowk", ur: "بھاٹی چوک", lat: 31.5800, lng: 74.3040 },
    KCH: { name: "Katcheri", ur: "کچہری", lat: 31.5760, lng: 74.3060 },
    CSC: { name: "Civil Secretariat", ur: "سول سیکرٹریٹ", lat: 31.5720, lng: 74.3080 },
    MAO: { name: "MAO College", ur: "ایم اے او کالج", lat: 31.5640, lng: 74.3060 },
    JNZ: { name: "Janaza Gah", ur: "جنازہ گاہ", lat: 31.5580, lng: 74.3080 },
    QRT: { name: "Qartaba Chowk", ur: "قرطبہ چوک", lat: 31.5510, lng: 74.3110 },
    SHM: { name: "Shama", ur: "شمع", lat: 31.5420, lng: 74.3150 },
    ICH: { name: "Ichhra", ur: "اچھرہ", lat: 31.5330, lng: 74.3180 },
    CNL: { name: "Canal", ur: "کینال", lat: 31.5230, lng: 74.3230 },
    GDS: { name: "Gaddafi Stadium", ur: "قذافی اسٹیڈیم", lat: 31.5140, lng: 74.3270 },
    KAL: { name: "Kalma Chowk", ur: "کلمہ چوک", lat: 31.5050, lng: 74.3310 },
    MTN: { name: "Model Town", ur: "ماڈل ٹاؤن", lat: 31.4860, lng: 74.3290 },
    NSB: { name: "Naseerabad", ur: "نصیر آباد", lat: 31.4780, lng: 74.3320 },
    ITH: { name: "Ittefaq Hospital", ur: "اتفاق ہسپتال", lat: 31.4710, lng: 74.3360 },
    QNC: { name: "Qainchi", ur: "قینچی", lat: 31.4630, lng: 74.3400 },
    GZC: { name: "Ghazi Chowk", ur: "غازی چوک", lat: 31.4560, lng: 74.3440 },
    CAS: { name: "Chungi Amar Sidhu", ur: "چونگی امر سدھو", lat: 31.4490, lng: 74.3490 },
    KMH: { name: "Kamahan", ur: "کماہاں", lat: 31.4420, lng: 74.3540 },
    ATS: { name: "Attari Saroba", ur: "اٹاری سروبہ", lat: 31.4360, lng: 74.3580 },
    NSC: { name: "Nishtar Colony", ur: "نشتر کالونی", lat: 31.4300, lng: 74.3620 },
    YHB: { name: "Youhannabad", ur: "یوحنا آباد", lat: 31.4250, lng: 74.3660 },
    DLK: { name: "Dulu Khurd", ur: "ڈولو خورد", lat: 31.4210, lng: 74.3690 },
    GJM: { name: "Gajjumata", ur: "گجومتہ", lat: 31.4160, lng: 74.3720 },
    // Sample feeder stops (made up)
    JHR: { name: "Johar Town", ur: "جوہر ٹاؤن", lat: 31.4685, lng: 74.2720 },
    PUC: { name: "Punjab University", ur: "پنجاب یونیورسٹی", lat: 31.4960, lng: 74.3010 },
    LIB: { name: "Liberty Chowk", ur: "لبرٹی چوک", lat: 31.5100, lng: 74.3440 },
    CHX: { name: "Charing Cross", ur: "چیئرنگ کراس", lat: 31.5600, lng: 74.3270 }
  },

  // Approximate landmark locations (sample). aliases help search and voice matching.
  landmarks: [
    { id: "L1", name: "Badshahi Mosque", ur: "بادشاہی مسجد", lat: 31.5880, lng: 74.3100, aliases: ["badshahi masjid", "shahi masjid"] },
    { id: "L2", name: "Lahore Fort", ur: "شاہی قلعہ", lat: 31.5880, lng: 74.3150, aliases: ["shahi qila", "qila"] },
    { id: "L3", name: "Minar-e-Pakistan", ur: "مینار پاکستان", lat: 31.5925, lng: 74.3095, aliases: ["minar e pakistan", "iqbal park", "minar"] },
    { id: "L4", name: "Data Darbar", ur: "داتا دربار", lat: 31.5790, lng: 74.3050, aliases: ["data sahib"] },
    { id: "L5", name: "Lahore Museum", ur: "لاہور عجائب گھر", lat: 31.5680, lng: 74.3080, aliases: ["museum", "ajaib ghar"] },
    { id: "L6", name: "Anarkali Bazaar", ur: "انارکلی بازار", lat: 31.5660, lng: 74.3120, aliases: ["anarkali"] },
    { id: "L7", name: "Shalimar Gardens", ur: "شالامار باغ", lat: 31.5860, lng: 74.3820, aliases: ["shalamar", "shalimar bagh"] },
    { id: "L8", name: "UET Lahore", ur: "یو ای ٹی لاہور", lat: 31.5790, lng: 74.3550, aliases: ["engineering university", "uet"] },
    { id: "L9", name: "Liberty Market", ur: "لبرٹی مارکیٹ", lat: 31.5110, lng: 74.3450, aliases: ["liberty"] },
    { id: "L10", name: "Gaddafi Stadium", ur: "قذافی اسٹیڈیم", lat: 31.5130, lng: 74.3330, aliases: ["qaddafi stadium", "cricket stadium"] },
    { id: "L11", name: "Punjab University (New Campus)", ur: "پنجاب یونیورسٹی", lat: 31.4935, lng: 74.2990, aliases: ["pu", "punjab university", "jamia punjab"] },
    { id: "L12", name: "Model Town Park", ur: "ماڈل ٹاؤن پارک", lat: 31.4840, lng: 74.3250, aliases: ["model town"] },
    { id: "L13", name: "Lahore Railway Station", ur: "لاہور ریلوے اسٹیشن", lat: 31.5780, lng: 74.3370, aliases: ["railway station", "station"] },
    { id: "L14", name: "Emporium Mall", ur: "ایمپوریم مال", lat: 31.4670, lng: 74.2660, aliases: ["emporium", "johar town mall"] },
    { id: "L15", name: "Ichhra Bazaar", ur: "اچھرہ بازار", lat: 31.5320, lng: 74.3190, aliases: ["ichra"] },
    { id: "L16", name: "Chauburji Monument", ur: "چوبرجی", lat: 31.5515, lng: 74.3010, aliases: ["chauburji"] }
  ],

  // Sample service alerts. type "stop" closes a stop for all lines; type "line" suspends a whole line.
  // activeByDefault can be switched in the Alerts screen (demo only).
  alerts: [
    { id: "A1", type: "stop", target: "ANK", activeByDefault: true, severity: "warning",
      title: "Anarkali station closed (Orange Line)",
      text: "SAMPLE ALERT for demonstration: Orange Line trains do not stop at Anarkali. Routes avoid this station." },
    { id: "A2", type: "line", target: "F2", activeByDefault: false, severity: "warning",
      title: "Feeder F2 suspended",
      text: "SAMPLE ALERT for demonstration: Sample Feeder F2 is not running. Routes avoid this line." }
  ],

  // Routing settings (sample assumptions)
  settings: { walkSpeedMPerMin: 75, walkDetourFactor: 1.25, maxAccessWalkM: 2000, maxTransferWalkM: 600, dwellMinPerStop: 0.5 }
};
