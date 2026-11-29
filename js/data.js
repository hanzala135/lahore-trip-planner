/* =====================================================================
   SAMPLE DATA — NOT VERIFIED
   Line names are real Lahore services, but the stop subset, stop
   coordinates (approximate), travel speeds, frequencies and fares below
   are SAMPLE values made for this student prototype. "Sample Feeder F1/F2"
   are made-up routes. Do not use this data for real travel.
   To use real data: replace the values in this file only. No code changes needed.
   ===================================================================== */
window.TP_DATA = {
  dataNote: "SAMPLE DATA: stops, times and fares are not verified. Prototype only.",

  // speedKmh = average speed incl. stops; headwayMin = minutes between vehicles; fare = flat fare per boarding (Rs)
  lines: [
    { id: "OL", name: "Orange Line Metro Train", short: "Orange Line", mode: "Train", color: "#C2410C", speedKmh: 34, headwayMin: 8, fare: 40,
      stops: ["ALI", "THK", "WAH", "SAM", "CHB", "ANK", "GPO", "RLY", "UET", "SHG", "DGJ"] },
    { id: "MB", name: "Metro Bus (Shahdara – Gajju Matah)", short: "Metro Bus", mode: "Bus", color: "#B91C1C", speedKmh: 24, headwayMin: 5, fare: 30,
      stops: ["SHD", "AZC", "BHC", "CSC", "MAO", "ICH", "KAL", "MTN", "GJM"] },
    { id: "F1", name: "Sample Feeder F1", short: "Feeder F1", mode: "Feeder bus", color: "#1D4ED8", speedKmh: 18, headwayMin: 12, fare: 20,
      stops: ["THK", "JHR", "PUC", "KAL", "LIB"] },
    { id: "F2", name: "Sample Feeder F2", short: "Feeder F2", mode: "Feeder bus", color: "#047857", speedKmh: 18, headwayMin: 12, fare: 20,
      stops: ["ICH", "CHX", "GPO", "RLY"] }
  ],

  stops: {
    ALI: { name: "Ali Town", ur: "علی ٹاؤن", lat: 31.4630, lng: 74.2390 },
    THK: { name: "Thokar Niaz Baig", ur: "ٹھوکر نیاز بیگ", lat: 31.4720, lng: 74.2440 },
    WAH: { name: "Wahdat Road", ur: "وحدت روڈ", lat: 31.4980, lng: 74.2620 },
    SAM: { name: "Samanabad", ur: "سمن آباد", lat: 31.5340, lng: 74.2910 },
    CHB: { name: "Chauburji", ur: "چوبرجی", lat: 31.5510, lng: 74.3010 },
    ANK: { name: "Anarkali", ur: "انارکلی", lat: 31.5650, lng: 74.3100 },
    GPO: { name: "GPO", ur: "جی پی او", lat: 31.5670, lng: 74.3170 },
    RLY: { name: "Railway Station", ur: "ریلوے اسٹیشن", lat: 31.5770, lng: 74.3360 },
    UET: { name: "UET", ur: "یو ای ٹی", lat: 31.5780, lng: 74.3560 },
    SHG: { name: "Shalamar Garden", ur: "شالامار باغ", lat: 31.5850, lng: 74.3820 },
    DGJ: { name: "Dera Gujran", ur: "ڈیرہ گجراں", lat: 31.5930, lng: 74.4050 },
    SHD: { name: "Shahdara", ur: "شاہدرہ", lat: 31.6060, lng: 74.2900 },
    AZC: { name: "Azadi Chowk", ur: "آزادی چوک", lat: 31.5890, lng: 74.3070 },
    BHC: { name: "Bhatti Chowk", ur: "بھاٹی چوک", lat: 31.5800, lng: 74.3040 },
    CSC: { name: "Civil Secretariat", ur: "سول سیکرٹریٹ", lat: 31.5720, lng: 74.3080 },
    MAO: { name: "MAO College", ur: "ایم اے او کالج", lat: 31.5640, lng: 74.3060 },
    ICH: { name: "Ichhra", ur: "اچھرہ", lat: 31.5330, lng: 74.3180 },
    KAL: { name: "Kalma Chowk", ur: "کلمہ چوک", lat: 31.5050, lng: 74.3310 },
    MTN: { name: "Model Town", ur: "ماڈل ٹاؤن", lat: 31.4860, lng: 74.3270 },
    GJM: { name: "Gajju Matah", ur: "گجومتہ", lat: 31.4180, lng: 74.3710 },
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
