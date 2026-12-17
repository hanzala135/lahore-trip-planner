/* Lahore Trip Planner: UI layer. Screens and transitions follow the STNs (Design_Flows_STN.md). */
(function () {
  "use strict";
  const D = window.TP_DATA, R = window.TP_ROUTER;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = {
    get: (k, d) => { try { const v = localStorage.getItem("tp_" + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: (k, v) => { try { localStorage.setItem("tp_" + k, JSON.stringify(v)); } catch (e) {} }
  };
  const fmtMin = (m) => { m = Math.max(1, Math.round(m)); return m < 60 ? m + " min" : Math.floor(m / 60) + " h " + (m % 60) + " min"; };
  const fmtDist = (m) => (m < 1000 ? Math.round(m / 10) * 10 + " m" : (m / 1000).toFixed(1) + " km");
  const fmtClock = (d) => d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const PREF_LABEL = { fastest: "Fastest", cheapest: "Cheapest", fewest: "Fewest changes" };
  const ONLY_LABEL = { any: "Best mix", train: "Orange Line only", metro: "Metro Bus only", bus: "Speedo & e-bus only" };
  const GROUP_NAME = { train: "Orange Line", metro: "Metro Bus", bus: "Speedo/e-bus" };
  const ONLYS = ["any", "train", "metro", "bus"];
  const onlyNow = () => { const r = $('input[name="only"]:checked'); return r ? r.value : "any"; };
  const inLahore = (p) => p.lat >= 31.30 && p.lat <= 31.75 && p.lng >= 74.10 && p.lng <= 74.60;
  const isMobile = () => window.matchMedia("(max-width: 900px)").matches;
  const ICON = {
    mic: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    locate: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    fit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
  };

  /* ---------- state ---------- */
  const S = {
    sel: { from: null, to: null }, lastField: "from",
    savedPlaces: store.get("places", []), savedCards: store.get("cards", []),
    activeAlerts: new Set(store.get("alerts", D.alerts.filter((a) => a.activeByDefault).map((a) => a.id))),
    textSize: store.get("textSize", 1), hc: store.get("hc", false), speak: store.get("speak", true),
    voiceLang: store.get("voiceLang", /^ur/i.test(navigator.language || "") ? "ur" : "en"),
    plan: null, detail: null, activeOpt: 0,
    filters: { lines: new Set(D.lines.map((l) => l.id)), stations: true, landmarks: true }, sheetOpen: true
  };

  /* ---------- places + search ---------- */
  const linesAt = (sid) => D.lines.filter((l) => l.stops.includes(sid));
  const lineNamesAt = (sid) => linesAt(sid).map((l) => l.short);
  const stopLabel = (sid) => { const s = D.stops[sid]; return s ? s.name + (s.type === "stop" ? " stop" : " station") : String(sid); };
  const FEEDERS = D.lines.filter((l) => l.mode === "Feeder bus");
  const PLACES = D.landmarks.map((l) => ({ id: l.id, label: l.name, ur: l.ur, lat: l.lat, lng: l.lng, kind: "Landmark", keys: [l.name, l.ur].concat(l.aliases || []) }))
    .concat(Object.entries(D.stops).map(([id, s]) => ({ id, label: stopLabel(id), ur: s.ur, lat: s.lat, lng: s.lng, kind: lineNamesAt(id).join(", "),
      keys: [s.name, stopLabel(id), s.ur].concat(s.aliases || [], (s.aliases || []).map((a) => a + (s.type === "stop" ? " stop" : " station")), linesAt(id).flatMap((l) => [l.short, l.name])) })));
  const norm = (t) => String(t || "").toLowerCase().replace(/[-_.,()]/g, " ").replace(/\s+/g, " ").trim();
  function search(q) {
    q = norm(q); if (!q) return [];
    const out = [];
    PLACES.forEach((p) => {
      let best = 0;
      p.keys.forEach((k) => { const n = norm(k); if (n.startsWith(q)) best = Math.max(best, 3); else if (n.split(" ").some((w) => w.startsWith(q))) best = Math.max(best, 2); else if (n.includes(q)) best = Math.max(best, 1); });
      if (best) out.push([best, p]);
    });
    return out.sort((a, b) => b[0] - a[0] || a[1].label.localeCompare(b[1].label)).slice(0, 7).map((x) => x[1]);
  }
  /* ---------- backend API (falls back to in-browser routing) ---------- */
  const API = { on: false };
  async function apiGet(path, opts) {
    busyOn();
    try {
      let r;
      try { r = await fetch(path, opts); }
      catch (e) { if (e.name === "AbortError") throw e; throw new Error(navigator.onLine ? "The server did not respond" : "No internet connection"); }
      let j = {}; try { j = await r.json(); } catch (e) {}
      if (!r.ok) throw new Error(j.error || (r.status >= 500 ? "The server had a problem (" + r.status + ")" : "Request failed (" + r.status + ")"));
      return j;
    } finally { busyOff(); }
  }
  async function detectApi() {
    if (!location.protocol.startsWith("http")) return;
    try { const c = new AbortController(); const t = setTimeout(() => c.abort(), 2500); const j = await apiGet("api/health", { signal: c.signal }); clearTimeout(t); API.on = j.ok === true; API.stt = j.stt === true; }
    catch (e) { API.on = false; }
  }

  /* ---------- toast ---------- */
  let toastTimer;
  function toast(msg, undo) {
    const el = $("#toast");
    el.innerHTML = `<span>${esc(msg)}</span>` + (undo ? `<button type="button">Undo</button>` : "");
    el.hidden = false; clearTimeout(toastTimer);
    if (undo) $("button", el).onclick = () => { undo(); el.hidden = true; clearTimeout(toastTimer); };
    toastTimer = setTimeout(() => (el.hidden = true), 5000);
  }

  /* ---------- settings ---------- */
  const SIZES = ["", "Normal", "Large", "Extra large"];
  function applySettings() {
    const h = document.documentElement;
    h.classList.remove("t2", "t3"); if (S.textSize > 1) h.classList.add("t" + S.textSize);
    h.classList.toggle("hc", S.hc);
    $("#btnContrast").setAttribute("aria-pressed", String(S.hc));
    $("#textSizeVal").textContent = SIZES[S.textSize];
    $("#btnText").setAttribute("aria-label", "Text size: " + SIZES[S.textSize] + ". Press to change.");
    $("#btnSpeakReplies").setAttribute("aria-pressed", String(S.speak));
  }
  /* theme: System / Light / Dark (dark = charcoal greys) */
  const darkMq = window.matchMedia("(prefers-color-scheme: dark)");
  /* one toggle: Light or Dark. Until the user chooses, follow the device setting. */
  let themePref = store.get("theme", null); if (themePref === "system") themePref = null;
  function applyTheme() {
    const h = document.documentElement, resolved = themePref || (darkMq.matches ? "dark" : "light");
    h.dataset.theme = resolved; h.dataset.themepref = resolved;
    const b = $("#btnTheme"); b.setAttribute("aria-pressed", String(resolved === "dark"));
    b.title = resolved === "dark" ? "Switch to light mode" : "Switch to dark mode";
    $('meta[name="theme-color"]').setAttribute("content", resolved === "dark" ? "#17201D" : "#0B4F3F");
  }
  darkMq.addEventListener ? darkMq.addEventListener("change", applyTheme) : darkMq.addListener(applyTheme);
  $("#btnTheme").onclick = () => { themePref = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; store.set("theme", themePref); applyTheme(); toast(themePref === "dark" ? "Dark mode" : "Light mode"); };
  applyTheme();

  /* thin progress bar while waiting for the network */
  let busy = 0;
  const busyOn = () => { busy++; $("#progress").hidden = false; };
  const busyOff = () => { busy = Math.max(0, busy - 1); if (!busy) $("#progress").hidden = true; };

  $("#btnText").onclick = () => { S.textSize = (S.textSize % 3) + 1; store.set("textSize", S.textSize); applySettings(); toast("Text size: " + SIZES[S.textSize]); };
  $("#btnSpeakReplies").onclick = () => { S.speak = !S.speak; store.set("speak", S.speak); applySettings(); if (!S.speak) { if (window.TP_stopSpeech) TP_stopSpeech(); else if (window.speechSynthesis) speechSynthesis.cancel(); } toast(S.speak ? "Spoken replies on" : "Spoken replies off"); };
  /* accessibility menu */
  const menuBtn = $("#btnA11y"), menu = $("#a11yMenu");
  const setMenu = (open, focusBtn) => { menu.hidden = !open; menuBtn.setAttribute("aria-expanded", String(open)); if (open) $("#btnText").focus(); else if (focusBtn) menuBtn.focus(); };
  menuBtn.onclick = (e) => { e.stopPropagation(); setMenu(menu.hidden); };
  menu.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false, true); });
  document.addEventListener("click", (e) => { if (!menu.hidden && !menu.contains(e.target) && e.target !== menuBtn) setMenu(false); });
  $(".menu-link", menu).onclick = () => setMenu(false);
  $("#btnContrast").onclick = () => { S.hc = !S.hc; store.set("hc", S.hc); applySettings(); toast(S.hc ? "High contrast on" : "High contrast off"); };

  /* ---------- views (hash routing; browser Back works) ---------- */
  const MAP_VIEWS = ["plan", "results", "detail", "explore"];
  const PAGE_VIEWS = ["saved", "alerts", "help", "guide", "faq", "data", "accessibility", "privacy", "notfound"];
  const VIEWS = ["home"].concat(MAP_VIEWS, PAGE_VIEWS);
  const NAV_OF = { results: "plan", detail: "plan", guide: "help", faq: "help", data: "help", accessibility: "help", privacy: "help" };
  let firstShow = true;
  /* the one trip form moves between the homepage hero and the floating card on the map */
  function placeForm(view) {
    const form = $("#tripForm"), slot = view === "home" ? $("#heroSlot") : view === "plan" ? $("#planSlot") : null;
    if (slot && form.parentNode !== slot) slot.appendChild(form);
  }
  function renderTripBar() {
    const p = view0() === "detail" && S.detail ? S.detail : S.plan; if (!p) return;
    $("#tbFrom").textContent = p.from.label; $("#tbTo").textContent = p.to.label; $("#tbPref").textContent = (PREF_LABEL[p.pref] || "") + (p.only && p.only !== "any" ? " · " + ONLY_LABEL[p.only] : "");
  }
  const view0 = () => (location.hash.slice(1) || "home");
  function show(view) {
    const withMap = MAP_VIEWS.includes(view), isPage = PAGE_VIEWS.includes(view);
    VIEWS.forEach((v) => ($("#view-" + v).hidden = v !== view));
    $("#mapstage").hidden = !withMap; $("#pages").hidden = !isPage; $("#foot").hidden = withMap;
    document.body.dataset.view = view; document.body.classList.toggle("onmap", withMap);
    placeForm(view);
    $("#tripBar").hidden = !(view === "results" || view === "detail");
    if (!$("#tripBar").hidden) renderTripBar();
    const navKey = view === "detail" && S.detail && S.detail.cardId ? "saved" : NAV_OF[view] || view;
    $$("[data-nav]").forEach((a) => (a.dataset.nav === navKey ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    const h = view === "home" ? $("#h-home") : view === "plan" ? $("#h-plan") : $("#view-" + view + " h2");
    document.title = (view === "home" ? "" : (view === "plan" ? "Plan a trip" : (h || {}).textContent) + " · ") + "Lahore Trip Planner";
    if (h && !firstShow) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
    firstShow = false;
    if (!withMap) window.scrollTo(0, 0);
    if (withMap && homeMap) setTimeout(() => { homeMap.invalidateSize(); if (view === "plan") updatePins(); }, 60);
    if (view === "plan" || view === "explore") clearRoute();
    if (view !== "results") setSheet(true);
    if (withMap) drawNetwork();
  }
  function route() {
    const h = location.hash.slice(1) || "home";
    if (h === "main") return;
    if (h.startsWith("card-")) {
      const c = S.savedCards.find((x) => x.id === h.slice(5)); if (!c) return go("saved");
      S.detail = { option: c.option, from: c.from, to: c.to, cardId: c.id, savedAt: c.savedAt, pref: c.pref }; show("detail"); renderDetail(); return;
    }
    if (h === "results" && !S.plan) return go("plan");
    if (h === "detail" && !S.detail) return go(S.plan ? "results" : "plan");
    if (h === "saved") renderSaved();
    if (h === "alerts") renderAlerts();
    if (h === "home" || h === "plan") renderPlanExtras();
    show(VIEWS.includes(h) && h !== "notfound" ? h : "notfound");
    if (h === "detail") renderDetail();
    if (h === "results" && S.plan && S.plan.result) renderResults();
  }
  const go = (h) => { if (location.hash === "#" + h) route(); else location.hash = h; };
  window.addEventListener("hashchange", route);
  /* Back / Home bar (shown on every screen except the home planner) */
  let navDepth = 0, goingBack = false;
  window.addEventListener("hashchange", () => { if (goingBack) { navDepth = Math.max(0, navDepth - 1); goingBack = false; } else navDepth++; });
  $("#navBack").onclick = () => { if (navDepth > 0) { goingBack = true; history.back(); } else go("home"); };
  $("#navHome").onclick = () => go("home");
  $("#tripEdit").onclick = $("#tripEdit2").onclick = () => go("plan");
  $("#resultsClose").onclick = () => go("plan");
  /* results drawer: expand / collapse */
  function setSheet(open) {
    S.sheetOpen = open; const v = $("#view-results"); v.classList.toggle("collapsed", !open);
    $("#sheetToggle").setAttribute("aria-expanded", String(open));
  }
  $("#sheetToggle").onclick = () => setSheet(!S.sheetOpen);
  $("#detailBack").onclick = () => { if (S.detail && S.detail.cardId) go("saved"); else go("results"); };
  $("#detailClose").onclick = () => {
    if (S.detail && S.detail.cardId) return go("saved");
    go("results"); setTimeout(() => { setSheet(false); if (S.detail) drawRoute(S.detail.option, S.detail.from, S.detail.to, true); }, 0);
  };

  /* ---------- fields ---------- */
  const F = {
    from: { input: $("#inFrom"), list: $("#listFrom"), err: $("#errFrom"), clear: $('[data-clear="from"]') },
    to: { input: $("#inTo"), list: $("#listTo"), err: $("#errTo"), clear: $('[data-clear="to"]') }
  };
  function setPlace(field, place, announce) {
    S.sel[field] = place;
    const f = F[field];
    f.input.value = place ? place.label : "";
    f.clear.hidden = !f.input.value;
    clearErr(field); closeList(field);
    if (place && announce) toast((field === "from" ? "Start: " : "Destination: ") + place.label);
    updatePins();
  }
  function clearErr(field) { F[field].err.textContent = ""; F[field].input.removeAttribute("aria-invalid"); }
  function setErr(field, msg) { F[field].err.textContent = msg; F[field].input.setAttribute("aria-invalid", "true"); }
  function closeList(field) { const f = F[field]; f.list.hidden = true; f.input.setAttribute("aria-expanded", "false"); f.input.removeAttribute("aria-activedescendant"); }

  const geoCache = new Map();
  async function geocode(q) {
    const key = norm(q); if (geoCache.has(key)) return geoCache.get(key);
    if (!navigator.onLine) throw new Error("Address search needs internet. You are offline.");
    let res = [];
    if (API.on) res = (await apiGet("api/geocode?q=" + encodeURIComponent(q))).results;
    else {
      const u = "https://nominatim.openstreetmap.org/search?" + new URLSearchParams({ q: q + ", Lahore", format: "jsonv2", limit: "5", countrycodes: "pk", bounded: "1", viewbox: "74.10,31.75,74.60,31.30" });
      let r; busyOn();
      try { r = await fetch(u, { headers: { "Accept-Language": "en" } }); } catch (e) { throw new Error("The address service could not be reached."); } finally { busyOff(); }
      if (!r.ok) throw new Error("The address service is busy (" + r.status + "). Try again in a moment.");
      res = (await r.json()).map((x) => ({ label: x.name || x.display_name.split(",")[0], address: x.display_name, lat: +x.lat, lng: +x.lon }));
    }
    res = res.filter(inLahore).map((p) => ({ label: p.label, ur: "", lat: p.lat, lng: p.lng, kind: "Address", address: p.address }));
    geoCache.set(key, res); return res;
  }

  /* ---------- pasted links and coordinates (Google Maps, OpenStreetMap, Apple Maps, plain lat,lng) ---------- */
  const LAHORE_C = { lat: 31.5204, lng: 74.3587 };
  function parseLocation(text) {
    const t = String(text || "").trim(); if (!t) return null;
    let d = t; try { d = decodeURIComponent(t); } catch (e) {}
    const num = "(-?\\d{1,3}(?:\\.\\d+)?)";
    const pats = [
      new RegExp("!3d" + num + "!4d" + num),                                  // Google place pin
      new RegExp("[?&](?:q|query|ll|sll|destination|daddr|origin|saddr|center)=(?:loc:)?" + num + "\\s*,\\s*" + num), // ?q=lat,lng
      new RegExp("@" + num + "," + num),                                        // Google map view
      new RegExp("#map=\\d+/" + num + "/" + num),                             // OpenStreetMap
      new RegExp("mlat=" + num + "&mlon=" + num),                                // OpenStreetMap marker
      new RegExp("^" + num + "\\s*[,;\\s]\\s*" + num + "$")               // plain "31.52, 74.35"
    ];
    for (const re of pats) {
      const m = d.match(re);
      if (m) {
        let lat = parseFloat(m[1]), lng = parseFloat(m[2]);
        if (Math.abs(lat) > 60 && Math.abs(lng) < 60) [lat, lng] = [lng, lat]; // pasted as lng,lat
        if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) return { error: "Those numbers are not valid coordinates." };
        return { lat, lng };
      }
    }
    if (/^(https?:\/\/)?(maps\.app\.goo\.gl|goo\.gl\/maps|g\.co\/kgs)\//i.test(t)) return { short: /^https?:/i.test(t) ? t : "https://" + t };
    if (/^https?:\/\//i.test(t)) return { error: "This link has no location in it. Open it, then copy the full map link or the coordinates." };
    return null;
  }
  function pastedPlace(loc) {
    if (!inLahore(loc)) {
      const km = Math.round(R.distM(loc, LAHORE_C) / 1000);
      return { error: `That location (${loc.lat.toFixed(4)}, ${loc.lng.toFixed(4)}) is outside Lahore, about ${km.toLocaleString()} km from the city centre. This planner only covers Lahore.` };
    }
    const n = R.nearestPlace(D, loc);
    return { place: { label: "Pasted location (near " + n.name + ")", lat: loc.lat, lng: loc.lng, kind: "Pasted", sub: loc.lat.toFixed(5) + ", " + loc.lng.toFixed(5) } };
  }
  async function resolveShort(url) {
    if (!navigator.onLine) throw new Error("Short links need internet to open. You are offline.");
    if (!API.on) throw new Error("Short links (maps.app.goo.gl) need the server. Open the link in your browser and copy the full address bar link instead.");
    const j = await apiGet("api/resolve-link?url=" + encodeURIComponent(url));
    const loc = parseLocation(j.url);
    if (!loc || loc.error || loc.short) throw new Error("The short link opened, but it does not contain a map location.");
    return loc;
  }

  Object.keys(F).forEach((field) => {
    const f = F[field]; let items = [], active = -1, geoTimer = null, geoState = "idle", geoErr = "";
    const draw = (q) => {
      let html = "", i = 0;
      const row = (p) => `<li role="option" id="${field}-opt-${i}" aria-selected="false" data-i="${i++}"${p.kind === "Pasted" ? ' class="paste"' : ""}><span><span class="nm">${esc(p.label)}</span>${p.sub ? `<span class="addr">${esc(p.sub)}</span>` : ""}${p.ur ? `<span class="ur" lang="ur" dir="rtl">${esc(p.ur)}</span>` : ""}${p.address ? `<span class="addr">${esc(p.address.split(",").slice(1, 3).join(",").trim())}</span>` : ""}</span><span class="kind">${esc(p.kind === "Address" ? "" : p.kind)}</span></li>`;
      const local = items.filter((p) => p.kind !== "Address"), addr = items.filter((p) => p.kind === "Address");
      html += local.map(row).join("");
      if (addr.length) html += `<li class="group" role="presentation">Addresses</li>` + addr.map(row).join("");
      if (geoState === "loading") html += `<li class="group" role="presentation">Searching addresses…</li>`;
      if (geoErr && geoState === "done") html += `<li class="group" role="presentation">${esc(geoErr)}</li>`;
      if (!items.length && geoState !== "loading") html = `<li class="nomatch" role="option" aria-disabled="true">No place found for “${esc(q)}”. ${geoErr ? esc(geoErr) + " " : ""}Check the spelling, try a nearby landmark, or choose on the map.</li>`;
      f.list.innerHTML = html; f.list.hidden = false; f.input.setAttribute("aria-expanded", "true"); active = -1;
    };
    const showMsg = (msg, cls) => { items = []; f.list.innerHTML = `<li class="${cls || "bad"}" role="option" aria-disabled="true">${esc(msg)}</li>`; f.list.hidden = false; f.input.setAttribute("aria-expanded", "true"); };
    const render = () => {
      const q = f.input.value; clearTimeout(geoTimer); geoErr = "";
      if (!q.trim()) { items = []; return closeList(field); }
      const loc = parseLocation(q);
      if (loc) {
        if (loc.error) return showMsg(loc.error);
        if (loc.short) {
          showMsg("Opening short link…", "group");
          resolveShort(loc.short).then((l) => {
            if (f.input.value !== q) return;
            const r = pastedPlace(l); if (r.error) return showMsg(r.error);
            items = [r.place]; geoState = "idle"; draw(q);
          }).catch((e) => { if (f.input.value === q) showMsg(e.message); });
          return;
        }
        const r = pastedPlace(loc); if (r.error) return showMsg(r.error);
        items = [r.place]; geoState = "idle"; return draw(q);
      }
      items = search(q); geoState = q.trim().length >= 3 && items.length < 4 ? "loading" : "idle"; draw(q);
      if (geoState === "loading") geoTimer = setTimeout(async () => {
        let extra = []; try { extra = await geocode(q.trim()); } catch (e) { geoErr = e.message; }
        if (f.input.value !== q) return;
        geoState = "done"; items = items.concat(extra.filter((x) => !items.some((y) => R.distM(x, y) < 80))); draw(q);
      }, 600);
    };
    const highlight = (i) => {
      $$("li[data-i]", f.list).forEach((li, j) => li.setAttribute("aria-selected", String(j === i)));
      active = i; if (i >= 0) { f.input.setAttribute("aria-activedescendant", `${field}-opt-${i}`); $(`#${field}-opt-${i}`).scrollIntoView({ block: "nearest" }); }
    };
    f.input.addEventListener("input", () => { S.sel[field] = null; f.clear.hidden = !f.input.value; clearErr(field); render(); updatePins(); });
    f.input.addEventListener("focus", () => (S.lastField = field));
    f.input.addEventListener("keydown", (e) => {
      if (f.list.hidden || !items.length) { if (e.key === "Escape") closeList(field); return; }
      if (e.key === "ArrowDown") { e.preventDefault(); highlight(Math.min(items.length - 1, active + 1)); }
      else if (e.key === "ArrowUp") { e.preventDefault(); highlight(Math.max(0, active - 1)); }
      else if (e.key === "Enter") { e.preventDefault(); setPlace(field, items[active >= 0 ? active : 0]); }
      else if (e.key === "Escape") closeList(field);
    });
    f.list.addEventListener("mousedown", (e) => { const li = e.target.closest("li[data-i]"); if (li) { e.preventDefault(); setPlace(field, items[+li.dataset.i]); } });
    f.input.addEventListener("blur", () => setTimeout(() => closeList(field), 150));
    f.clear.onclick = () => { setPlace(field, null); f.input.focus(); };
  });

  $("#btnSwap").onclick = () => {
    const a = S.sel.from, b = S.sel.to, ta = F.from.input.value, tb = F.to.input.value;
    setPlace("from", b); setPlace("to", a);
    if (!b) F.from.input.value = tb; if (!a) F.to.input.value = ta;
    toast("Start and destination swapped");
  };

  /* ---------- my location ---------- */
  function locate(field, then, onErr) {
    const fail = (f, msg) => { setErr(f, msg); if (onErr) onErr(msg); };
    if (!navigator.geolocation) return fail(field, "Your browser cannot share location. Type a place or choose on the map.");
    if (!window.isSecureContext) return fail(field, "Location only works on a secure (https) page. Type a place or choose on the map.");
    const btn = $("#btnLocate"); btn.disabled = true; btn.textContent = "Finding you…";
    navigator.geolocation.getCurrentPosition((pos) => {
      btn.disabled = false; btn.textContent = "Use my location";
      const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      if (!inLahore(p)) return fail(field, "You seem to be outside Lahore, so we cannot plan from here. Type a place or choose on the map.");
      const n = R.nearestPlace(D, p);
      setPlace(field, { label: "My location (near " + n.name + ")", lat: p.lat, lng: p.lng, kind: "My location" }, true);
      if (homeMap) homeMap.setView([p.lat, p.lng], 15);
      if (then) then();
    }, (err) => {
      btn.disabled = false; btn.textContent = "Use my location";
      fail(field, err.code === 1 ? "Location permission was blocked. Allow location for this site in your browser settings, or type a place."
        : err.code === 2 ? "Your device could not find its position (GPS or network location is off). Type a place or choose on the map."
        : "Finding your location took too long. Move to an open area and try again, or type a place.");
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  }
  $("#btnLocate").onclick = () => locate("from");

  /* ---------- saved places ---------- */
  const persistPlaces = () => store.set("places", S.savedPlaces);
  const POPULAR = ["L1", "L3", "L2", "L9", "L7", "L5"];
  function renderPopular() {
    $("#popular").innerHTML = POPULAR.map((id) => D.landmarks.find((l) => l.id === id)).filter(Boolean).map((l) => {
      const n = Object.values(D.stops).reduce((b, st) => { const d = R.distM(l, st); return d < b.d ? { name: st.name, d } : b; }, { d: Infinity });
      return `<button type="button" class="dest" data-lm="${l.id}"><span class="dest-name">${esc(l.name)}</span><span class="dest-ur" lang="ur" dir="rtl">${esc(l.ur || "")}</span><span class="dest-sub">Nearest station: ${esc(n.name)}, ${fmtDist(n.d)}</span><span class="dest-go">Plan a trip here</span></button>`;
    }).join("");
    $$("#popular .dest").forEach((b) => (b.onclick = () => {
      const l = D.landmarks.find((x) => x.id === b.dataset.lm);
      setPlace("to", { label: l.name, ur: l.ur, lat: l.lat, lng: l.lng, kind: "Landmark" }, true);
      window.scrollTo({ top: 0, behavior: "smooth" });
      if (!S.sel.from) F.from.input.focus();
    }));
    const kmOf = (l) => { let k = 0; for (let i = 1; i < l.stops.length; i++) k += R.distM(D.stops[l.stops[i - 1]], D.stops[l.stops[i]]); return k / 1000; };
    const feederStops = new Set(FEEDERS.flatMap((l) => l.stops));
    $("#lineCards").innerHTML = D.lines.filter((l) => l.mode !== "Feeder bus").map((l) => {
      const fare = l.fareByKm ? "Rs " + l.fareByKm[0][1] + "–" + l.fareByKm[l.fareByKm.length - 1][1] : "Rs " + l.fare;
      const first = D.stops[l.stops[0]].name, last = D.stops[l.stops[l.stops.length - 1]].name;
      return `<button type="button" class="linecard" data-line="${l.id}" style="--lc:${l.color}">
        <span class="lc-bar"></span><span class="lc-mode">${esc(l.mode)}</span>
        <span class="lc-name">${esc(l.short)}</span><span class="lc-ends">${esc(first)} – ${esc(last)}</span>
        <span class="lc-facts"><span><b>${l.stops.length}</b> stops</span><span><b>${kmOf(l).toFixed(0)}</b> km</span><span><b>${fare}</b></span>${l.hours ? `<span><b>${esc(l.hours)}</b></span>` : ""}</span>
        <span class="dest-go">View on map</span></button>`;
    }).join("") + (FEEDERS.length ? `<button type="button" class="linecard" data-line="feeders" style="--lc:${FEEDERS[0].color}">
        <span class="lc-bar"></span><span class="lc-mode">Feeder bus (Speedo)</span>
        <span class="lc-name">Feeder routes</span><span class="lc-ends">${esc(FEEDERS.map((l) => l.short).join(", "))}</span>
        <span class="lc-facts"><span><b>${FEEDERS.length}</b> routes</span><span><b>${feederStops.size}</b> stops</span>${FEEDERS[0].hours ? `<span><b>${esc(FEEDERS[0].hours)}</b></span>` : ""}</span>
        <span class="dest-go">View on map</span></button>` : "");
    $$("#lineCards .linecard").forEach((b) => (b.onclick = () => { S.filters.lines = new Set(b.dataset.line === "feeders" ? FEEDERS.map((l) => l.id) : [b.dataset.line]); renderFilters(); go("explore"); setTimeout(() => (b.dataset.line === "feeders" ? focusLines(FEEDERS.map((l) => l.id)) : focusLine(b.dataset.line)), 120); }));
  }
  $("#btnPasteHelp").onclick = () => { F.to.input.focus(); toast("Copy a link from Google Maps (Share, Copy link) or coordinates, then paste into Start or Destination."); };
  function renderPlanExtras() {
    const box = $("#savedChips");
    box.innerHTML = S.savedPlaces.length
      ? S.savedPlaces.map((p) => `<button type="button" class="chip" data-pid="${p.id}" title="${esc(p.place.label)}">${esc(p.name)}</button>`).join("")
      : `<span class="empty">None yet. Choose a place above, then press “start” or “destination” to save it.</span>`;
    $$(".chip", box).forEach((b) => (b.onclick = () => {
      const sp = S.savedPlaces.find((x) => x.id === b.dataset.pid);
      const field = !S.sel.from ? "from" : !S.sel.to ? "to" : S.lastField;
      setPlace(field, Object.assign({}, sp.place, { label: sp.name + " (" + sp.place.label + ")" }), true);
    }));
    renderAlertBanner();
  }
  $$("[data-saveplace]").forEach((b) => (b.onclick = () => {
    const field = b.dataset.saveplace, p = S.sel[field];
    if (!p) { setErr(field, "Choose the " + (field === "from" ? "start" : "destination") + " first, then save it."); F[field].input.focus(); return; }
    const dlg = $("#dlgSave");
    $("#savePlaceLabel").textContent = p.label; $("#saveName").value = ""; $("#saveErr").textContent = "";
    dlg.dataset.field = field; dlg.showModal(); $("#saveName").focus();
  }));
  $("#saveForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("#saveName").value.trim(), dlg = $("#dlgSave");
    if (!name) { $("#saveErr").textContent = "Please type a name, for example Home."; $("#saveName").focus(); return; }
    if (S.savedPlaces.some((p) => p.name.toLowerCase() === name.toLowerCase())) { $("#saveErr").textContent = "You already have a place called “" + name + "”. Use another name."; return; }
    const p = S.sel[dlg.dataset.field];
    const item = { id: "p" + Date.now(), name, place: { label: p.label.replace(/^.*\((.*)\)$/, "$1"), lat: p.lat, lng: p.lng, kind: p.kind } };
    S.savedPlaces.push(item); persistPlaces(); dlg.close(); renderPlanExtras();
    toast("Saved “" + name + "”", () => { S.savedPlaces = S.savedPlaces.filter((x) => x.id !== item.id); persistPlaces(); renderPlanExtras(); });
  });
  $$("dialog [data-close]").forEach((b) => (b.onclick = () => b.closest("dialog").close()));

  /* ---------- service hours (real, from the PMA operating hours page) ----------
     Each line has hours "HH:MM–HH:MM". Open or closed is worked out from the time in Lahore (Asia/Karachi),
     whatever time zone the phone is set to. Route 27 and Electro have no published hours (shown as assumed). */
  const HOURS_SRC = "https://pma.punjab.gov.pk/operating-hours";
  const lahoreMin = (d) => { const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d || new Date());
    return +p.find((x) => x.type === "hour").value * 60 + +p.find((x) => x.type === "minute").value; };
  const hm = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
  const clock12 = (t) => { const [h, m] = t.split(":").map(Number); return ((h + 11) % 12 + 1) + ":" + String(m).padStart(2, "0") + (h < 12 ? " AM" : " PM"); };
  function lineHours(l) {
    const [o, c] = String(l.hours || "").split(/[–-]/); if (!o || !c) return null;
    const now = lahoreMin(), open = now >= hm(o) && now < hm(c);
    return { open, from: clock12(o), to: clock12(c), next: open ? "closes at " + clock12(c) : "opens at " + clock12(o) + (now >= hm(c) ? " tomorrow" : "") };
  }
  // Groups shown on the Alerts page
  const HOUR_GROUPS = [
    { name: "Orange Line (train)", ids: ["OL"] },
    { name: "Metro Bus", ids: ["MB"] },
    { name: "Speedo feeder buses (15 PMA routes)", ids: D.lines.filter((l) => /^FRT/.test(l.id)).map((l) => l.id) },
    { name: "Route 27 and Electro buses", ids: ["R27", "ELC"], assumed: true }
  ];
  function renderHours() {
    const el = $("#hoursList"); if (!el) return;
    el.innerHTML = HOUR_GROUPS.map((g) => {
      const l = D.lines.find((x) => x.id === g.ids[0]); if (!l) return "";
      const h = lineHours(l); if (!h) return "";
      return `<li data-hours="${g.ids[0]}"><div><strong>${esc(g.name)}</strong><div class="svc-line"><span class="svc ${h.open ? "on" : "off"}">${h.open ? "OPEN NOW" : "CLOSED NOW"}</span> <span>Runs ${h.from} to ${h.to} every day. ${h.open ? "C" + h.next.slice(1) : "O" + h.next.slice(1)}.</span></div>
        <span class="fine">${g.assumed ? "Hours not published by the operator. Shown as the same as the PMA feeder buses." : "Source: Punjab Masstransit Authority operating hours."}</span></div></li>`;
    }).join("");
    $("#hoursNow").textContent = "Time in Lahore now: " + clock12(String(Math.floor(lahoreMin() / 60)).padStart(2, "0") + ":" + String(lahoreMin() % 60).padStart(2, "0")) + ".";
  }
  // Lines used by a route that are closed right now
  const closedNowIn = (opt) => [...new Set(opt.legs.filter((l) => l.type === "ride").map((l) => l.line))]
    .map((id) => D.lines.find((x) => x.id === id)).filter((l) => { const h = l && lineHours(l); return h && !h.open; });
  setInterval(() => { if (location.hash === "#alerts") renderHours(); renderAlertBanner(); }, 60000);

  /* ---------- alerts ---------- */
  const activeAlertList = () => D.alerts.filter((a) => S.activeAlerts.has(a.id));
  function renderAlertBanner() {
    const act = activeAlertList();
    const html = act.map((a) => `<div class="alert" role="status"><span class="alert-dot" aria-hidden="true"></span><div>${svcBadge(a, true)} <strong>${esc(a.title)}</strong> <span class="fine">Sample alert.</span> <a href="#alerts">Details</a></div></div>`).join("");
    const shut = HOUR_GROUPS.filter((g) => !g.assumed).map((g) => ({ g, h: lineHours(D.lines.find((x) => x.id === g.ids[0]) || {}) })).filter((x) => x.h && !x.h.open);
    const night = shut.length ? `<div class="alert" role="status"><span class="alert-dot" aria-hidden="true"></span><div><span class="svc off">CLOSED NOW</span> <strong>${shut.map((x) => esc(x.g.name.replace(/ \(.*\)$/, ""))).join(", ")}</strong> ${shut.length === 1 ? "is" : "are"} closed. ${esc(shut[0].h.next.replace(/^o/, "O"))}. <a href="#alerts">Hours</a></div></div>` : "";
    $("#alertBanner").innerHTML = night + html || `<div class="alert ok"><span class="alert-dot" aria-hidden="true"></span><div><strong>No active service alerts.</strong> <a href="#alerts">View all</a></div></div>`;
    $("#planAlert").innerHTML = night + html;
    const c = $("#alertCount"); c.hidden = !act.length; c.textContent = act.length; c.setAttribute("aria-label", act.length + " active");
  }
  // Service status shown with each alert: an active alert means the service is OFF, otherwise it is ON.
  const alertTimes = store.get("alertTimes", {});
  const svcWhat = (a) => a.type === "line" ? "Route " + a.target : (D.stops[a.target] || {}).name || "Station";
  const svcNow = (a, off) => a.type === "line" ? (off ? "Not running now" : "Running normally") : (off ? "Closed now. Trains do not stop here" : "Open. Trains stop as normal");
  function svcBadge(a, off) {
    return `<span class="svc ${off ? "off" : "on"}">${off ? "Service OFF" : "Service ON"}</span>`;
  }
  function svcStatus(a) {
    const alertOn = S.activeAlerts.has(a.id), t = alertTimes[a.id];
    // the line this alert is about, for its real opening hours
    const line = a.type === "line" ? D.lines.find((l) => l.id === a.target) : linesAt(a.target)[0];
    const h = line && lineHours(line), shut = h && !h.open, off = alertOn || shut;
    let txt = alertOn ? svcNow(a, true) : shut ? `Closed for the night, ${h.next}` : svcNow(a, false) + (h ? `, ${h.next}` : "");
    if (h) txt += `. Normal hours ${h.from} to ${h.to}`;
    const when = t ? ` (alert turned ${alertOn ? "on" : "off"} at ${fmtClock(new Date(t))})` : "";
    return `<div class="svc-line" data-svc="${a.id}">${svcBadge(a, off)} <span>${esc(svcWhat(a))}: ${esc(txt)}.${when}</span></div>`;
  }
  function renderAlerts() {
    renderHours();
    $("#alertsList").innerHTML = D.alerts.map((a) => `<li class="${S.activeAlerts.has(a.id) ? "" : "alert-off"}"><div><strong>${esc(a.title)}</strong>${svcStatus(a)}<span class="fine">${esc(a.text)}</span></div>
      <label class="switch"><input type="checkbox" data-aid="${a.id}" ${S.activeAlerts.has(a.id) ? "checked" : ""}> Alert active</label></li>`).join("");
    $$("#alertsList input").forEach((cb) => (cb.onchange = async () => {
      const id = cb.dataset.aid, on = cb.checked;
      if (API.on) {
        try { await apiGet("api/alerts/" + encodeURIComponent(id), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ active: on }) }); }
        catch (e) { cb.checked = !on; return toast("Could not update the alert: " + e.message); }
      }
      on ? S.activeAlerts.add(id) : S.activeAlerts.delete(id);
      store.set("alerts", Array.from(S.activeAlerts)); renderAlertBanner(); drawNetwork();
      alertTimes[id] = Date.now(); store.set("alertTimes", alertTimes);
      const a = D.alerts.find((x) => x.id === id), box = $(`[data-svc="${id}"]`);
      if (a && box) { box.outerHTML = svcStatus(a); cb.closest("li").classList.toggle("alert-off", !on); }
      S.plan = null;
      toast(on ? "Sample alert on: " + svcWhat(a) + " service is OFF" : "Sample alert off: " + svcWhat(a) + " service is ON");
    }));
  }

  /* ---------- search & results ---------- */
  function tryAutoSelect(field) {
    if (S.sel[field]) return;
    const v = F[field].input.value.trim(); if (!v) return;
    const loc = parseLocation(v);
    if (loc && !loc.error && !loc.short) { const r = pastedPlace(loc); if (r.place) return setPlace(field, r.place); return setErr(field, r.error); }
    if (loc && loc.error) return setErr(field, loc.error);
    const exact = PLACES.find((p) => p.keys.some((k) => norm(k) === norm(v)));
    if (exact) setPlace(field, exact);
  }
  $("#tripForm").addEventListener("submit", (e) => {
    e.preventDefault();
    ["from", "to"].forEach((f) => { clearErr(f); tryAutoSelect(f); });
    let bad = null;
    ["from", "to"].forEach((f) => {
      if (S.sel[f] || F[f].err.textContent) { if (!S.sel[f]) bad = bad || f; return; }
      const v = F[f].input.value.trim(), what = f === "from" ? "a starting place" : "a destination";
      setErr(f, v ? `We could not find “${v}”. Pick a place from the list, or choose on the map.` : `Choose ${what}: type and pick from the list, or choose on the map.`);
      bad = bad || f;
    });
    if (!bad && R.distM(S.sel.from, S.sel.to) < 50) { setErr("to", "Start and destination are the same place. Choose a different destination."); bad = "to"; }
    if (bad) { F[bad].input.focus(); return; }
    runSearch($('input[name="pref"]:checked').value);
  });

  function runSearch(pref, thenOpen, only) {
    only = ONLYS.includes(only) ? only : onlyNow();
    S.plan = { from: S.sel.from, to: S.sel.to, pref, only, result: null };
    go("results");
    $("#resultsList").innerHTML = `<p class="fine" aria-hidden="true">Finding routes…</p>` + `<div class="skel" aria-hidden="true"><i></i><i></i><i></i></div>`.repeat(3);
    $("#resultsLive").textContent = "Finding routes";
    $("#tripSummary").textContent = "Searching…";
    const local = () => { const t0 = performance.now(); const r = R.plan(D, S.sel.from, S.sel.to, pref, S.activeAlerts, only); r.ms = Math.round(performance.now() - t0); r.source = "browser"; return r; };
    setTimeout(async () => {
      let result;
      if (API.on && navigator.onLine) {
        const q = new URLSearchParams({ fromLat: S.sel.from.lat, fromLng: S.sel.from.lng, fromLabel: S.sel.from.label, toLat: S.sel.to.lat, toLng: S.sel.to.lng, toLabel: S.sel.to.label, pref, only });
        const ctl = new AbortController();
        const slowT = setTimeout(() => { const el = $("#resultsList"); if (el && !S.plan.result) el.insertAdjacentHTML("afterbegin", `<p class="slow" role="status">Slow connection. Still waiting for the server…</p>`); }, 4000);
        const stopT = setTimeout(() => ctl.abort(), 12000);
        try { result = await apiGet("api/route?" + q, { signal: ctl.signal }); result.ms = Math.round(result.ms * 10) / 10; }
        catch (e) {
          if (/outside Lahore|same place/i.test(e.message)) { clearTimeout(slowT); clearTimeout(stopT); go("plan"); setErr("to", e.message + ". Choose another place."); return F.to.input.focus(); }
          result = local();
          toast((e.name === "AbortError" ? "The server took too long" : e.message) + ". Route calculated on your device instead.");
        }
        clearTimeout(slowT); clearTimeout(stopT);
      } else { result = local(); if (!navigator.onLine) result.offline = true; }
      if (!S.plan) return;
      S.plan.result = result; S.activeOpt = 0;
      renderResults();
      if (S.onResult) { const f = S.onResult; S.onResult = null; f(result); }
      if (thenOpen != null && result.options[thenOpen]) openOption(thenOpen);
    }, 250);
  }

  function chainHTML(o) {
    return o.legs.map((l) => l.type === "walk" ? `<span class="pill walk">Walk ${fmtDist(l.walk)}</span>` : `<span class="pill" style="background:${l.color}">${esc(l.lineShort)}</span>`).join('<span class="sep" aria-hidden="true">›</span>');
  }
  function renderResults() {
    const P = S.plan, opts = P.result.options;
    $$('input[name="sort"]').forEach((r) => (r.checked = r.value === P.pref));
    $$('input[name="only2"]').forEach((r) => (r.checked = r.value === (P.only || "any")));
    $("#tripSummary").textContent = P.from.label + " to " + P.to.label;
    renderTripBar();
    let html = "";
    if (P.result.offline) html += `<div class="notice">You are offline. This route was calculated on your device using saved network data.</div>`;
    { const o0 = P.result.options[0], cl = o0 ? closedNowIn(o0) : [];
      if (cl.length) html += `<div class="notice" role="status"><strong>Closed now:</strong> ${cl.map((l) => esc(l.short) + " (" + esc(lineHours(l).next) + ")").join(", ")}. This route works when ${cl.length === 1 ? "it is" : "they are"} running.</div>`; }
    if (P.result.rerouted.length) html += `<div class="notice" role="status"><strong>Rerouted</strong> to avoid: ${P.result.rerouted.map(esc).join(", ")} (sample alert)</div>`;
    if (!opts.length) {
      html += `<div class="notice"><strong>No route found.</strong> We could not find a public transport route between these places${P.only && P.only !== "any" ? " using " + ONLY_LABEL[P.only].replace(" only", "") + " alone. Try “Best mix”, or check alerts" : ""}${activeAlertList().length ? ", possibly because of an active service alert" : ""}. Try a nearby landmark or station, or check <a href="#alerts">alerts</a>.</div><button class="primary" id="btnChange">Change trip</button>`;
      $("#resultsList").innerHTML = html; $("#resultsLive").textContent = "No route found.";
      $("#btnChange").onclick = () => { go("plan"); F.to.input.focus(); };
      clearRoute(); return;
    }
    const minT = Math.min(...opts.map((o) => o.totals.time)), minF = Math.min(...opts.map((o) => o.totals.fare)), minX = Math.min(...opts.map((o) => o.totals.transfers));
    const now = new Date();
    html += opts.map((o, i) => {
      const tags = []; if (o.totals.time === minT) tags.push("Fastest"); if (o.totals.fare === minF) tags.push("Cheapest"); if (o.totals.transfers === minX) tags.push("Fewest changes");
      const u = o.uses || [];
      if (o.alt) tags.push("Alternative: " + GROUP_NAME[o.alt] + " only"); else if (u.length === 1) tags.push(GROUP_NAME[u[0]] + " only"); else if (u.length > 1) tags.push("Mix: " + u.map((g) => GROUP_NAME[g]).join(" + "));
      const arrive = fmtClock(new Date(now.getTime() + o.totals.time * 60000));
      return `<div class="option${i === S.activeOpt ? " active" : ""}" style="animation-delay:${i * 70}ms" data-i="${i}">
        <button type="button" class="opt-select" data-i="${i}" aria-pressed="${i === S.activeOpt}" aria-label="Option ${i + 1}: ${fmtMin(o.totals.time)}, ${o.totals.fare} rupees, walk ${fmtDist(o.totals.walk)}, ${o.totals.transfers} changes. Show on map.">
        <div class="row1"><span class="optno">Option ${i + 1}</span><span class="dur">${fmtMin(o.totals.time)}</span><span class="arr">Arrive about ${arrive}</span></div>
        <div class="tags">${tags.map((t) => `<span class="tag">${t}</span>`).join("")}</div>
        <div class="chain">${chainHTML(o)}</div>
        <div class="facts"><span><b>Rs ${o.totals.fare}</b> fare</span><span><b>${fmtDist(o.totals.walk)}</b> walk</span><span><b>${o.totals.transfers}</b> ${o.totals.transfers === 1 ? "change" : "changes"}</span></div></button>
        <button type="button" class="opt-open" data-i="${i}">View journey<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>`;
    }).join("");
    html += `<p class="fine">Fares from public sources; times are estimates. Calculated ${P.result.source === "server" ? "by the server" : "on your device"} in ${P.result.ms} ms.</p>`;
    $("#resultsList").innerHTML = `<div class="optgrid">` + html.replace(/(<p class="fine">Fares[^]*$)/, "</div>$1");
    $("#resultsLive").textContent = opts.length + (opts.length === 1 ? " route found" : " routes found") + ", sorted by " + PREF_LABEL[P.pref] + ".";
    const select = (i) => {
      S.activeOpt = i;
      $$("#resultsList .option").forEach((c) => { const on = +c.dataset.i === i; c.classList.toggle("active", on); $(".opt-select", c).setAttribute("aria-pressed", String(on)); });
      drawRoute(opts[i], P.from, P.to, true);
    };
    $$("#resultsList .opt-select").forEach((b) => (b.onclick = () => select(+b.dataset.i)));
    $$("#resultsList .opt-open").forEach((b) => (b.onclick = () => openOption(+b.dataset.i)));
    $("#tripSummary").textContent = opts.length + (opts.length === 1 ? " option" : " options") + " · sorted by " + PREF_LABEL[P.pref].toLowerCase();
    drawRoute(opts[S.activeOpt] || opts[0], P.from, P.to, true);
  }
  function openOption(i) { S.activeOpt = i; S.detail = { option: S.plan.result.options[i], from: S.plan.from, to: S.plan.to, pref: S.plan.pref, index: i }; go("detail"); }
  $$('input[name="only2"]').forEach((r) => (r.onchange = () => {
    if (!S.plan) return;
    $$('input[name="only"]').forEach((x) => (x.checked = x.value === r.value));
    S.sel.from = S.plan.from; S.sel.to = S.plan.to; runSearch(S.plan.pref, null, r.value);
  }));
  $$('input[name="sort"]').forEach((r) => (r.onchange = () => {
    if (!S.plan || !S.plan.result) return; S.plan.pref = r.value; R.sortOptions(S.plan.result.options, r.value); S.activeOpt = 0;
    $$('input[name="pref"]').forEach((p) => (p.checked = p.value === r.value)); renderResults();
  }));

  /* ---------- share ---------- */
  function shareUrl(from, to, pref, opt, only) {
    const q = new URLSearchParams({ from: from.lat.toFixed(5) + "," + from.lng.toFixed(5), fn: from.label, to: to.lat.toFixed(5) + "," + to.lng.toFixed(5), tn: to.label, pref: pref || "fastest" });
    if (only && only !== "any") q.set("only", only);
    if (opt != null) q.set("opt", opt);
    return location.origin + location.pathname + "?" + q.toString() + "#results";
  }
  async function share(title, text, url) {
    if (navigator.share) { try { await navigator.share({ title, text, url }); return; } catch (e) { if (e.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(url); toast("Link copied. Paste it in WhatsApp, SMS or email."); }
    catch (e) { toast("Your browser blocked copying. Copy the link from the box that opens."); window.prompt("Copy this link:", url); }
  }
  $("#btnShareTrip").onclick = () => { const P = S.plan; if (P) share("Trip: " + P.from.label + " to " + P.to.label, "Public transport routes from " + P.from.label + " to " + P.to.label + " (Lahore Trip Planner)", shareUrl(P.from, P.to, P.pref, null, P.only)); };
  function readSharedTrip() {
    const q = new URLSearchParams(location.search);
    const pt = (v, l) => { if (!v) return null; const [lat, lng] = v.split(",").map(Number); const p = { lat, lng, label: (l || "Shared place").slice(0, 120), kind: "Shared" }; return Number.isFinite(lat) && Number.isFinite(lng) && inLahore(p) ? p : null; };
    const a = pt(q.get("from"), q.get("fn")), b = pt(q.get("to"), q.get("tn"));
    history.replaceState(null, "", location.pathname + (location.hash || ""));
    if (!a || !b) { if (q.get("from") || q.get("to")) toast("This shared link is not valid."); return false; }
    const pref = ["fastest", "cheapest", "fewest"].includes(q.get("pref")) ? q.get("pref") : "fastest";
    setPlace("from", a); setPlace("to", b);
    $$('input[name="pref"]').forEach((p) => (p.checked = p.value === pref));
    const only = ONLYS.includes(q.get("only")) ? q.get("only") : "any";
    $$('input[name="only"]').forEach((p) => (p.checked = p.value === only));
    const opt = q.get("opt") != null ? parseInt(q.get("opt"), 10) : null;
    runSearch(pref, Number.isFinite(opt) ? opt : null, only);
    return true;
  }

  /* ---------- route detail / offline card ---------- */
  function hoursWarning(hours, at) {
    if (!hours) return "";
    const m = hours.match(/(\d\d):(\d\d)\D+(\d\d):(\d\d)/); if (!m) return "";
    const mins = at.getHours() * 60 + at.getMinutes(), open = +m[1] * 60 + +m[2], close = +m[3] * 60 + +m[4];
    return mins < open || mins > close ? `<span class="warnline">May not be running at ${fmtClock(at)}. Service hours ${esc(hours)}.</span>` : "";
  }
  function renderDetail() {
    const d = S.detail, o = d.option, t = o.totals, isCard = !!d.cardId;
    $("#h-detail").textContent = isCard ? "Offline route card" : "Journey details";
    const start = new Date(); let clock = start.getTime();
    let html = "";
    if (isCard) html += `<div class="notice"><strong>Saved copy</strong> from ${new Date(d.savedAt).toLocaleString()}. Works offline. Alerts and times may have changed.</div>`;
    html += `<p class="trip">${esc(d.from.label)} to ${esc(d.to.label)}</p>`;
    const nStops = o.legs.filter((l) => l.type !== "walk").reduce((a, l) => a + l.stopsList.length, 0);
    html += `<div class="summary"><div><b>${fmtMin(t.time)}</b><span>total time</span></div><div><b>Rs ${t.fare}</b><span>fare</span></div><div><b>${nStops}</b><span>${nStops === 1 ? "stop" : "stops"}</span></div><div><b>${fmtDist(t.walk)}</b><span>walking</span></div><div><b>${t.transfers}</b><span>${t.transfers === 1 ? "change" : "changes"}</span></div></div>`;
    html += `<div class="chain big">${chainHTML(o)}</div>`;
    html += `<ol class="steps">`;
    html += `<li class="walk start"><span class="node" style="--leg:var(--ink)"></span><div class="k">Start</div><div class="t">Start at ${esc(d.from.label)}</div>${isCard ? "" : `<div class="s">Leave now, ${fmtClock(start)}</div>`}</li>`;
    let rideNo = 0;
    o.legs.forEach((l, i) => {
      if (l.type === "walk") {
        const toDest = i === o.legs.length - 1;
        html += `<li class="walk"><span class="node"></span><div class="k">Walk</div><div class="t">Walk ${fmtDist(l.walk)} to ${esc(toDest ? d.to.label : stopLabel(String(l.toId).split(":").pop()))}</div><div class="s">About ${fmtMin(l.time)}</div></li>`;
        clock += l.time * 60000;
      } else {
        rideNo++; clock += l.wait * 60000;
        const n = l.stopsList.length, boardAt = new Date(clock);
        html += `<li style="--leg:${l.color}" class="board"><span class="node"></span><div class="k">${rideNo > 1 ? "Transfer" : "Board"}</div><div class="t">${rideNo > 1 ? "Change to " : "Board "}<span class="line-badge" style="background:${l.color}">${esc(l.lineShort)}</span>towards ${esc(l.towards)}</div>
          <div class="s">At ${esc(l.fromId ? stopLabel(l.fromId) : l.from + " station")} · wait about ${fmtMin(l.wait)} · Rs ${l.fare}${l.km ? " for " + l.km.toFixed(1) + " km" : ""}</div>${isCard ? "" : hoursWarning(l.hours, boardAt)}</li>
          <li style="--leg:${l.color}" class="ride"><span class="node"></span><div class="k">Ride</div><div class="t">Get off at ${esc(l.to)}</div><div class="s">${n} ${n === 1 ? "stop" : "stops"} · about ${fmtMin(l.time)}</div>
          ${n > 1 ? `<details class="stops"><summary>Show ${n} stops</summary><ol>${l.stopsList.map((sid) => `<li>${esc(D.stops[sid].name)}</li>`).join("")}</ol></details>` : ""}</li>`;
        clock += l.time * 60000;
      }
    });
    html += `<li class="dest"><span class="node end"></span><div class="k">Destination</div><div class="t">Arrive at ${esc(d.to.label)}</div>${isCard ? "" : `<div class="s">About ${fmtClock(new Date(start.getTime() + t.time * 60000))}</div>`}</li></ol>`;
    html += `<div class="actions">`;
    if (isCard) html += `<button class="secondary" id="btnShareRoute">Share</button><button class="secondary" id="btnDelCard">Delete card</button>`;
    else {
      const already = S.savedCards.find((c) => c.option.signature === o.signature && c.from.label === d.from.label && c.to.label === d.to.label);
      html += already ? `<button class="secondary" id="btnSavedGo">Saved. View in Saved</button>` : `<button class="primary" id="btnSaveCard">Save offline card</button>`;
      html += `<button class="secondary" id="btnShareRoute">Share route</button><button class="secondary" id="btnPrint">Print</button>`;
    }
    html += `<button class="secondary" id="btnReadAloud" style="grid-column:1/-1">Read steps aloud</button>`;
    html += `</div><p class="fine">Times are estimates. Check station notices before you travel.</p>`;
    $("#detailBody").innerHTML = html;

    if ($("#btnSaveCard")) $("#btnSaveCard").onclick = () => {
      const card = { id: "c" + Date.now(), savedAt: Date.now(), from: d.from, to: d.to, option: o, pref: d.pref };
      S.savedCards.unshift(card); store.set("cards", S.savedCards); renderDetail();
      toast("Route card saved. Find it any time in Saved, even without internet.", () => { S.savedCards = S.savedCards.filter((c) => c.id !== card.id); store.set("cards", S.savedCards); renderDetail(); });
    };
    if ($("#btnSavedGo")) $("#btnSavedGo").onclick = () => go("saved");
    if ($("#btnPrint")) $("#btnPrint").onclick = () => window.print();
    $("#btnReadAloud").onclick = () => { if (!speak(routeSpeech(o, d.from, d.to, null, null), null, true)) toast("Your browser cannot read aloud. Your screen reader can read the steps above."); };
    if ($("#btnDelCard")) $("#btnDelCard").onclick = () => { deleteCard(d.cardId); go("saved"); };
    $("#btnShareRoute").onclick = () => {
      const steps = o.legs.map((l) => l.type === "walk" ? "Walk " + fmtDist(l.walk) + " to " + l.to : "Take " + l.lineShort + " towards " + l.towards + " from " + l.from + " to " + l.to).join("; ");
      share("Route: " + d.from.label + " to " + d.to.label, `${d.from.label} to ${d.to.label}: ${fmtMin(t.time)}, Rs ${t.fare}. ${steps}.`, shareUrl(d.from, d.to, d.pref, d.index != null ? d.index : null));
    };
    drawRoute(o, d.from, d.to, true);
  }

  /* ---------- saved screen ---------- */
  function deleteCard(id) {
    const idx = S.savedCards.findIndex((c) => c.id === id); if (idx < 0) return;
    const [card] = S.savedCards.splice(idx, 1); store.set("cards", S.savedCards); renderSaved();
    toast("Card deleted", () => { S.savedCards.splice(idx, 0, card); store.set("cards", S.savedCards); renderSaved(); });
  }
  function renderSaved() {
    $("#savedPlaces").innerHTML = S.savedPlaces.length ? S.savedPlaces.map((p) => `<li><div><strong>${esc(p.name)}</strong><br><span class="fine">${esc(p.place.label)}</span></div>
      <div class="btns"><button data-use="from" data-pid="${p.id}">Set as start</button><button data-use="to" data-pid="${p.id}">Set as destination</button><button class="danger" data-delp="${p.id}" aria-label="Delete ${esc(p.name)}">Delete</button></div></li>`).join("")
      : `<li class="empty">No saved places yet. On the planner, choose a place and press “Save: start” or “destination”.</li>`;
    $("#savedCards").innerHTML = S.savedCards.length ? S.savedCards.map((c) => `<li><div><strong>${esc(c.from.label)} to ${esc(c.to.label)}</strong><br><span class="fine">${fmtMin(c.option.totals.time)} · Rs ${c.option.totals.fare} · saved ${new Date(c.savedAt).toLocaleDateString()}</span></div>
      <div class="btns"><button data-openc="${c.id}">Open</button><button class="danger" data-delc="${c.id}" aria-label="Delete card ${esc(c.from.label)} to ${esc(c.to.label)}">Delete</button></div></li>`).join("")
      : `<li class="empty">No route cards yet. Open a route and press “Save offline card”.</li>`;
    $$("[data-use]").forEach((b) => (b.onclick = () => { const p = S.savedPlaces.find((x) => x.id === b.dataset.pid); setPlace(b.dataset.use, Object.assign({}, p.place, { label: p.name + " (" + p.place.label + ")" })); go("plan"); toast((b.dataset.use === "from" ? "Start: " : "Destination: ") + p.name); }));
    $$("[data-delp]").forEach((b) => (b.onclick = () => {
      const idx = S.savedPlaces.findIndex((x) => x.id === b.dataset.delp); const [p] = S.savedPlaces.splice(idx, 1); persistPlaces(); renderSaved();
      toast("Deleted “" + p.name + "”", () => { S.savedPlaces.splice(idx, 0, p); persistPlaces(); renderSaved(); });
    }));
    $$("[data-openc]").forEach((b) => (b.onclick = () => go("card-" + b.dataset.openc)));
    $$("[data-delc]").forEach((b) => (b.onclick = () => deleteCard(b.dataset.delc)));
  }

  /* ---------- main map ---------- */
  let homeMap = null, netLayer = null, pinLayer = null, routeLayer = null, pickField = null;
  let tileErrs = 0, tileErrTimer = null;
  function mapStatus(msg) { const el = $("#mapStatus"); el.textContent = msg || ""; el.hidden = !msg; }
  const tiles = () => {
    const t = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, crossOrigin: "anonymous", attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' });
    t.on("tileerror", () => {
      tileErrs++; clearTimeout(tileErrTimer);
      tileErrTimer = setTimeout(() => { if (tileErrs > 3) mapStatus(navigator.onLine ? "Some map images could not load (the map service is slow or blocked). Stations, routes and search still work." : "You are offline, so new map areas cannot load. Areas you viewed before still show. Stations and routes still work."); }, 800);
    });
    t.on("load", () => { tileErrs = 0; if (navigator.onLine) mapStatus(""); });
    return t;
  };
  function popupFor(title, sub, ur, pt, closed) {
    const el = document.createElement("div"); el.className = "pop";
    el.innerHTML = `<b>${esc(title)}</b>${ur ? `<span class="ur" lang="ur" dir="rtl">${esc(ur)}</span>` : ""}${sub ? `<span class="sub">${esc(sub)}</span>` : ""}${closed ? `<span class="closed">Closed by alert</span>` : ""}
      <div class="btns"><button type="button" class="go" data-set="from">Set as start</button><button type="button" data-set="to">Set as destination</button></div>`;
    $$("button", el).forEach((b) => (b.onclick = () => { setPlace(b.dataset.set, { label: pt.label, lat: pt.lat, lng: pt.lng, kind: pt.kind, ur }, true); homeMap.closePopup(); if (location.hash && location.hash !== "#plan") go("plan"); }));
    return el;
  }
  // while choosing on the map, tapping a station or landmark picks it directly
  function pickable(marker, pt) {
    marker.on("click", () => {
      if (!pickField) return;
      const f = pickField; endPick();
      setTimeout(() => homeMap.closePopup(), 0);
      setPlace(f, pt, true);
      if (location.hash && location.hash !== "#plan") go("plan");
    });
    return marker;
  }
  /* popups must open below any floating card, not hidden behind it */
  function popOpts() {
    const top = $$(".mapstage .float-top:not([hidden]), .mapstage .tripbar:not([hidden])").reduce((m, el) => Math.max(m, el.getBoundingClientRect().bottom), 0);
    const mapTop = $("#homeMap").getBoundingClientRect().top;
    return { autoPanPaddingTopLeft: L.point(10, Math.max(10, top - mapTop + 12)), autoPanPaddingBottomRight: L.point(10, 20) };
  }
  function drawNetwork() {
    if (!homeMap) return;
    if (netLayer) netLayer.remove();
    netLayer = L.layerGroup().addTo(homeMap);
    const closedStops = new Set(), closedLines = new Set();
    activeAlertList().forEach((a) => (a.type === "stop" ? closedStops : closedLines).add(a.target));
    const FL = S.filters, showAll = !document.body.classList.contains("onmap") || view0() === "explore";
    D.lines.slice().sort((a, b) => (b.mode === "Feeder bus") - (a.mode === "Feeder bus")).forEach((l) => {
      if (showAll && !FL.lines.has(l.id)) return;
      const fdr = l.mode === "Feeder bus";
      const ll = l.stops.map((s) => [D.stops[s].lat, D.stops[s].lng]);
      L.polyline(ll, { color: "#fff", weight: fdr ? 5 : 8, opacity: 0.9, interactive: false }).addTo(netLayer);
      L.polyline(ll, { color: l.color, weight: fdr ? 3 : 5, opacity: closedLines.has(l.id) ? 0.35 : 0.95, dashArray: closedLines.has(l.id) ? "6 8" : null }).addTo(netLayer).bindTooltip(l.name + (closedLines.has(l.id) ? " (suspended)" : ""), { sticky: true });
    });
    Object.entries(D.stops).forEach(([id, s]) => {
      if (showAll && (!FL.stations || !lineNamesAt(id).some((n) => D.lines.some((l) => l.short === n && FL.lines.has(l.id))))) return;
      const closed = closedStops.has(id), small = s.type === "stop", lbl = stopLabel(id);
      pickable(L.circleMarker([s.lat, s.lng], { radius: small ? 3.5 : 5.5, color: closed ? "#B42318" : "#16181D", fillColor: closed ? "#FDE7E5" : "#fff", fillOpacity: 1, weight: closed ? 3 : small ? 1.5 : 2 }), { label: lbl, lat: s.lat, lng: s.lng, kind: small ? "Bus stop" : "Station", ur: s.ur })
        .addTo(netLayer).bindTooltip(s.name + (closed ? " (closed)" : ""))
        .bindPopup(() => popupFor(lbl, lineNamesAt(id).join(" · ") + (s.coord === "estimated" ? " · position estimated" : ""), s.ur, { label: lbl, lat: s.lat, lng: s.lng, kind: small ? "Bus stop" : "Station" }, closed), popOpts());
    });
    if (!showAll || FL.landmarks) D.landmarks.forEach((l) => pickable(L.circleMarker([l.lat, l.lng], { radius: 5, color: "#0E7490", fillColor: "#fff", fillOpacity: 1, weight: 2.5 }), { label: l.name, lat: l.lat, lng: l.lng, kind: "Landmark", ur: l.ur })
      .addTo(netLayer).bindTooltip(l.name).bindPopup(() => popupFor(l.name, "Landmark", l.ur, { label: l.name, lat: l.lat, lng: l.lng, kind: "Landmark" }), popOpts()));
  }
  function updatePins() {
    if (!homeMap) return;
    if (pinLayer) pinLayer.remove();
    pinLayer = L.layerGroup().addTo(homeMap);
    [["from", "Start"], ["to", "Destination"]].forEach(([f, t]) => {
      const p = S.sel[f]; if (!p) return;
      L.marker([p.lat, p.lng], { title: t + ": " + p.label, alt: t, keyboard: false }).addTo(pinLayer).bindTooltip(t, { permanent: true, direction: "top", offset: [-15, -14], className: "pin-label" });
    });
    const pts = ["from", "to"].filter((f) => S.sel[f]).map((f) => [S.sel[f].lat, S.sel[f].lng]);
    if (pts.length === 2 && !routeLayer) homeMap.fitBounds(pts, { padding: [60, 60], maxZoom: 15 });
  }
  function clearRoute() { if (routeLayer) { routeLayer.remove(); routeLayer = null; } }
  function drawRoute(o, from, to, fit) {
    if (!homeMap || !o) return;
    clearRoute(); routeLayer = L.layerGroup().addTo(homeMap);
    const pts = [[from.lat, from.lng]]; let prev = [from.lat, from.lng];
    o.legs.forEach((l) => {
      if (l.type === "walk") {
        const end = l.toId === "D" ? [to.lat, to.lng] : (() => { const s = D.stops[String(l.toId).split(":").pop()]; return [s.lat, s.lng]; })();
        L.polyline([prev, end], { color: "#16181D", weight: 4, dashArray: "2 9", lineCap: "round" }).addTo(routeLayer); prev = end; pts.push(end);
      } else {
        const c = [[D.stops[l.fromId].lat, D.stops[l.fromId].lng]].concat(l.stopsList.map((sid) => [D.stops[sid].lat, D.stops[sid].lng]));
        L.polyline(c, { color: "#16181D", weight: 11, opacity: 0.85 }).addTo(routeLayer);
        L.polyline(c, { color: l.color, weight: 7 }).addTo(routeLayer);
        L.circleMarker(c[0], { radius: 6, color: "#16181D", fillColor: "#fff", fillOpacity: 1, weight: 3 }).addTo(routeLayer).bindTooltip("Board " + l.lineShort + " at " + l.from);
        L.circleMarker(c[c.length - 1], { radius: 6, color: "#16181D", fillColor: "#fff", fillOpacity: 1, weight: 3 }).addTo(routeLayer).bindTooltip("Get off at " + l.to);
        prev = c[c.length - 1]; pts.push(...c);
      }
    });
    if (fit) homeMap.fitBounds(pts, fitPad());
  }
  /* keep the route visible beside / above the floating panels */
  function fitPad() {
    const v = document.body.dataset.view, mob = isMobile(), H = homeMap.getSize().y;
    if (v === "detail") return mob ? { paddingTopLeft: [30, 30], paddingBottomRight: [30, Math.round(H * 0.66) + 10] } : { paddingTopLeft: [40, 100], paddingBottomRight: [500, 40] };
    if (v === "results") { const sh = $("#view-results"); const h = sh && !sh.hidden ? sh.offsetHeight : 0; return { paddingTopLeft: [40, mob ? 80 : 100], paddingBottomRight: [mob ? 40 : 70, h + 30] }; }
    return { padding: [50, 50] };
  }
  function startPick(field) {
    if (!homeMap) return toast("The map could not load. Please type the place.");
    pickField = field;
    $("#pickText").textContent = field === "from" ? "Tap the map to set your start" : "Tap the map to set your destination";
    if (!["plan", "results", "explore"].includes(view0())) go("plan");
    $("#pickHint").hidden = false; $("#mapstage").classList.add("picking");
    $("#pickCancel").focus();
  }
  function endPick() { pickField = null; $("#pickHint").hidden = true; $("#mapstage").classList.remove("picking"); }
  $("#pickCancel").onclick = () => { const f = pickField; endPick(); if (f) F[f].input.focus(); };
  $$("[data-map]").forEach((b) => (b.onclick = () => startPick(b.dataset.map)));

  function initMap() {
    renderFilters();
    if (!window.L) { $("#homeMap").innerHTML = `<p style="padding:1rem">The map could not load (the map script did not download). You can still type places and plan trips.</p>`; return; }
    homeMap = L.map("homeMap", { zoomControl: false, scrollWheelZoom: true, doubleClickZoom: true, dragging: true, touchZoom: true, tap: true, minZoom: 10, maxZoom: 19, maxBounds: [[31.2, 73.9], [31.85, 74.75]] })
      .setView([31.53, 74.33], 12);
    tiles().addTo(homeMap);
    L.control.zoom({ position: "topright" }).addTo(homeMap);
    L.control.scale({ imperial: false, position: "bottomleft" }).addTo(homeMap);
    const Ctl = L.Control.extend({ options: { position: "topright" }, onAdd() {
      const box = L.DomUtil.create("div", "mapctl");
      box.innerHTML = `<button type="button" title="Show my location" aria-label="Show my location">${ICON.locate}</button><button type="button" title="Show the whole network" aria-label="Show the whole network">${ICON.fit}</button>`;
      L.DomEvent.disableClickPropagation(box);
      box.children[0].onclick = () => locate("from");
      box.children[1].onclick = () => homeMap.fitBounds(Object.values(D.stops).map((s) => [s.lat, s.lng]), { padding: [30, 30] });
      return box;
    } });
    new Ctl().addTo(homeMap);
    drawNetwork();
    homeMap.on("click", (e) => {
      const pt = { lat: e.latlng.lat, lng: e.latlng.lng };
      if (!inLahore(pt)) return L.popup().setLatLng(e.latlng).setContent("This point is outside Lahore.").openOn(homeMap);
      const n = R.nearestPlace(D, pt);
      if (pickField) {
        const f = pickField; endPick();
        setPlace(f, { label: "Map point near " + n.name, lat: pt.lat, lng: pt.lng, kind: "Map point" }, true);
        if (location.hash && location.hash !== "#plan") go("plan");
        return;
      }
      L.popup(popOpts()).setLatLng(e.latlng).setContent(popupFor("Point on map", "Near " + n.name + " (" + fmtDist(n.d) + ")", "", { label: "Map point near " + n.name, lat: pt.lat, lng: pt.lng, kind: "Map point" })).openOn(homeMap);
    });
  }

  /* ---------- explore: filters + find ---------- */
  function renderFilters() {
    const FL = S.filters;
    const feederOn = FEEDERS.some((l) => FL.lines.has(l.id));
    $("#filters").innerHTML = D.lines.filter((l) => l.mode !== "Feeder bus").map((l) => `<button type="button" class="fchip" data-fl="${l.id}" aria-pressed="${FL.lines.has(l.id)}" style="--lc:${l.color}"><i></i>${esc(l.short)}</button>`).join("")
      + (FEEDERS.length ? `<button type="button" class="fchip" data-fg="feeders" aria-pressed="${feederOn}" style="--lc:${FEEDERS[0].color}"><i></i>Feeder routes (${FEEDERS.length})</button>` : "")
      + `<button type="button" class="fchip" data-fk="stations" aria-pressed="${FL.stations}"><i class="st"></i>Stations</button><button type="button" class="fchip" data-fk="landmarks" aria-pressed="${FL.landmarks}"><i class="lm"></i>Landmarks</button>`
      + `<button type="button" class="linkbtn small" id="fAll">Show all</button>`;
    $$("#filters [data-fl]").forEach((b) => (b.onclick = () => { const id = b.dataset.fl; FL.lines.has(id) ? FL.lines.delete(id) : FL.lines.add(id); renderFilters(); drawNetwork(); }));
    $$("#filters [data-fk]").forEach((b) => (b.onclick = () => { FL[b.dataset.fk] = !FL[b.dataset.fk]; renderFilters(); drawNetwork(); }));
    $$("#filters [data-fg]").forEach((b) => (b.onclick = () => { const on = FEEDERS.some((l) => FL.lines.has(l.id)); FEEDERS.forEach((l) => (on ? FL.lines.delete(l.id) : FL.lines.add(l.id))); renderFilters(); drawNetwork(); }));
    $("#fAll").onclick = () => { FL.lines = new Set(D.lines.map((l) => l.id)); FL.stations = FL.landmarks = true; renderFilters(); drawNetwork(); if (homeMap) homeMap.fitBounds(Object.values(D.stops).map((s) => [s.lat, s.lng]), { padding: [40, 40] }); };
  }
  function focusLines(ids) { if (homeMap) homeMap.fitBounds(D.lines.filter((l) => ids.includes(l.id)).flatMap((l) => l.stops.map((s) => [D.stops[s].lat, D.stops[s].lng])), { padding: [40, 40] }); }
  function focusLine(id) { const l = D.lines.find((x) => x.id === id); if (homeMap && l) homeMap.fitBounds(l.stops.map((s) => [D.stops[s].lat, D.stops[s].lng]), { padding: [60, 60] }); }
  (function exploreSearch() {
    const inp = $("#exSearch"), list = $("#exList"); let items = [], act = -1;
    const close = () => { list.hidden = true; inp.setAttribute("aria-expanded", "false"); act = -1; };
    const pick = (p) => {
      close(); inp.value = p.label;
      if (!homeMap) return;
      homeMap.setView([p.lat, p.lng], 15);
      L.popup(popOpts()).setLatLng([p.lat, p.lng]).setContent(popupFor(p.label, p.kind, p.ur, { label: p.label, lat: p.lat, lng: p.lng, kind: p.kind })).openOn(homeMap);
    };
    inp.addEventListener("input", () => {
      items = search(inp.value).slice(0, 7); act = -1;
      list.innerHTML = items.length ? items.map((p, i) => `<li role="option" id="ex-${i}" data-i="${i}"><span>${esc(p.label)}</span><span class="k">${esc(p.kind)}</span></li>`).join("") : inp.value.trim() ? `<li class="none">No station or landmark matches “${esc(inp.value)}”.</li>` : "";
      list.hidden = !list.innerHTML; inp.setAttribute("aria-expanded", String(!list.hidden));
      $$("li[data-i]", list).forEach((li) => (li.onmousedown = (e) => { e.preventDefault(); pick(items[+li.dataset.i]); }));
    });
    inp.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!items.length) return; act = (act + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length; $$("li", list).forEach((li, i) => li.setAttribute("aria-selected", String(i === act))); inp.setAttribute("aria-activedescendant", "ex-" + act); }
      else if (e.key === "Enter") { e.preventDefault(); if (items[act < 0 ? 0 : act]) pick(items[act < 0 ? 0 : act]); }
      else if (e.key === "Escape") close();
    });
    inp.addEventListener("blur", () => setTimeout(close, 120));
  })();
  /* first-visit onboarding */
  if (!store.get("welcomed", false)) $("#welcome").hidden = false;
  $("#welcomeClose").onclick = () => { $("#welcome").hidden = true; store.set("welcomed", true); };

  /* ---------- voice assistant: speak a trip, hear the route (for blind and low-vision users) ----------
     One voice language switch, kept on this device: S.voiceLang is "en" or "ur".
     Urdu: the microphone listens for Urdu (ur-PK), replies are written and spoken in Urdu, and the voice
     windows are in Urdu. English: all of that in English. The rest of the app's screens are not changed. */
  const TTS = window.speechSynthesis;
  const NLU = window.TP_SPEECH;
  const MODE_NAME = { train: { en: "the Orange Line", ur: "⟦Orange Line¦اورنج لائن⟧" }, metro: { en: "Metro Bus", ur: "⟦Metro Bus¦میٹرو بس⟧" }, bus: { en: "Speedo bus", ur: "⟦Speedo¦سپیڈو⟧ بس" } };
  // English is heard with the South Asian English model (en-IN): it knows Pakistani accents and local names
  // like Badshahi, Anarkali and Data Darbar far better than the American model (en-US).
  let enRec = "en-IN"; // falls back to en-US if a browser does not have en-IN
  const recLang = () => (S.voiceLang === "ur" ? "ur-PK" : enRec);
  const isUr = () => S.voiceLang === "ur";
  // Words on the two voice windows, in both languages
  const UI = {
    title: ["Voice assistant", "آواز سے رہنمائی"], ready: ["Ready", "تیار"], speaking: ["Speaking…", "بول رہا ہے…"],
    listening: ["Listening…", "سن رہا ہے…"], pressMic: ["Press the microphone to talk", "بات کرنے کے لیے مائیک دبائیں"],
    typeIt: ["Or type it", "یا لکھیں"], go: ["Go", "تلاش"], placeholder: ["For example: Liberty to Badshahi Mosque", "مثلاً: لبرٹی سے بادشاہی مسجد"],
    repeat: ["Repeat", "دوبارہ"], next: ["Next route", "اگلا راستہ"], save: ["Save card", "محفوظ کریں"], new: ["New trip", "نیا سفر"],
    lang: ["Voice language", "آواز کی زبان"], youSaid: ["You said", "آپ نے کہا"], hearing: ["Hearing", "سن رہا ہے"],
    help: ["Speak or type a trip, like “from Liberty to Badshahi Mosque”. You can also name a way to travel, like “by Orange Line”, or ask for the nearest stop. Commands: repeat, next, save, new trip, stop. Your speech is written down by your browser's speech service, or by the Groq Whisper AI when it is on (the recording is sent to Groq). This app stores nothing.",
      "اپنا سفر بولیں یا لکھیں، مثلاً “جوہر ٹاؤن سے لبرٹی مارکیٹ جانا ہے”۔ آپ سواری بھی بتا سکتے ہیں، جیسے “اورنج لائن سے”، یا قریب ترین اسٹاپ پوچھ سکتے ہیں۔ احکامات: دوبارہ، اگلا، محفوظ، نیا، بند۔ آپ کی آواز براؤزر کی سروس لکھتی ہے، یا Groq Whisper AI (جب چالو ہو، ریکارڈنگ Groq کو جاتی ہے)۔ یہ ایپ کچھ محفوظ نہیں کرتی۔"],
    more: ["What can I say?", "میں کیا کہہ سکتا ہوں؟"], thinking: ["Understanding…", "سمجھ رہا ہے…"], goTo: ["Take me to", "مجھے جانا ہے"],
    understood: ["Understood", "سمجھا گیا"], from: ["From", "سے"], to: ["To", "تک"], myLoc: ["my location", "میری لوکیشن"], noStart: ["Start not given", "شروع کی جگہ نہیں بتائی"],
    by: ["by", "سواری"], confirmHint: ["Say “yes” or press Go to search. To change it, edit the text in the box below.", "تلاش کے لیے “ہاں” کہیں یا تلاش دبائیں۔ بدلنے کے لیے نیچے خانے میں لکھا ہوا درست کریں۔"],
    speakStart: ["Speak your start", "شروع کی جگہ بولیں"], speakDest: ["Speak your destination", "منزل بولیں"],
    vIntro: ["Choose the language, press Start and say the place name.", "زبان چنیں، شروع دبائیں اور جگہ کا نام بولیں۔"],
    vPrivacy: ["Privacy: your browser may send the audio to its speech service (for example Google in Chrome). This app stores nothing.", "رازداری: آپ کا براؤزر آواز اپنی سروس کو بھیج سکتا ہے (مثلاً کروم میں گوگل)۔ یہ ایپ کچھ محفوظ نہیں کرتی۔"],
    start: ["Start", "شروع"], typeInstead: ["Type instead", "لکھیں"], stop: ["Stop", "روکیں"], example: ["For example “Badshahi Mosque”", "مثلاً “مینار پاکستان”"],
    weHeard: ["We heard (you can edit it)", "ہم نے سنا (آپ درست کر سکتے ہیں)"], check: ["Check", "جانچیں"], rightPlace: ["Is this the right place?", "کیا یہ صحیح جگہ ہے؟"],
    retry: ["Try again", "دوبارہ کوشش"], noRetry: ["No, try again", "نہیں، دوبارہ"], yesUse: ["Yes, use it", "ہاں، یہی"],
    noMatch: ["No matching place. Edit the words and press Check, or try again.", "کوئی جگہ نہیں ملی۔ الفاظ درست کر کے جانچیں دبائیں، یا دوبارہ کوشش کریں۔"],
    timeout: ["No speech heard (timed out). Please try again.", "کوئی آواز نہیں سنی۔ دوبارہ کوشش کریں۔"],
    unsupported: ["Voice input is not supported in this browser. Use Chrome or Edge, or type the place.", "اس براؤزر میں آواز سے لکھنا ممکن نہیں۔ کروم یا ایج استعمال کریں، یا جگہ کا نام لکھیں۔"]
  };
  const VL = (k) => UI[k][isUr() ? 1 : 0];
  let urVoice = null, enVoice = null;
  let watchT = null, audioEl = null, urOnlineFailed = false;
  // Spoken Urdu from the app's server (/api/tts) for devices with no Urdu voice, such as Chrome on a Mac or Windows PC
  const onlineUr = () => API.on && navigator.onLine && !urOnlineFailed;
  function pickVoices() {
    if (!TTS) return;
    const vs = TTS.getVoices();
    // the most natural voice for a language: Edge "Natural"/"Online" voices and Google voices sound smoother than the basic ones
    const best = (re, prefer) => vs.filter((v) => re.test(v.lang)).map((v) => ({ v, s: (/natural/i.test(v.name) ? 8 : 0) + (/online/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 3 : 0) + (prefer && prefer.test(v.lang) ? 2 : 0) + (v.localService === false ? 1 : 0) }))
      .sort((a, b) => b.s - a.s).map((x) => x.v)[0] || null;
    urVoice = best(/^ur\b|^ur[-_]/i, /^ur[-_]PK/i);
    enVoice = best(/^en[-_]/i, /^en[-_](US|GB|IN|PK)/i);
    const n = $("#rlangNote"); if (!n) return;
    n.hidden = !isUr() || !!urVoice || onlineUr();
    n.textContent = "اس آلے پر اردو آواز موجود نہیں اور آن لائن اردو آواز اس وقت دستیاب نہیں، اس لیے جوابات صرف اردو میں لکھے نظر آئیں گے۔ اردو آواز کے لیے ایپ سرور کے ساتھ چلائیں (npm start) اور انٹرنیٹ جوڑیں، یا یہ ویب سائٹ مائیکروسافٹ ایج میں کھولیں۔";
  }
  if (TTS) { pickVoices(); if ("onvoiceschanged" in TTS) TTS.addEventListener("voiceschanged", pickVoices); }
  // A message in both languages. Plain strings are English only.
  const msg = (en, ur) => ({ en, ur });
  // A name inside an Urdu message: ⟦English¦Urdu⟧, shown and spoken in its Urdu form.
  const nm = (en, ur) => "⟦" + String(en || ur || "").replace(/[⟦⟧¦]/g, "") + "¦" + String(ur || en || "").replace(/[⟦⟧¦]/g, "") + "⟧";
  const urText = (t) => String(t).replace(/⟦([^¦⟧]*)¦([^⟧]*)⟧/g, "$2");
  const T = (m) => (typeof m === "string" ? m : isUr() && m.ur ? urText(m.ur) : m.en);
  // Urdu number words for spoken replies
  const urMin = (m) => { m = Math.max(1, Math.round(m)); return m < 60 ? m + " منٹ" : Math.floor(m / 60) + " گھنٹہ " + (m % 60) + " منٹ"; };
  const urDist = (m) => (m < 1000 ? Math.round(m / 10) * 10 + " میٹر" : (m / 1000).toFixed(1) + " کلومیٹر");
  const urName = (p) => nm(p && p.label, (p && (p.ur || (D.stops[p.id] && D.stops[p.id].ur))) || (p && p.label));
  const urStop = (sid) => { const s = D.stops[sid]; return s ? nm(s.name, s.ur || s.name) : String(sid); };
  const urLine = (l) => (l.line === "OL" ? nm("Orange Line", "اورنج لائن") : l.line === "MB" ? nm("Metro Bus", "میٹرو بس") : l.mode === "Feeder bus" ? nm("Speedo", "سپیڈو") + " " + nm(l.lineShort, l.lineShort) : nm(l.lineShort, l.lineShort));
  const urByName = (name) => { const s = Object.values(D.stops).find((x) => x.name === name); return nm(name, (s && s.ur) || name); };

  // Speaking: whole sentences joined into pieces of at most about 10 seconds. Chrome on computers cuts off a piece
  // after about 15 seconds, so pieces stay short. (Pausing and resuming to get round that made Google voices go silent.)
  function stopSpeech() {
    if (TTS) TTS.cancel();
    clearTimeout(watchT);
    if (audioEl) { audioEl.onended = audioEl.onerror = null; try { audioEl.pause(); } catch (e) {} audioEl = null; }
  }
  window.TP_stopSpeech = stopSpeech;
  function chunksOf(text, max) {
    const parts = [];
    text.split(/(?<=[.?!۔؟])\s+|\n+/).map((c) => c.trim()).filter(Boolean).forEach((p) => {
      // a very long sentence is cut at commas, then at spaces
      while (p.length > max) {
        let cut = Math.max(p.lastIndexOf("،", max), p.lastIndexOf(",", max));
        if (cut < max / 3) cut = p.lastIndexOf(" ", max);
        if (cut < max / 3) cut = max;
        parts.push(p.slice(0, cut + 1).trim()); p = p.slice(cut + 1).trim();
      }
      if (p) parts.push(p);
    });
    const out = [];
    parts.forEach((p) => { const lastC = out[out.length - 1]; if (lastC && lastC.length + p.length + 1 <= max) out[out.length - 1] = lastC + " " + p; else out.push(p); });
    return out;
  }
  // Plays the Urdu pieces one after another. The next piece is fetched while one plays, so there is no gap.
  function playOnline(chunks, token, done) {
    const url = (c) => "api/tts?lang=ur&q=" + encodeURIComponent(c);
    const warm = (k) => { if (k < chunks.length) fetch(url(chunks[k])).catch(() => {}); };
    let i = 0;
    const next = () => {
      if (token !== speak.token) return;
      if (i >= chunks.length) { audioEl = null; return done(); }
      const a = new Audio(url(chunks[i])); audioEl = a; i++;
      a.onended = next;
      a.onerror = () => { if (token !== speak.token) return; urOnlineFailed = true; pickVoices(); done(); };
      const pr = a.play();
      // the browser may refuse sound before the page is clicked: the words are still shown
      if (pr && pr.catch) pr.catch((e) => { if (token === speak.token && e && e.name !== "AbortError") done(); });
      warm(i);
    };
    next();
  }
  function speak(text, then, force, keepText) {
    const m = typeof text === "string" ? { en: text } : text;
    const wantUr = isUr() && !!m.ur;
    const say = $("#assistSay");
    if ($("#dlgAssist").open && !keepText) { say.textContent = T(m); say.lang = wantUr ? "ur" : "en"; say.dir = wantUr ? "rtl" : "ltr"; }
    // Urdu replies are spoken by an Urdu voice on the device, else by the online Urdu voice. They are never read by another language's voice.
    const v = wantUr ? urVoice : enVoice;
    const online = wantUr && !v && onlineUr();
    if ((!TTS && !online) || (!S.speak && !force) || (wantUr && !v && !online)) { if (then) setTimeout(then, wantUr && !v && !online ? 1200 : 300); return false; }
    stopSpeech();
    const spoken = wantUr ? urText(m.ur)
      : m.en.replace(/Rs /g, "rupees ").replace(/(\d) km\b/g, "$1 kilometres").replace(/(\d) m\b/g, "$1 metres").replace(/(\d) min\b/g, "$1 minutes").replace(/\bh (\d)/g, "hour $1");
    const chunks = chunksOf(spoken, online ? 190 : 160);
    const token = (speak.token = (speak.token || 0) + 1);
    $("#aMic").classList.add("speaking"); $("#aState").textContent = VL("speaking"); $("#dlgAssist").classList.add("is-speaking");
    let finished = false;
    const done = () => { if (token !== speak.token || finished) return; finished = true; clearTimeout(watchT); audioEl = null; $("#aMic").classList.remove("speaking"); $("#dlgAssist").classList.remove("is-speaking"); $("#aState").textContent = VL("ready"); if (then) then(); };
    if (online) { playOnline(chunks, token, done); return true; }
    // if the browser never says the speech ended (it happens with Google voices), carry on anyway
    watchT = setTimeout(done, 5000 + spoken.length * 90);
    // a short wait after cancel(): Chrome sometimes drops speech that starts at once
    setTimeout(() => {
      if (token !== speak.token) return;
      chunks.forEach((c, i) => {
        const u = new SpeechSynthesisUtterance(c);
        u.lang = v ? v.lang : "en-US";
        try { if (v) u.voice = v; } catch (e) { /* the language alone is enough */ }
        u.rate = 1; u.pitch = 1;
        if (i === chunks.length - 1) u.onend = u.onerror = done;
        TTS.speak(u);
      });
    }, 60);
    return true;
  }
  // The route as one natural spoken story: "first … then … finally …", with the total fare said once at the start.
  const UR_ORD = ["پہلا", "دوسرا", "تیسرا", "چوتھا", "پانچواں"];
  function routeSpeech(o, from, to, i, n) {
    const t = o.totals, en = [], ur = [];
    const chEn = t.transfers === 0 ? "no change" : t.transfers === 1 ? "one change" : t.transfers + " changes";
    const chUr = t.transfers === 0 ? "کوئی تبدیلی نہیں" : t.transfers === 1 ? "ایک تبدیلی" : t.transfers + " تبدیلیاں";
    en.push((i != null ? `Route ${i + 1} of ${n}: ` : "") + `about ${fmtMin(t.time)}, ${t.fare} rupees, ${chEn}.`);
    ur.push((i != null ? (UR_ORD[i] ? UR_ORD[i] + " راستہ: " : `راستہ ${i + 1}: `) : "") + `تقریباً ${urMin(t.time)}، کرایہ ${t.fare} روپے، ${chUr}۔`);
    const legs = o.legs, many = legs.length > 1;
    const lineEn = (l) => (l.line === "OL" ? "the Orange Line" : l.line === "MB" ? "the Metro Bus" : l.mode === "Feeder bus" ? "Speedo " + l.lineShort : "the " + l.lineShort + " bus");
    legs.forEach((l, idx) => {
      const last = idx === legs.length - 1, toSid = String(l.toId).split(":").pop();
      const cEn = !many ? "" : idx === 0 ? "First, " : last ? "Finally, " : "Then ", cUr = !many ? "" : idx === 0 ? "پہلے " : last ? "آخر میں " : "پھر ";
      const k = l.stopsList && l.stopsList.length;
      if (l.type === "walk" && last) {
        en.push(`${cEn}${cEn ? "walk" : "Walk"} ${fmtDist(l.walk)}, about ${fmtMin(l.time)}, and you arrive at ${to.label}.`);
        ur.push(`${cUr}${urDist(l.walk)} پیدل چلیں، تقریباً ${urMin(l.time)}، اور آپ ${urName(to)} پہنچ جائیں گے۔`);
      } else if (l.type === "walk") {
        en.push(`${cEn}${cEn ? "walk" : "Walk"} ${fmtDist(l.walk)} to ${stopLabel(toSid)}.`);
        ur.push(`${cUr}${urDist(l.walk)} پیدل چل کر ${urStop(toSid)} جائیں۔`);
      } else {
        en.push(`${cEn}${cEn ? "take" : "Take"} ${lineEn(l)} from ${stopLabel(l.fromId)} towards ${l.towards}, and get off at ${l.to} after ${k} ${k === 1 ? "stop" : "stops"}.` + (last ? ` You arrive at ${to.label}.` : ""));
        ur.push(`${cUr}${urStop(l.fromId)} سے ${urLine(l)} میں بیٹھیں، ${urByName(l.towards)} کی طرف، اور ${k} اسٹاپ کے بعد ${urStop(l.toId)} پر اتر جائیں۔` + (last ? ` آپ ${urName(to)} پہنچ جائیں گے۔` : ""));
      }
    });
    return msg(en.join(" "), ur.join(" "));
  }
  const joinMsg = (...parts) => msg(parts.map((p) => (typeof p === "string" ? p : p.en)).join(""), parts.map((p) => (typeof p === "string" ? p : p.ur || p.en)).join(""));
  const A = { step: "trip", opt: 0, rec: null, pendingTo: null, only: null, pending: null };
  // Places for voice: names, Urdu names and aliases, but not line names (so "Orange Line" is a way to travel, not a station)
  const VIX = NLU.index(D.landmarks.map((l) => ({ ref: PLACES.find((p) => p.id === l.id && p.kind === "Landmark"), keys: [l.name, l.ur].concat(l.aliases || []) }))
    .concat(Object.entries(D.stops).map(([id, s]) => ({ ref: PLACES.find((p) => p.id === id && p.kind !== "Landmark"), keys: [s.name, s.ur].concat(s.aliases || []) }))));
  function voiceMatch(text) { const m = NLU.match(VIX, text); return m ? m.ref : null; }
  const findPlace = (t) => (t ? voiceMatch(t) : null);
  // A road name: tell which lines have stops named after it (from the route data, nothing guessed)
  function roadLines(phrase) {
    const ws = NLU.words(phrase); if (!ws.some((w) => /^(road|rd|روڈ|سڑک|sarak)$/.test(w))) return null;
    const key = ws.filter((w) => !/^(road|rd|روڈ|سڑک|sarak)$/.test(w)); if (!key.length) return null;
    const sk = NLU.skel(key.join(" "));
    const stops = Object.entries(D.stops).filter(([id, s]) => [s.name, s.ur].concat(s.aliases || []).some((n) => n && NLU.words(n).some((w, i, a) => NLU.skel(a.slice(i, i + key.length).join(" ")) === sk)));
    if (!stops.length) return null;
    const lines = [...new Set(stops.flatMap(([id]) => linesAt(id).map((l) => l.short)))];
    return { name: stops[0][1].name.split(/[ (]/)[0], stops: stops.map(([, s]) => s.name), lines };
  }
  function nearestStop(p, only) {
    let best = null;
    Object.entries(D.stops).forEach(([id, s]) => {
      const ls = linesAt(id).filter((l) => !only || R.groupOf(l) === only); if (!ls.length) return;
      const d = R.distM(p, s); if (!best || d < best.d) best = { id, s, d, lines: ls.map((l) => l.short) };
    });
    return best;
  }
  function assistOpen() {
    const d = $("#dlgAssist"); if (!d.open) d.showModal();
    A.step = "trip"; A.pendingTo = null; A.pending = null; A.only = null; $("#assistCmds").hidden = true; $("#assistChips").hidden = false; $("#assistHeard").textContent = ""; $("#assistUnderstood").hidden = true;
    syncVoiceRadios(); pickVoices();
    // say up front which speech service will listen
    const tag = $("#sttTag"); if (tag) { if (canRecord()) showEngine(true); else tag.hidden = true; }
    const intro = joinMsg(msg("Where do you want to go? Say, for example: from Liberty to Badshahi Mosque.", "آپ کہاں جانا چاہتے ہیں؟ مثلاً کہیں: جوہر ٹاؤن سے لبرٹی مارکیٹ۔"),
      SR ? "" : msg(" Voice input is not supported in this browser, so please type your trip below.", " اس براؤزر میں آواز سے لکھنا ممکن نہیں، براہ کرم نیچے لکھیں۔"));
    // some browsers (Edge) list their voices a moment after the page loads; wait briefly so the Urdu voice is found
    const go = () => { pickVoices(); speak(intro, () => { if (SR && d.open) listen(); }); };
    if (TTS && !TTS.getVoices().length) { let done = false; const once = () => { if (!done) { done = true; go(); } }; TTS.addEventListener("voiceschanged", once, { once: true }); setTimeout(once, 1500); }
    else go();
    if (!SR) $("#assistInput").focus(); else $("#aMic").focus();
  }
  // A short soft tone tells the user "speak now", like phone assistants do
  let actx = null;
  function chime() {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === "suspended") actx.resume();
      const o = actx.createOscillator(), g = actx.createGain(), t0 = actx.currentTime;
      o.type = "sine"; o.frequency.setValueAtTime(660, t0); o.frequency.linearRampToValueAtTime(880, t0 + 0.12);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.12, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2);
      o.connect(g).connect(actx.destination); o.start(t0); o.stop(t0 + 0.22);
    } catch (e) { /* no sound is fine */ }
  }
  const stopListening = () => { const r = A.rec; A.rec = null; if (r) { try { r.abort(); } catch (e) {} } stopMic(); };
  // Messages for recognition errors, shared by both microphone buttons
  function recError(code) {
    if (code === "not-allowed" || code === "service-not-allowed") return msg("The microphone is blocked. Allow the microphone for this site in your browser settings, or type instead.", "مائیک بند ہے۔ براؤزر کی سیٹنگز میں اس سائٹ کو مائیک کی اجازت دیں، یا لکھیں۔");
    if (code === "audio-capture") return msg("No microphone was found. Connect a microphone, or type instead.", "کوئی مائیک نہیں ملا۔ مائیک جوڑیں، یا لکھیں۔");
    if (code === "network") return msg("Voice input needs an internet connection (your browser sends the audio to its speech service). Please type instead.", "آواز کے لیے انٹرنیٹ کی ضرورت ہے۔ براہ کرم لکھیں۔");
    if (code === "language-not-supported") return msg(`This browser cannot recognise ${isUr() ? "Urdu" : "English"} speech. Use Chrome or Edge, choose the other language, or type instead.`, "یہ براؤزر اردو آواز نہیں پہچان سکتا۔ کروم یا ایج استعمال کریں، یا لکھیں۔");
    if (code === "no-speech") return msg("I did not hear anything. Press the microphone and try again.", "کوئی آواز سنائی نہیں دی۔ مائیک دبائیں اور دوبارہ بولیں۔");
    return msg("Sorry, I did not catch that. Press the microphone and try again.", "معاف کیجیے، بات سمجھ نہیں آئی۔ مائیک دبائیں اور دوبارہ بولیں۔");
  }
  function listen(manual) {
    if ((!SR && !canRecord()) || (A.micBlocked && !manual)) { $("#assistInput").focus(); return; }
    stopSpeech();
    if (canRecord()) { stopListening(); return listenAI(); }
    try {
      stopListening();
      // Listens until you stop talking (about 1.5 seconds of quiet), not just to the first pause,
      // so "Liberty ... to Badshahi Mosque" is heard as one trip. Yes/no and route commands end at once.
      const quick = A.step === "confirm" || A.step === "route";
      const r = new SR(); A.rec = r; r.lang = recLang(); r.interimResults = true; r.maxAlternatives = 5; r.continuous = !quick;
      let finals = [], silenceT = null, ended = false;
      const maxT = setTimeout(() => finish(), 15000);
      $("#aMic").classList.add("on"); $("#aState").textContent = VL("listening"); chime();
      function finish() {
        if (ended) return; ended = true; clearTimeout(silenceT); clearTimeout(maxT);
        if (A.rec !== r) return; // stopped by the user or replaced
        A.rec = null; try { r.stop(); } catch (e) {} stopMic();
        if (!finals.length) { $("#aState").textContent = VL("pressMic"); return; }
        // the whole sentence: the best words of each piece, with every guess for the last piece
        const head = finals.slice(0, -1).map((f) => f[0]).join(" "), last = finals[finals.length - 1];
        const alts = last.map((t) => (head ? head + " " : "") + t);
        // and every guess for the whole sentence when it came in one piece
        handle(alts.filter((t, i) => t && alts.indexOf(t) === i), true);
      }
      r.onresult = (e) => {
        if (A.rec !== r || ended) return;
        finals = []; let interim = "";
        for (let i = 0; i < e.results.length; i++) {
          const res = e.results[i];
          if (res.isFinal) finals.push(Array.from(res).map((x) => x.transcript.trim()).filter(Boolean));
          else interim += res[0].transcript;
        }
        finals = finals.filter((f) => f.length);
        const shown = (finals.map((f) => f[0]).join(" ") + " " + interim).trim();
        if (shown) $("#assistHeard").textContent = VL("hearing") + ": “" + shown + "”";
        clearTimeout(silenceT);
        if (finals.length && !interim.trim()) silenceT = setTimeout(finish, quick ? 0 : 1500);
      };
      r.onerror = (e) => {
        if (A.rec !== r || ended) return;
        if (e.error === "no-speech" && finals.length) return finish();
        ended = true; clearTimeout(silenceT); clearTimeout(maxT); A.rec = null; stopMic();
        if (e.error === "not-allowed" || e.error === "service-not-allowed") A.micBlocked = true;
        if (e.error === "language-not-supported" && r.lang === "en-IN") { enRec = "en-US"; return setTimeout(() => listen(true), 50); }
        if (e.error === "aborted") return;
        const m = recError(e.error); speak(m, null, false, true); $("#aState").textContent = T(m);
      };
      r.onend = () => { if (A.rec !== r) { ended = true; clearTimeout(silenceT); clearTimeout(maxT); return; } finish(); };
      r.start();
    } catch (e) { stopMic(); speak(msg("Voice input could not start. Please type your trip.", "آواز شروع نہیں ہو سکی۔ براہ کرم اپنا سفر لکھیں۔")); }
  }
  /* ---------- speech AI: Groq Whisper through the app's server (/api/stt) ----------
     Used when the server has a Groq key. The trip is recorded until about 1.4 s of quiet, sent to the server,
     and Whisper writes it down (English or Urdu, with Lahore place names as spelling hints).
     The browser's own recogniser runs at the same time: it shows the words live, and its words are the backup
     if the AI is slow, out of free requests or offline. */
  const canRecord = () => !!(API.stt && !A.sttOff && navigator.onLine && navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  let micStream = null;
  async function getMic() {
    if (micStream && micStream.getAudioTracks().some((t) => t.readyState === "live")) return micStream;
    micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    return micStream;
  }
  const releaseMic = () => { if (micStream) { micStream.getTracks().forEach((t) => t.stop()); micStream = null; } };
  const showEngine = (ai) => { const t = $("#sttTag"); if (t) { t.hidden = false; t.textContent = ai ? (isUr() ? "آواز: Groq Whisper (AI)" : "Speech: Groq Whisper (AI)") : (isUr() ? "آواز: براؤزر" : "Speech: browser"); } };
  async function listenAI() {
    const job = {}; A.rec = job;
    const quick = A.step === "confirm" || A.step === "route";
    $("#aMic").classList.add("on"); $("#aState").textContent = VL("listening");
    let stream;
    try { stream = await getMic(); }
    catch (e) {
      if (A.rec !== job) return; A.rec = null; stopMic();
      const blocked = e && (e.name === "NotAllowedError" || e.name === "SecurityError"); if (blocked) A.micBlocked = true;
      const m = recError(blocked ? "not-allowed" : "audio-capture"); speak(m, null, false, true); $("#aState").textContent = T(m); return;
    }
    if (A.rec !== job) return;
    chime();
    // live words (and a backup) from the browser's recogniser
    let srFinals = [], sr = null;
    if (SR) {
      try {
        sr = new SR(); sr.lang = recLang(); sr.interimResults = true; sr.maxAlternatives = 3; sr.continuous = true;
        sr.onresult = (e) => {
          if (A.rec !== job) return;
          srFinals = []; let interim = "";
          for (let i = 0; i < e.results.length; i++) { const r = e.results[i]; if (r.isFinal) srFinals.push(Array.from(r).map((x) => x.transcript.trim()).filter(Boolean)); else interim += r[0].transcript; }
          srFinals = srFinals.filter((f) => f.length); srHeard = true;
          const shown = (srFinals.map((f) => f[0]).join(" ") + " " + interim).trim();
          if (shown) $("#assistHeard").textContent = VL("hearing") + ": “" + shown + "”";
        };
        sr.onerror = () => {}; sr.onend = () => {};
        sr.start();
      } catch (e) { sr = null; }
    }
    const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || "";
    let mr;
    try { mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined); } catch (e) { A.sttOff = true; A.rec = null; stopMic(); return listen(true); }
    const chunks = [];
    mr.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    // when did the speaking stop? the sound level is checked 16 times a second
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === "suspended") actx.resume();
    const src = actx.createMediaStreamSource(stream), an = actx.createAnalyser(); an.fftSize = 1024; src.connect(an);
    const buf = new Float32Array(an.fftSize);
    // the room's own noise is measured just after the start tone (median, so one click does not count),
    // and the browser's recogniser hearing words also counts as speech (quiet voices, low microphones)
    let spoke = false, quietSince = 0, noise = 0.004, peak = 0, cancelled = false, srHeard = false;
    const base = [], t0 = performance.now();
    const stopAll = () => { clearInterval(iv); try { src.disconnect(); } catch (e) {} if (sr) { try { sr.stop(); } catch (e) {} } };
    job.abort = () => { cancelled = true; stopAll(); if (sr) { try { sr.abort(); } catch (e) {} } try { if (mr.state !== "inactive") mr.stop(); } catch (e) {} };
    const iv = setInterval(() => {
      an.getFloatTimeDomainData(buf); let sum = 0; for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
      const rms = Math.sqrt(sum / buf.length), now = performance.now(), el = now - t0;
      if (el < 300) return; // the start tone
      if (el < 650) { base.push(rms); if (base.length >= 5) noise = base.slice().sort((a, b) => a - b)[base.length >> 1]; }
      peak = Math.max(peak, rms);
      const loud = rms > Math.max(0.01, Math.min(noise * 3, 0.04));
      if (loud || (srHeard && !spoke)) { spoke = true; quietSince = 0; } else if (spoke && !quietSince) quietSince = now;
      const quietFor = quietSince ? now - quietSince : 0;
      if ((spoke && quietFor > (quick ? 900 : 1400)) || el > 12000 || (!spoke && el > 7000)) { stopAll(); try { mr.stop(); } catch (e) {} }
    }, 60);
    mr.onstop = async () => {
      if (cancelled || A.rec !== job) return;
      stopMic();
      const head = srFinals.slice(0, -1).map((f) => f[0]).join(" "), last = srFinals[srFinals.length - 1] || [];
      const backup = last.map((t) => (head ? head + " " : "") + t);
      if (!spoke && !srHeard && peak <= 0.006 && !backup.length) { A.rec = null; const m = recError("no-speech"); speak(m, null, false, true); $("#aState").textContent = T(m); return; }
      $("#aState").textContent = VL("thinking");
      let text = "";
      if (spoke || srHeard || peak > 0.006) {
        try {
          const blob = new Blob(chunks, { type: (mr.mimeType || mime || "audio/webm").split(";")[0] });
          const c = new AbortController(), t = setTimeout(() => c.abort(), 9000);
          const r = await fetch("api/stt?lang=" + (isUr() ? "ur" : "en"), { method: "POST", headers: { "Content-Type": blob.type }, body: blob, signal: c.signal });
          clearTimeout(t);
          const j = await r.json().catch(() => ({}));
          if (r.ok) text = String(j.text || "").trim();
          else if (r.status === 429 || r.status === 503) A.sttOff = true; // free limit used up or no key: the browser listens from now on
        } catch (e) { /* slow or offline: use the browser's words */ }
      }
      // Whisper sometimes writes the hint list or "thank you" for a breath: ignore those
      if (/places:|جگہیں:|^(thank you|thanks|you|bye)\.?$/i.test(text)) text = "";
      if (A.rec !== job) return; A.rec = null;
      showEngine(!!text);
      const alts = [text].concat(backup).filter((t, i, a) => t && a.indexOf(t) === i);
      if (!alts.length) { const m = recError(""); speak(m, null, false, true); $("#aState").textContent = T(m); return; }
      handle(alts, true);
    };
    mr.start(250);
  }
  const stopMic = () => { $("#aMic").classList.remove("on"); if ($("#aState").textContent === VL("listening")) $("#aState").textContent = VL("ready"); };
  const cmdOf = (t) => NLU.command(t);
  const modeMsg = (only) => (only ? msg(" by " + MODE_NAME[only].en, "، " + MODE_NAME[only].ur + " سے") : msg("", ""));
  function setOnly(only) {
    A.only = only || null;
    const r = $(`input[name="only"][value="${only || "any"}"]`); if (r) r.checked = true;
  }
  async function handle(alts, spoken) {
    const heard = alts[0];
    $("#assistHeard").textContent = VL("youSaid") + ": “" + heard + "”";
    $("#assistHeard").dir = "auto";
    if (A.step === "confirm") {
      const a = alts.map(NLU.answer).find(Boolean);
      if (a === "yes") return doPending();
      if (a === "no") { A.step = "trip"; A.pending = null; $("#assistUnderstood").hidden = true; return speak(msg("OK. Say your trip again, or edit the text and press Go.", "ٹھیک ہے۔ اپنا سفر دوبارہ بولیں، یا لکھا ہوا درست کر کے Go دبائیں۔"), listen); }
    }
    if (A.step === "route") { const c = alts.map(cmdOf).find(Boolean); if (c) return command(c); }
    if (A.step === "from") {
      const q = NLU.parse(heard);
      if (q.fromHere || isHere(heard)) return useHere();
      const p = alts.map((a) => findPlace(NLU.parse(a).to || a)).find(Boolean) || await lookUp(NLU.parse(heard).to || heard);
      if (!p) return speak(msg(`I could not find ${heard}. Say the name of a station or landmark, or say my location.`, `مجھے ${nm(heard)} نہیں ملا۔ کسی اسٹیشن یا مشہور جگہ کا نام بولیں، یا کہیں: میری لوکیشن۔`), listen);
      setPlace("from", p); return plan(A.pendingTo);
    }
    // a trip: from, to, way to travel, or "nearest stop"
    let best = null;
    for (const a of alts) {
      const q = NLU.parse(a);
      let to = q.to ? findPlace(q.to) : null, from = q.fromHere ? "here" : q.from ? findPlace(q.from) : null;
      // two places with no "to" heard between them: "Liberty Badshahi Mosque"
      if (q.to && !q.from && !q.fromHere) { const sp = NLU.split(VIX, q.to); if (sp) { from = sp.from.ref; to = sp.to.ref; q.from = "·"; } }
      const score = (to ? 2 : 0) + (from || !q.from ? 1 : 0) + (from ? 0.5 : 0) + (q.only || q.nearest ? 1 : 0);
      if (!best || score > best.score) best = { q, to, from, score };
    }
    const { q } = best; let { to, from } = best;
    if (q.only) setOnly(q.only);
    if (q.nearest) return nearest(q.only || A.only);
    if (!q.to && !q.from) {
      if (alts.some((a) => NLU.answer(a) === "yes")) {
        if (A.pending) return doPending();
        if (S.sel.from && S.sel.to) return plan(S.sel.to);
        return speak(msg("Tell me where you want to go, for example: Liberty to Badshahi Mosque.", "بتائیں آپ کہاں جانا چاہتے ہیں، مثلاً: لبرٹی سے بادشاہی مسجد۔"), listen);
      }
      if (q.only) return speak(joinMsg(msg("OK, I will only use ", "ٹھیک ہے، صرف "), msg(MODE_NAME[q.only].en, MODE_NAME[q.only].ur), msg(". Where do you want to go?", " استعمال ہو گی۔ آپ کہاں جانا چاہتے ہیں؟")), listen);
      return speak(msg(`Sorry, I could not find a place in “${heard}”. Try a station or landmark name, like Minar-e-Pakistan.`, `معاف کیجیے، “${nm(heard)}” میں کوئی جگہ نہیں ملی۔ کسی اسٹیشن یا مشہور جگہ کا نام بولیں، جیسے مینار پاکستان۔`), listen);
    }
    if (q.to && !to) {
      const road = roadLines(q.to);
      if (road) return speak(msg(`Stops named ${road.name} are served by: ${road.lines.join(", ")}. Say where you want to go, for example ${road.stops[0]}.`,
        `${nm(road.name)} والے اسٹاپس پر یہ روٹس چلتے ہیں: ${road.lines.map((x) => nm(x)).join("، ")}۔ بتائیں آپ کہاں جانا چاہتے ہیں، مثلاً ${nm(road.stops[0])}۔`), listen);
      to = await lookUp(q.to);
    }
    if (q.from && !from) from = await lookUp(q.from);
    if (!to) return speak(msg(`Sorry, I could not find “${q.to || heard}”. Try a station or landmark name, like Minar-e-Pakistan.`, `معاف کیجیے، “${nm(q.to || heard)}” نہیں ملا۔ کسی اسٹیشن یا مشہور جگہ کا نام بولیں، جیسے مینار پاکستان۔`), listen);
    A.pending = { to, from, missed: q.from && !from ? q.from : null };
    // Places that were clearly understood are searched at once, spoken or typed. Only a guessed name
    // ("Did you mean …?") waits for a yes, so a wrong guess never runs a search.
    const guessed = GUESSED.has(to) || (from && from !== "here" && GUESSED.has(from));
    if (guessed) {
      A.step = "confirm"; $("#assistInput").value = heard;
      const u = $("#assistUnderstood"); u.hidden = false;
      const fromTxt = from === "here" ? VL("myLoc") : from ? (isUr() ? urText(urName(from)) : from.label) : null, toTxt = isUr() ? urText(urName(to)) : to.label;
      const modeTxt = A.only ? (isUr() ? urText(MODE_NAME[A.only].ur) : MODE_NAME[A.only].en.replace(/^the /, "")) : "";
      u.innerHTML = isUr() ? `<strong>${VL("understood")}:</strong> ${fromTxt ? esc(fromTxt) + " سے " : ""}${esc(toTxt)} تک${modeTxt ? "، " + esc(modeTxt) + " سے" : ""}${fromTxt ? "" : "۔ " + VL("noStart")}۔ <span class="fine">${VL("confirmHint")}</span>`
        : `<strong>${VL("understood")}:</strong> ${fromTxt ? "From " + esc(fromTxt) : VL("noStart")} → To ${esc(toTxt)}${modeTxt ? " · by " + esc(modeTxt) : ""}. <span class="fine">${VL("confirmHint")}</span>`;
      u.dir = isUr() ? "rtl" : "ltr";
      const fromEn = from === "here" ? "from your location " : from ? "from " + from.label + " " : "", fromUr = from === "here" ? "آپ کی لوکیشن سے " : from ? urName(from) + " سے " : "";
      const lead = guessed ? msg(`Did you mean ${fromEn}to ${to.label}`, `کیا آپ کا مطلب ہے: ${fromUr}${urName(to)} تک`) : msg(`I heard: ${fromEn}to ${to.label}`, `میں نے سنا: ${fromUr}${urName(to)} تک`);
      return speak(joinMsg(lead, modeMsg(A.only), msg(guessed ? "? Say yes to search, or no to try again." : ". Shall I search?", guessed ? "؟ تلاش کے لیے ہاں کہیں، یا دوبارہ بولنے کے لیے نہیں۔" : "۔ کیا میں راستہ تلاش کروں؟")), listen);
    }
    return doPending();
  }
  // Unknown names: ask the free address search (OpenStreetMap) when online
  // If that finds nothing, take the closest-sounding station or landmark as a guess (the user is asked "Did you mean …?").
  const GUESSED = new WeakSet();
  async function lookUp(name) {
    if (!name) return null;
    // a name that sounds very close to a known station or landmark is taken before the address search,
    // so a badly heard "badsha masjid" does not turn into some street of a similar name
    const strong = NLU.suggest(VIX, name, 0.8);
    if (strong && strong.ref) { GUESSED.add(strong.ref); return strong.ref; }
    if (navigator.onLine) { try { const r = await geocode(name); if (r[0]) return r[0]; } catch (e) { /* use a guess */ } }
    const g = NLU.suggest(VIX, name), p = g && g.ref;
    if (p) GUESSED.add(p);
    return p || null;
  }
  function doPending() {
    const p = A.pending; if (!p) return; A.pending = null; $("#assistUnderstood").hidden = true;
    setPlace("to", p.to);
    if (p.from === "here") return (A.pendingTo = p.to, useHere());
    if (p.from) { setPlace("from", p.from); return plan(p.to); }
    A.pendingTo = p.to; A.step = "from";
    speak(joinMsg(msg(`Going to ${p.to.label}.`, `${urName(p.to)} جانا ہے۔`), p.missed ? msg(` I could not find ${p.missed}.`, ` مجھے ${nm(p.missed)} نہیں ملا۔`) : "",
      msg(" Where are you starting from? Say a place, or say my location.", " آپ کہاں سے شروع کر رہے ہیں؟ جگہ کا نام بولیں، یا کہیں: میری لوکیشن۔")), listen);
  }
  const isHere = (t) => NLU.parse(t).fromHere || /\b(my location|current location|here|where i am)\b|میرا مقام|یہاں/i.test(t);
  function nearest(only) {
    speak(msg("Finding your location.", "آپ کی لوکیشن تلاش کی جا رہی ہے۔"));
    locate("from", () => {
      const n = nearestStop(S.sel.from, only); A.step = "trip";
      if (!n) return speak(msg("I could not find a stop near you.", "آپ کے قریب کوئی اسٹاپ نہیں ملا۔"), listen);
      const kind = only ? MODE_NAME[only] : { en: "stop", ur: "اسٹاپ" };
      speak(msg(`The nearest ${only ? kind.en.replace(/^the /, "") + " stop" : "stop"} is ${n.s.name}, about ${fmtDist(n.d * 1.25)} walk. Lines: ${n.lines.join(", ")}. Where do you want to go?`,
        `قریب ترین ${only ? kind.ur + " کا اسٹاپ" : "اسٹاپ"} ${nm(n.s.name, n.s.ur)} ہے، تقریباً ${urDist(n.d * 1.25)} پیدل۔ روٹس: ${n.lines.map((x) => nm(x)).join("، ")}۔ آپ کہاں جانا چاہتے ہیں؟`), listen);
    }, (m) => { A.step = "trip"; speak(m + " Say a place instead.", listen); });
  }
  function useHere() {
    speak(msg("Finding your location.", "آپ کی لوکیشن تلاش کی جا رہی ہے۔"));
    locate("from", () => plan(A.pendingTo || S.sel.to), (m) => { A.step = "from"; speak(m + " Say a starting place instead.", listen); });
  }
  function plan(to) {
    if (!S.sel.from || !to) return;
    if (R.distM(S.sel.from, to) < 50) { A.step = "trip"; return speak(msg("The start and destination are the same place. Please say a different trip.", "شروع اور منزل ایک ہی جگہ ہیں۔ براہ کرم کوئی اور سفر بتائیں۔"), listen); }
    A.step = "searching"; speak(msg("Finding routes from " + S.sel.from.label + " to " + to.label + ".", urName(S.sel.from) + " سے " + urName(to) + " تک راستے تلاش کیے جا رہے ہیں۔"));
    S.onResult = (res) => {
      if (!$("#dlgAssist").open) return;
      if (!res.options.length) { A.step = "trip"; return speak(joinMsg(msg("Sorry, I could not find a public transport route for this trip", "معاف کیجیے، اس سفر کے لیے پبلک ٹرانسپورٹ کا راستہ نہیں ملا"), modeMsg(A.only), msg(". Try a nearby landmark or station.", "۔ کسی قریبی اسٹیشن یا جگہ کا نام آزمائیں۔")), listen); }
      A.step = "route"; A.opt = 0; $("#assistCmds").hidden = false; $("#assistChips").hidden = true; sayOption(true);
    };
    runSearch($('input[name="pref"]:checked').value, undefined, A.only || onlyNow());
  }
  function sayOption(first) {
    const P = S.plan, o = P.result.options[A.opt], n = P.result.options.length;
    $$("#resultsList .opt-select")[A.opt] && $$("#resultsList .opt-select")[A.opt].click();
    const pre = first ? msg(`I found ${n} ${n === 1 ? "route" : "routes"}. ${P.result.rerouted.length ? "Routes avoid a closed station because of a service alert. " : ""}`,
      `${n} ${n === 1 ? "راستہ" : "راستے"} ملے۔ ${P.result.rerouted.length ? "سروس الرٹ کی وجہ سے بند اسٹیشن سے بچا گیا ہے۔ " : ""}`) : "";
    speak(joinMsg(pre, routeSpeech(o, P.from, P.to, A.opt, n), msg(" You can say repeat, next, save, or new trip.", " آپ کہہ سکتے ہیں: دوبارہ، اگلا، محفوظ، یا نیا سفر۔")), listen);
  }
  function command(c) {
    const P = S.plan;
    if (c === "repeat") return sayOption(false);
    if (c === "next") { const n = P.result.options.length; if (n < 2) return speak(msg("There is only one route for this trip. Say repeat, save, new trip, or stop.", "اس سفر کا ایک ہی راستہ ہے۔ کہیں: دوبارہ، محفوظ، نیا، یا بند۔"), listen); A.opt = (A.opt + 1) % n; return sayOption(false); }
    if (c === "save") {
      const o = P.result.options[A.opt];
      if (!S.savedCards.find((x) => x.option.signature === o.signature && x.from.label === P.from.label && x.to.label === P.to.label)) { S.savedCards.unshift({ id: "c" + Date.now(), savedAt: Date.now(), from: P.from, to: P.to, option: o, pref: P.pref }); store.set("cards", S.savedCards); }
      return speak(msg("Saved. You can open it later from Saved, even offline. Say repeat, next, new trip, or stop.", "محفوظ ہو گیا۔ آپ اسے بعد میں Saved سے کھول سکتے ہیں، انٹرنیٹ کے بغیر بھی۔ کہیں: دوبارہ، اگلا، نیا، یا بند۔"), listen);
    }
    if (c === "new") return assistOpen();
    if (c === "stop") { stopSpeech(); return $("#dlgAssist").close(); }
  }
  // Voice settings: input and reply languages are independent of each other and of the screen language
  function syncVoiceRadios() {
    $$('input[name="vl"]').forEach((r) => (r.checked = r.value === S.voiceLang));
    pickVoices(); applyVoiceUI();
  }
  // Puts the voice window's words in the chosen language
  function applyVoiceUI() {
    const d = $("#dlgAssist"); d.lang = isUr() ? "ur" : "en"; d.dir = isUr() ? "rtl" : "ltr";
    $("#assistTitle").textContent = VL("title");
    $('label[for="assistInput"]').textContent = VL("typeIt");
    $("#assistInput").placeholder = VL("placeholder");
    $("#assistForm button[type=submit]").textContent = VL("go");
    $$("[data-cmd]").forEach((b) => (b.textContent = VL(b.dataset.cmd)));
    $("#vlLbl").textContent = VL("lang");
    $("#assistHelp").textContent = VL("help");
    $("#assistMoreLbl").textContent = VL("more");
    $$("#assistChips .chip").forEach((b) => { b.textContent = isUr() ? b.dataset.ur : b.dataset.to; b.lang = isUr() ? "ur" : "en"; });
    const st = $("#aState"); if (["Ready", "تیار"].includes(st.textContent)) st.textContent = VL("ready");
  }
  function setVoiceLang(l) {
    S.voiceLang = l === "ur" ? "ur" : "en"; store.set("voiceLang", S.voiceLang);
    syncVoiceRadios();
  }
  $("#aMic").onclick = () => listen(true);
  $("#assistInput").addEventListener("input", stopListening);
  $$("[data-cmd]").forEach((b) => (b.onclick = () => command(b.dataset.cmd)));
  // Example places: one tap asks for a trip there (the assistant then asks where you start)
  $$("#assistChips .chip").forEach((b) => (b.onclick = () => {
    stopListening(); A.step = "trip"; A.pending = null; $("#assistUnderstood").hidden = true;
    handle([isUr() ? b.dataset.ur + " جانا ہے" : "to " + b.dataset.to], false);
  }));
  $$('input[name="vl"]').forEach((r) => (r.onchange = () => {
    setVoiceLang(r.value);
    // say the current question again in the new language
    if ($("#dlgAssist").open && A.step === "trip" && !S.plan) assistOpen(); else if (A.rec) listen(true);
  }));
  $("#assistForm").addEventListener("submit", (e) => {
    e.preventDefault(); stopListening(); const v = $("#assistInput").value.trim(); if (!v) return;
    $("#assistInput").value = "";
    if (A.step === "confirm") { A.step = "trip"; A.pending = null; $("#assistUnderstood").hidden = true; }
    const c = A.step === "route" && cmdOf(v); c ? command(c) : handle([v], false);
  });
  $("#dlgAssist").addEventListener("close", () => { stopListening(); stopSpeech(); S.onResult = null; stopMic(); releaseMic(); });
  ["#btnVoice", "#btnVoice2", "#btnVoice3", "#skipVoice"].forEach((id) => ($(id).onclick = () => { menu.hidden = true; menuBtn.setAttribute("aria-expanded", "false"); assistOpen(); }));
  document.addEventListener("keydown", (e) => { if (e.altKey && (e.key === "v" || e.key === "V" || e.code === "KeyV")) { e.preventDefault(); assistOpen(); } });

  /* ---------- voice (STN-2): the microphone in the From and To boxes ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, voiceField = "to";
  $$("[data-voice]").forEach((b) => (b.onclick = () => openVoice(b.dataset.voice)));
  function openVoice(field) {
    voiceField = field; $("#voiceTitle").textContent = VL(field === "from" ? "speakStart" : "speakDest");
    $("#dlgVoice").showModal();
    voiceState(SR ? "intro" : "unsupported");
  }
  const endRec = () => { const r = rec; rec = null; if (r) { try { r.abort(); } catch (e) {} } };
  $("#dlgVoice").addEventListener("close", endRec);
  function voiceState(st, data) {
    const b = $("#voiceBody"), dlg = $("#dlgVoice");
    dlg.lang = isUr() ? "ur" : "en"; dlg.dir = isUr() ? "rtl" : "ltr";
    $("#voiceTitle").textContent = VL(voiceField === "from" ? "speakStart" : "speakDest");
    if (st === "unsupported") b.innerHTML = `<p class="error">${VL("unsupported")}</p><div class="dlg-actions"><button class="primary" id="vType">${VL("typeInstead")}</button></div>`;
    else if (st === "intro") {
      b.innerHTML = `<p>${VL("vIntro")}</p>
        <div class="seg" role="radiogroup" aria-label="${VL("lang")}"><input type="radio" name="vlang" id="vEn" value="en" ${!isUr() ? "checked" : ""}><label for="vEn">English</label><input type="radio" name="vlang" id="vUr" value="ur" ${isUr() ? "checked" : ""}><label for="vUr" lang="ur">اردو</label></div>
        <p class="fine">${VL("vPrivacy")}</p>
        <div class="dlg-actions"><button class="secondary" id="vType">${VL("typeInstead")}</button><button class="primary" id="vStart">${VL("start")}</button></div>`;
      $$('input[name="vlang"]').forEach((r) => (r.onchange = () => { setVoiceLang(r.value); voiceState("intro"); $("#" + (isUr() ? "vUr" : "vEn")).focus(); }));
      $("#vStart").onclick = startListening; if (!b.contains(document.activeElement)) $("#vStart").focus();
    } else if (st === "listening") {
      b.innerHTML = `<div class="micwrap"><div class="mic on" aria-hidden="true">${ICON.mic}</div></div><p class="heard">${VL("listening")}</p><p class="fine" id="vInterim" dir="auto" style="text-align:center">${VL("example")}</p><div class="dlg-actions"><button class="secondary" id="vStop">${VL("stop")}</button></div>`;
      $("#vStop").onclick = () => { endRec(); voiceState("intro"); };
    } else if (st === "confirm") {
      const pl = data.place, plName = pl ? (isUr() && pl.ur ? pl.ur : pl.label) : "";
      b.innerHTML = `<label for="vHeard">${VL("weHeard")}</label><div class="assist-row"><input id="vHeard" type="text" dir="auto" value="${esc(data.heard)}"><button class="secondary" id="vRecheck" type="button">${VL("check")}</button></div>
        ${pl ? `<p class="heard">${esc(plName)}${!isUr() && pl.ur ? ` <span lang="ur" dir="rtl">${esc(pl.ur)}</span>` : isUr() && pl.ur ? ` <span lang="en" dir="ltr">${esc(pl.label)}</span>` : ""}</p><p style="text-align:center">${VL("rightPlace")}</p>` : `<p class="error">${esc(T(data.note))}</p>`}
        <div class="dlg-actions"><button class="secondary" id="vRetry">${VL(pl ? "noRetry" : "retry")}</button>${pl ? `<button class="primary" id="vYes">${VL("yesUse")}</button>` : ""}</div>`;
      $("#vRetry").onclick = startListening;
      $("#vRecheck").onclick = () => matchHeard([$("#vHeard").value]);
      $("#vHeard").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); matchHeard([$("#vHeard").value]); } });
      if (pl) { $("#vYes").onclick = () => { setPlace(voiceField, pl, true); $("#dlgVoice").close(); }; $("#vYes").focus(); } else $("#vHeard").focus();
    } else if (st === "error") {
      b.innerHTML = `<p class="error">${esc(T(data))}</p><div class="dlg-actions"><button class="secondary" id="vType">${VL("typeInstead")}</button><button class="primary" id="vRetry">${VL("retry")}</button></div>`;
      $("#vRetry").onclick = startListening; $("#vRetry").focus();
    }
    const t = $("#vType"); if (t) t.onclick = () => { $("#dlgVoice").close(); F[voiceField].input.focus(); };
  }
  async function matchHeard(alts) {
    const heard = alts[0];
    let place = null;
    for (const a of alts) { const q = NLU.parse(a); place = findPlace(q.to || q.from || a) || findPlace(a); if (place) break; }
    if (!place) { const q = NLU.parse(heard); place = await lookUp(q.to || q.from || heard); }
    voiceState("confirm", { heard, place, note: place ? null : msg(`We heard “${heard}” but could not match it to a place. Edit the words and press Check, try again, or type it.`, `ہم نے “${heard}” سنا لیکن کوئی جگہ نہیں ملی۔ الفاظ درست کر کے جانچیں دبائیں، دوبارہ کوشش کریں، یا لکھیں۔`) });
  }
  function startListening() {
    try {
      endRec();
      const r = new SR(); rec = r; r.lang = recLang(); r.interimResults = true; r.maxAlternatives = 5; r.continuous = false;
      let got = false;
      r.onresult = (e) => {
        if (rec !== r) return;
        const res = e.results[e.results.length - 1];
        if (!res.isFinal) { const el = $("#vInterim"); if (el) el.textContent = "“" + res[0].transcript + "”"; return; }
        got = true; rec = null; matchHeard(Array.from(res).map((a) => a.transcript));
      };
      r.onerror = (e) => { if (rec !== r) return; got = true; rec = null; if (e.error !== "aborted") voiceState("error", recError(e.error)); };
      r.onend = () => { if (rec === r) rec = null; if (!got && $("#dlgVoice").open && $("#voiceBody .mic")) voiceState("error", msg(UI.timeout[0], UI.timeout[1])); };
      r.start(); voiceState("listening");
    } catch (e) { voiceState("error", msg("Voice input could not start. Please type instead.", "آواز شروع نہیں ہو سکی۔ براہ کرم لکھیں۔")); }
  }

  /* ---------- offline + service worker ---------- */
  let netTimer;
  const updOnline = (changed) => {
    const b = $("#netBanner"); $("#offlineBadge").hidden = navigator.onLine; clearTimeout(netTimer);
    if (!navigator.onLine) { b.className = "netbanner"; b.textContent = "You are offline. You can still plan trips between stations and landmarks and open saved route cards. Address search, voice and new map areas need internet."; b.hidden = false; }
    else if (changed) { b.className = "netbanner ok"; b.textContent = "Back online."; b.hidden = false; mapStatus(""); netTimer = setTimeout(() => (b.hidden = true), 3000); detectApi().then(() => ($("#apiStatus").textContent = API.on ? "Connected to server" : "Running on your device (no server)")); }
    else b.hidden = true;
  };
  window.addEventListener("online", () => updOnline(true));
  window.addEventListener("offline", () => updOnline(true));
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});

  /* ---------- start ---------- */
  $("#dataNote").textContent = D.dataNote;
  applySettings(); updOnline(false); initMap(); renderPopular(); renderPlanExtras();
  detectApi().then(async () => {
    $("#apiStatus").textContent = API.on ? "Connected to server" : "Running on your device (no server)";
    if (API.on) {
      try { const j = await apiGet("api/alerts"); S.activeAlerts = new Set(j.alerts.filter((a) => a.active).map((a) => a.id)); renderAlertBanner(); drawNetwork(); if (location.hash === "#alerts") renderAlerts(); } catch (e) {}
    }
    readSharedTrip();
  });
  route();
})();
