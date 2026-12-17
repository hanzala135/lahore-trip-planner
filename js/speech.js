/* Speech understanding for the voice features: no AI, no network.
   Works on English, Urdu script, Roman Urdu and a mix of them, for example
   "مجھے جوہر ٹاؤن سے لبرٹی مارکیٹ جانا ہے" or "Johar Town se Liberty Market jana hai".
   Place names are compared by a sound skeleton (consonants only), so "جوہر ٹاؤن" and "Johar Town" give the same key. */
(function (root) {
  "use strict";

  // Urdu letters to Latin consonant classes. Vowel letters (ا و ی ے ع ء) and h-sounds (ہ ھ ح) are dropped,
  // exactly as vowels, w, y and h are dropped from English spellings below.
  const UR = {
    "ب": "b", "پ": "p", "ت": "t", "ٹ": "t", "ط": "t", "ث": "s", "س": "s", "ص": "s", "ج": "j", "چ": "C", "خ": "X",
    "د": "d", "ڈ": "d", "ذ": "z", "ز": "z", "ض": "z", "ظ": "z", "ژ": "z", "ر": "r", "ڑ": "r", "ش": "S", "غ": "G",
    "ف": "f", "ق": "k", "ک": "k", "ك": "k", "گ": "g", "ل": "l", "م": "m", "ن": "n", "ں": "n",
    "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4", "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
    "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9"
  };
  const KEEP = /[bdfgjklmnprstzSCXG0-9]/;

  // One word (or phrase) to its skeleton, spaces removed.
  function skel(s) {
    s = String(s || "").toLowerCase().replace(/[ً-ٰٟ]/g, "");
    s = s.replace(/ph/g, "f").replace(/sh/g, "S").replace(/ch/g, "C").replace(/kh/g, "X").replace(/gh/g, "G")
      .replace(/([tdbpjkg])h/g, "$1").replace(/ck/g, "k").replace(/q/g, "k").replace(/c(?=[eiy])/g, "s").replace(/c/g, "k").replace(/x/g, "ks").replace(/v/g, "w");
    let out = "";
    for (const ch of s) {
      const m = UR[ch] || (KEEP.test(ch) ? ch : "");
      if (m && out[out.length - 1] !== m) out += m;
    }
    return out;
  }

  function lev(a, b) {
    const m = a.length, n = b.length; if (!m || !n) return Math.max(m, n);
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[n];
  }
  const sim = (a, b) => 1 - lev(a, b) / Math.max(a.length, b.length, 1);

  // Text to words: keeps Latin and Urdu letters and digits, drops punctuation (، ۔ ؟ . , ? ! - etc.).
  function words(t) {
    return String(t || "").toLowerCase()
      .replace(/[ؤ]/g, "و").replace(/[ي]/g, "ی").replace(/[ك]/g, "ک").replace(/[ة]/g, "ہ").replace(/[ه]/g, "ہ")
      .replace(/[ً-ٰٟ]/g, "")
      .replace(/[^a-z0-9؀-ۿ]+/g, " ").replace(/[،۔؟٫٬]/g, " ").trim().split(/\s+/).filter(Boolean);
  }

  /* ---------- the request: modes, intent, from and to ---------- */
  // Transport kinds people name. Values match the app's "Travel by" choice.
  const MODES = [
    { only: "train", re: /^(orange line|orange|metro train|train|اورنج لائن|اورنج|اورینج لائن|میٹرو ٹرین|ٹرین)$/ },
    { only: "metro", re: /^(metro bus|metrobus|metro|میٹرو بس|میٹروبس|میٹرو)$/ },
    { only: "bus", re: /^(speedo bus|speedo|feeder bus|feeder|e bus|ebus|سپیڈو بس|اسپیڈو بس|سپیڈو|اسپیڈو|سپیڈ|فیڈر بس|فیڈر)$/ }
  ];
  const NEAR = /^(nearest|nearby|closest|near|qareebi|qareeb|kareebi|kareeb|qareebee|قریبی|قریب|نزدیکی|نزدیک|نزدیک ترین|قریب ترین)$/;
  const FROM = /^(se|say|sey|sy|سے|from)$/;
  const TO = /^(to|ٹو|tak|tk|تک|till|until)$/;
  const HERE = /^(here|yahan|yahaan|idhar|یہاں|ادھر|my location|current location|meri location|میری لوکیشن|میرا مقام|میری جگہ|my place)$/;
  // Words that carry no place: "I want to go", "please tell me the route", in English, Roman Urdu and Urdu.
  const FILL = new Set(("please plz pls i i'm im want wanna need would like to go going get take me show tell give directions direction route routes " +
    "way the a an how can do does is are there what which where reach travel by using with on " +
    "mujhe mujhay mujhey mjhe mujh main mein me mai ko jana jaana jaana jani hai hain he h hy chahta chahti chahte chahiye hun hoon hu " +
    "kaise kaisay kese kesay kis tarah ka ki ke rasta raasta batao batain bataen bataein bata do dein dain kahan kahaan kidhar " +
    "search find look for please talash karo karen karein kariye dhoondo dhundo dhoondain dikhao dikhain " +
    "jaun jaon jaoon jaon chalna pahunchna pohanchna bus stop stand station").split(" "));
  const FILL_UR = new Set(("مجھے مجھ میں میرے میری کو جانا جانہ جانے جاؤں جاؤ ہے ہیں چاہتا چاہتی چاہتے چاہیے ہوں ہو پلیز براہ کرم " +
    "کیسے کس طرح کا کی کے روٹ راستہ رستہ راستے بتاؤ بتائیں بتا دو دیں کہاں کدھر پہنچنا چلنا بس اسٹاپ سٹاپ اسٹیشن سٹیشن اسٹینڈ " +
    "تلاش کریں کرو کرنا کیجیے کیجئے ڈھونڈیں ڈھونڈو ڈھونڈ دکھائیں دکھاؤ سرچ پتہ معلوم").split(" "));
  // "bus", "stop" and "station" only count as filler at the edges of a place, so "Railway Station" still matches.
  const EDGE_ONLY = new Set(["bus", "stop", "stand", "station", "بس", "اسٹاپ", "سٹاپ", "اسٹیشن", "سٹیشن", "اسٹینڈ"]);
  const isFill = (w) => FILL.has(w) || FILL_UR.has(w);

  function trimFill(ws) {
    let a = 0, b = ws.length;
    while (a < b && isFill(ws[a])) a++;
    while (b > a && isFill(ws[b - 1])) b--;
    // inside a place keep "station"/"stop" words, drop other filler (for example "Liberty Market jana hai" keeps "Liberty Market")
    return ws.slice(a, b).filter((w) => !isFill(w) || EDGE_ONLY.has(w));
  }

  // Finds a multi-word phrase from a list of regexes in the word list, removes it, returns what matched.
  function takePhrase(ws, test) {
    for (let len = 3; len >= 1; len--) for (let i = 0; i + len <= ws.length; i++) {
      const ph = ws.slice(i, i + len).join(" "), r = test(ph);
      if (r) { ws.splice(i, len); return { at: i, value: r }; }
    }
    return null;
  }

  function parse(text) {
    const ws = words(text);
    const out = { text: String(text || ""), from: null, to: null, only: null, nearest: false, fromHere: false };
    let m;
    while ((m = takePhrase(ws, (ph) => { const x = MODES.find((md) => md.re.test(ph)); return x && x.only; }))) {
      out.only = out.only || m.value;
      // "Orange Line se ..." means "by Orange Line", so the "se" after a transport name is not a "from"
      if (FROM.test(ws[m.at] || "") && !(ws[m.at] === "from")) ws.splice(m.at, 1);
    }
    while ((m = takePhrase(ws, (ph) => NEAR.test(ph)))) out.nearest = true;
    let here = takePhrase(ws, (ph) => HERE.test(ph));
    // split on "from/se" and "to/tak"
    let fromW = null, toW = null;
    const iFromEn = ws.indexOf("from");
    if (iFromEn >= 0) {
      const rest = ws.slice(iFromEn + 1), iTo = rest.findIndex((w) => TO.test(w));
      if (iTo >= 0) { fromW = rest.slice(0, iTo); toW = rest.slice(iTo + 1).concat(ws.slice(0, iFromEn)); }
      else { fromW = rest; toW = ws.slice(0, iFromEn); }
    } else {
      const iSe = ws.findIndex((w, i) => FROM.test(w) && i > 0);
      if (iSe >= 0) { fromW = ws.slice(0, iSe); toW = ws.slice(iSe + 1); }
      else {
        // "to" is often heard as "too", "two" or "2" ("Liberty 2 Badshahi Mosque"), but "Phase 2" stays a name
        const iTo = ws.findIndex((w, i) => w === "to" || w === "ٹو" || (i > 0 && (/^(too|two|tu)$/.test(w) || (w === "2" && !/^(phase|gate|block|sector|no|number|stop|stage)$/.test(ws[i - 1])))));
        if (iTo > 0 && trimFill(ws.slice(0, iTo)).length) { fromW = ws.slice(0, iTo); toW = ws.slice(iTo + 1); }
        else toW = ws.slice();
      }
    }
    if (toW) { const iTak = toW.findIndex((w) => TO.test(w)); if (iTak >= 0) toW = toW.slice(0, iTak).concat(toW.slice(iTak + 1)); }
    const f = fromW ? trimFill(fromW) : [], t = toW ? trimFill(toW) : [];
    if (here) { if (fromW && !f.length) out.fromHere = true; else if (!fromW) out.fromHere = true; else if (!t.length) out.fromHere = true; }
    out.from = f.length ? f.join(" ") : null;
    out.to = t.length ? t.join(" ") : null;
    if (out.nearest) { out.to = null; out.from = null; }
    return out;
  }

  /* ---------- place matching ---------- */
  // places: [{ label, keys: [names, Urdu names, aliases] }]. Builds an index once.
  // Common words that do not name a place on their own.
  const COMMON = new Set("lahore chowk road town market gate block phase colony park bazaar bazar no sector main link new old city mall stop station bus pura pur abad nagar mor more".split(" ").concat(
    "لاہور چوک روڈ ٹاؤن ٹاون مارکیٹ گیٹ بلاک فیز کالونی پارک بازار نمبر مین لنک نیا پرانا شہر مال پورہ پور آباد نگر موڑ".split(" ")));
  function index(places) {
    const idx = [];
    places.forEach((p, pi) => {
      const seen = new Map();
      const add = (ws, w) => {
        const text = ws.join(" "), sk = skel(text);
        if (text.length < 3) return;
        // the same words can come from a full name and an alias ("liberty"): keep the stronger one
        const had = seen.get(text); if (had) { had.w = Math.max(had.w, w); return; }
        const e = { pi, sk, w, text }; seen.set(text, e); idx.push(e);
      };
      p.keys.forEach((k) => {
        if (!k) return;
        const ws = words(k).filter((x) => !EDGE_ONLY.has(x)); if (!ws.length) return;
        add(ws, 1);
        // "G-4 Johar Town" can be found by "Johar Town", and "Thokar Niaz Baig" by "Thokar", at a small penalty
        for (let i = 1; i + 2 <= ws.length; i++) add(ws.slice(i), 0.92);
        for (let j = ws.length - 1; j >= 2; j--) add(ws.slice(0, j), 0.9);
        if (ws.length > 1) ws.forEach((x) => { if (x.length >= 4 && !COMMON.has(x) && !/^\d/.test(x)) add([x], 0.85); });
      });
    });
    // how many different places share each sound skeleton ("Ali Town" and "Walton" both give "ltn")
    const owners = new Map();
    idx.forEach((e) => { const o = owners.get(e.sk) || new Set(); o.add(e.pi); owners.set(e.sk, o); });
    idx.forEach((e) => (e.amb = owners.get(e.sk).size));
    return { places, idx };
  }

  // Best place for a phrase. Tries every run of 1 to 5 words, so extra words around the name do no harm.
  // Same spelling scores 1. Same sound skeleton across scripts ("جوہر ٹاؤن" = "Johar Town") scores 0.97.
  // Near spellings score by edit distance, but only for skeletons of 4 or more letters (short ones collide too easily).
  function match(ix, phrase) { const b = best(ix, phrase); return b && b.score >= 0.68 ? b.place : null; }
  function best(ix, phrase) {
    const ws = words(phrase).filter((w) => !EDGE_ONLY.has(w)); if (!ws.length) return null;
    let best = null;
    for (let i = 0; i < ws.length; i++) for (let j = i + 1; j <= Math.min(ws.length, i + 5); j++) {
      const span = ws.slice(i, j), txt = span.join(" "), sk = skel(txt);
      const cover = span.length / ws.length;
      ix.idx.forEach((e) => {
        // a part of a name (like "Iqbal" from "Iqbal Park") must cover most of what was said,
        // so "Allama Iqbal Airport" does not become Iqbal Park
        if (e.w < 1 && cover < 0.5) return;
        let s;
        if (e.text === txt) s = 1;
        else if (e.sk === sk && (sk.length >= 4 || (sk.length === 3 && cover === 1 && e.w === 1 && e.amb === 1))) s = 0.97;
        else if (sk.length >= 5 && e.sk.length >= 5) {
          // near spelling: whole name close, and word by word close too, so "Iqbal Town" does not become "Jubilee Town"
          s = sim(sk, e.sk); if (s < 0.8) return;
          const ew = e.text.split(" ");
          if (ew.length === span.length) { if (!span.every((w, k) => w === ew[k] || sim(skel(w), skel(ew[k])) >= 0.8)) return; }
          else if (s < 0.9) return;
          s *= 0.96;
        }
        else return;
        s = s * e.w * (0.8 + 0.2 * cover);
        if (!best || s > best.score + 1e-9) best = { place: ix.places[e.pi], score: s };
      });
    }
    return best;
  }
  // Two places said without "to" between them ("Liberty Badshahi Mosque", or "to" not heard):
  // split the words where both halves are clearly places, and only if that fits better than one place.
  function split(ix, phrase) {
    const ws = words(phrase); if (ws.length < 2) return null;
    const whole = best(ix, phrase);
    let out = null;
    for (let k = 1; k < ws.length; k++) {
      const a = best(ix, ws.slice(0, k).join(" ")), b = best(ix, ws.slice(k).join(" "));
      if (!a || !b || a.place === b.place || a.score < 0.85 || b.score < 0.85) continue;
      const sc = (a.score + b.score) / 2;
      if (!out || sc > out.score) out = { from: a.place, to: b.place, score: sc };
    }
    return out && (!whole || out.score > whole.score + 0.01) ? out : null;
  }

  // A looser guess for names said or heard badly ("bad shy mosque", "minaret pakistan", "badshai masjit").
  // Compares sound skeletons of the whole phrase, of each run of words, and of the start of a name.
  // Only used after the normal match and the address search found nothing; the app always asks "Did you mean …?" first.
  const isSub = (a, b) => { let j = 0; for (const ch of b) if (ch === a[j]) j++; return j === a.length; };
  function suggest(ix, phrase, min) {
    const ws = words(phrase).filter((w) => !EDGE_ONLY.has(w) && !isFill(w)); if (!ws.length) return null;
    let best = null;
    for (let i = 0; i < ws.length; i++) for (let j = i + 1; j <= Math.min(ws.length, i + 5); j++) {
      const span = ws.slice(i, j), sk = skel(span.join(" ")), cover = span.length / ws.length;
      if (sk.length < 3) continue;
      ix.idx.forEach((e) => {
        if (e.sk.length < 3 || (e.w < 1 && cover < 0.5)) return;
        let s = sim(sk, e.sk);
        // "badshahi" said for "Badshahi Mosque": the start of a name counts
        if (sk.length >= 4 && e.sk.startsWith(sk)) s = Math.max(s, 0.6 + 0.3 * sk.length / e.sk.length);
        // letters dropped by a fast speaker or the recogniser ("bashimos" for "Badshahi Mosque"): same first sound,
        // and every sound said is found in order in the name
        else if (sk.length >= 4 && sk[0] === e.sk[0] && sk.length >= 0.6 * e.sk.length && isSub(sk, e.sk)) s = Math.max(s, 0.7 + 0.2 * sk.length / e.sk.length);
        s = s * (e.w === 1 ? 1 : 0.95) * (0.75 + 0.25 * cover) - (e.amb > 1 ? 0.05 : 0);
        if (!best || s > best.score + 1e-9) best = { place: ix.places[e.pi], score: s };
      });
    }
    return best && best.score >= (min || 0.72) ? best.place : null;
  }

  /* ---------- yes / no and route commands ---------- */
  function answer(t) {
    const w = words(t).join(" ");
    if (/^(yes|yeah|yep|ok|okay|go|search|haan|han|haa|ji|jee|ji haan|theek|theek hai|thik hai|chalo|ہاں|جی|جی ہاں|ٹھیک|ٹھیک ہے|چلو|اوکے|یس)( .*)?$/.test(w)) return "yes";
    // "find the route" / "راستہ تلاش کریں" also means yes, search
    if (/^((rasta |raasta |route |راستہ |رستہ |روٹ )?(search|find|talash|تلاش|ڈھونڈیں|ڈھونڈو|سرچ)( .*)?)$/.test(w)) return "yes";
    if (/^(no|nope|nahi|nahin|nai|na|نہیں|نہ|نا)( .*)?$/.test(w)) return "no";
    return null;
  }
  function command(t) {
    const w = words(t).join(" ");
    if (/^(next|another|other|agla|doosra|dusra|اگلا|دوسرا)/.test(w)) return "next";
    if (/^(repeat|again|say again|dobara|phir se|دوبارہ|پھر)/.test(w)) return "repeat";
    if (/^(save|mehfooz|محفوظ|سیو)/.test(w)) return "save";
    if (/^(new|start over|naya|نیا|نئی)/.test(w)) return "new";
    if (/^(stop|close|cancel|exit|band|bas|بند|بس کرو|بس)$/.test(w) || /^(band karo|بند کرو)/.test(w)) return "stop";
    return null;
  }

  root.TP_SPEECH = { skel, words, parse, index, match, split, suggest, answer, command, sim };
})(typeof window !== "undefined" ? window : globalThis);
