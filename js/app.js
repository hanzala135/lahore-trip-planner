/* Lahore Trip Planner: UI layer. Screens and transitions follow the STNs (Design_Flows_STN.md). */
(function () {
  "use strict";
  const D = window.TP_DATA, R = window.TP_ROUTER;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = {
    get: (k, d) => { try { const v = localStorage.getItem("tp_" + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: (k, v) => { try { localStorage.setItem("tp_" + k, JSON.stringify(v)); } catch (e) {} }
  };
  const fmtMin = (m) => { m = Math.max(1, Math.round(m)); return m < 60 ? m + " min" : Math.floor(m / 60) + " h " + (m % 60) + " min"; };
  const fmtDist = (m) => (m < 1000 ? Math.round(m / 10) * 10 + " m" : (m / 1000).toFixed(1) + " km");
  const PREF_LABEL = { fastest: "Fastest", cheapest: "Cheapest", fewest: "Fewest changes" };
  const inLahore = (p) => p.lat >= 31.30 && p.lat <= 31.75 && p.lng >= 74.10 && p.lng <= 74.60;

  /* ---------- backend API (Node.js server). If it is not running, the app routes in the browser. ---------- */
  const API = { on: false };
  async function apiGet(path, opts) {
    const r = await fetch(path, opts); let j = {};
    try { j = await r.json(); } catch (e) {}
    if (!r.ok) throw new Error(j.error || "Server error " + r.status);
    return j;
  }
  async function detectApi() {
    if (!location.protocol.startsWith("http")) return;
    try {
      const c = new AbortController(); const t = setTimeout(() => c.abort(), 1500);
      const j = await apiGet("api/health", { signal: c.signal }); clearTimeout(t); API.on = j.ok === true;
    } catch (e) { API.on = false; }
  }

  /* ---------- state ---------- */
  const S = {
    sel: { from: null, to: null },
    lastField: "from",
    savedPlaces: store.get("places", []),
    savedCards: store.get("cards", []),
    activeAlerts: new Set(store.get("alerts", D.alerts.filter((a) => a.activeByDefault).map((a) => a.id))),
    textSize: store.get("textSize", 1),
    hc: store.get("hc", false),
    plan: null,       // { from, to, pref, result }
    detail: null      // { option, from, to, cardId? }
  };

  /* ---------- searchable places ---------- */
  const lineNamesAt = (sid) => D.lines.filter((l) => l.stops.includes(sid)).map((l) => l.short);
  const PLACES = D.landmarks.map((l) => ({ id: l.id, label: l.name, ur: l.ur, lat: l.lat, lng: l.lng, kind: "Landmark", keys: [l.name, l.ur].concat(l.aliases || []) }))
    .concat(Object.entries(D.stops).map(([id, s]) => ({ id, label: s.name + " station", ur: s.ur, lat: s.lat, lng: s.lng, kind: lineNamesAt(id).join(", "), keys: [s.name, s.name + " station", s.ur] })));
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

  // Fuzzy match for voice transcripts (Urdu or English)
  function lev(a, b) {
    const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i].concat(Array(n).fill(0)));
    for (let j = 1; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[m][n];
  }
  function voiceMatch(text) {
    const t = norm(text); let best = null;
    PLACES.forEach((p) => p.keys.forEach((k) => {
      const n = norm(k); if (!n) return;
      let score = t.includes(n) || n.includes(t) ? 1 : 1 - lev(t, n) / Math.max(t.length, n.length);
      if (!best || score > best.score) best = { p, score };
    }));
    return best && best.score >= 0.6 ? best.p : null;
  }

  /* ---------- toast with optional undo ---------- */
  let toastTimer;
  function toast(msg, undo) {
    const el = $("#toast");
    el.innerHTML = `<span>${esc(msg)}</span>` + (undo ? `<button type="button">Undo</button>` : "");
    el.hidden = false; clearTimeout(toastTimer);
    if (undo) $("button", el).onclick = () => { undo(); el.hidden = true; clearTimeout(toastTimer); };
    toastTimer = setTimeout(() => (el.hidden = true), 5000);
  }

  /* ---------- settings: text size + contrast ---------- */
  function applySettings() {
    const h = document.documentElement;
    h.classList.remove("t2", "t3"); if (S.textSize === 2) h.classList.add("t2"); if (S.textSize === 3) h.classList.add("t3");
    h.classList.toggle("hc", S.hc);
    $("#btnContrast").setAttribute("aria-pressed", String(S.hc));
    $("#btnText").setAttribute("aria-label", "Text size: " + ["", "Normal", "Large", "Extra large"][S.textSize] + ". Press to change.");
  }
  $("#btnText").onclick = () => { S.textSize = (S.textSize % 3) + 1; store.set("textSize", S.textSize); applySettings(); toast("Text size: " + ["", "Normal", "Large", "Extra large"][S.textSize]); };
  $("#btnContrast").onclick = () => { S.hc = !S.hc; store.set("hc", S.hc); applySettings(); toast(S.hc ? "High contrast on" : "High contrast off"); };

  /* ---------- views / navigation (hash based, so browser Back works) ---------- */
  const VIEWS = ["plan", "results", "detail", "saved", "alerts", "help"];
  let firstShow = true;
  function show(view) {
    VIEWS.forEach((v) => ($("#view-" + v).hidden = v !== view));
    const navKey = view === "detail" && S.detail && S.detail.cardId ? "saved" : ["results", "detail"].includes(view) ? "plan" : view;
    $$(".bottomnav a").forEach((a) => (a.dataset.nav === navKey ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    // move focus to the new screen's heading (screen readers announce it), but not on first page load,
    // so the "Skip to main content" link stays the first Tab stop
    const h = $("#view-" + view + " h2"); if (h && !firstShow) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
    firstShow = false;
    window.scrollTo(0, 0);
  }
  function route() {
    const h = location.hash.slice(1) || "plan";
    if (h === "help-data") { show("help"); const d = $("#help-data"); d.open = true; d.scrollIntoView(); return; }
    if (h.startsWith("card-")) { const c = S.savedCards.find((x) => x.id === h.slice(5)); if (!c) return go("saved"); S.detail = { option: c.option, from: c.from, to: c.to, cardId: c.id, savedAt: c.savedAt }; renderDetail(); return show("detail"); }
    if (h === "results" && !S.plan) return go("plan");
    if (h === "detail" && !S.detail) return go(S.plan ? "results" : "plan");
    if (h === "saved") renderSaved();
    if (h === "alerts") renderAlerts();
    if (h === "plan") renderPlanExtras();
    if (h === "detail") renderDetail();
    show(VIEWS.includes(h) ? h : "plan");
  }
  const go = (h) => { if (location.hash === "#" + h) route(); else location.hash = h; };
  window.addEventListener("hashchange", route);
  $$("[data-go]").forEach((b) => (b.onclick = () => go(b.dataset.go)));
  $("#detailBack").onclick = () => go(S.detail && S.detail.cardId ? "saved" : "results");

  /* ---------- combobox (autocomplete) ---------- */
  const F = {
    from: { input: $("#inFrom"), list: $("#listFrom"), err: $("#errFrom"), clear: $('[data-clear="from"]') },
    to: { input: $("#inTo"), list: $("#listTo"), err: $("#errTo"), clear: $('[data-clear="to"]') }
  };
  function setPlace(field, place, announce) {
    S.sel[field] = place;
    const f = F[field];
    f.input.value = place ? place.label : "";
    f.clear.hidden = !place && !f.input.value;
    clearErr(field); closeList(field);
    if (place && announce) toast((field === "from" ? "From: " : "To: ") + place.label);
    updateHomePins();
  }
  function clearErr(field) { F[field].err.textContent = ""; F[field].input.removeAttribute("aria-invalid"); }
  function setErr(field, msg) { F[field].err.textContent = msg; F[field].input.setAttribute("aria-invalid", "true"); }
  function closeList(field) { const f = F[field]; f.list.hidden = true; f.input.setAttribute("aria-expanded", "false"); f.input.removeAttribute("aria-activedescendant"); }

  /* geocoding: backend proxy when the server is running, otherwise OpenStreetMap Nominatim directly */
  const geoCache = new Map();
  async function geocode(q) {
    const key = norm(q); if (geoCache.has(key)) return geoCache.get(key);
    let res = [];
    if (API.on) res = (await apiGet("api/geocode?q=" + encodeURIComponent(q))).results;
    else {
      const u = "https://nominatim.openstreetmap.org/search?" + new URLSearchParams({ q: q + ", Lahore", format: "jsonv2", limit: "5", countrycodes: "pk", bounded: "1", viewbox: "74.10,31.75,74.60,31.30" });
      const r = await fetch(u, { headers: { "Accept-Language": "en" } });
      res = (await r.json()).map((x) => ({ label: x.name || x.display_name.split(",")[0], address: x.display_name, lat: +x.lat, lng: +x.lon, kind: "Address (OpenStreetMap)" }));
    }
    res = res.filter((p) => inLahore(p)).map((p) => ({ label: p.label, ur: "", lat: p.lat, lng: p.lng, kind: "Address", address: p.address }));
    geoCache.set(key, res); return res;
  }

  Object.keys(F).forEach((field) => {
    const f = F[field]; let items = [], active = -1, geoTimer = null, geoState = "idle";
    const draw = (q) => {
      const local = items.filter((p) => p.kind !== "Address"), addr = items.filter((p) => p.kind === "Address");
      let html = "", i = 0;
      const row = (p) => `<li role="option" id="${field}-opt-${i}" aria-selected="false" data-i="${i++}"><span>${esc(p.label)} <span lang="ur" dir="rtl" class="ur">${esc(p.ur || "")}</span>${p.address ? `<br><span class="kind">${esc(p.address.split(",").slice(1, 3).join(","))}</span>` : ""}</span><span class="kind">${esc(p.kind)}</span></li>`;
      html += local.map(row).join("");
      if (addr.length) html += `<li class="group" role="presentation">Addresses (OpenStreetMap)</li>` + addr.map(row).join("");
      if (geoState === "loading") html += `<li class="group" role="presentation">Searching addresses…</li>`;
      if (!items.length && geoState !== "loading") html = `<li class="nomatch" role="option" aria-disabled="true">No place found for “${esc(q)}”. Try another name, or use the map.</li>`;
      f.list.innerHTML = html; f.list.hidden = false; f.input.setAttribute("aria-expanded", "true"); active = -1;
    };
    const render = () => {
      const q = f.input.value; clearTimeout(geoTimer);
      if (!q.trim()) { items = []; return closeList(field); }
      items = search(q); geoState = q.trim().length >= 3 && items.length < 4 ? "loading" : "idle"; draw(q);
      if (geoState === "loading") geoTimer = setTimeout(async () => {
        let extra = [];
        try { extra = await geocode(q.trim()); } catch (e) { extra = []; }
        if (f.input.value !== q) return;
        geoState = "done"; items = items.concat(extra.filter((x) => !items.some((y) => R.distM(x, y) < 80)));
        draw(q);
      }, 600);
    };
    const highlight = (i) => {
      $$("li[data-i]", f.list).forEach((li, j) => li.setAttribute("aria-selected", String(j === i)));
      active = i; if (i >= 0) { f.input.setAttribute("aria-activedescendant", `${field}-opt-${i}`); $(`#${field}-opt-${i}`).scrollIntoView({ block: "nearest" }); }
    };
    f.input.addEventListener("input", () => { S.sel[field] = null; f.clear.hidden = !f.input.value; clearErr(field); render(); updateHomePins(); });
    f.input.addEventListener("focus", () => (S.lastField = field));
    f.input.addEventListener("keydown", (e) => {
      if (f.list.hidden || !items.length) { if (e.key === "Escape") closeList(field); return; }
      if (e.key === "ArrowDown") { e.preventDefault(); highlight(Math.min(items.length - 1, active + 1)); }
      else if (e.key === "ArrowUp") { e.preventDefault(); highlight(Math.max(0, active - 1)); }
      else if (e.key === "Enter") { e.preventDefault(); setPlace(field, items[active >= 0 ? active : 0]); }
      else if (e.key === "Escape") { closeList(field); }
    });
    f.list.addEventListener("mousedown", (e) => { const li = e.target.closest("li[data-i]"); if (li) { e.preventDefault(); setPlace(field, items[+li.dataset.i]); } });
    f.input.addEventListener("blur", () => setTimeout(() => closeList(field), 150));
    f.clear.onclick = () => { setPlace(field, null); f.input.focus(); };
  });

  /* ---------- "My location" (browser geolocation, free, asks permission) ---------- */
  $("#btnLocate").onclick = () => {
    if (!navigator.geolocation) return setErr("from", "Your browser cannot share location. Type a place or tap the map.");
    const btn = $("#btnLocate"); btn.disabled = true; btn.lastChild.textContent = " Finding you…";
    navigator.geolocation.getCurrentPosition((pos) => {
      btn.disabled = false; btn.lastChild.textContent = " My location";
      const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      if (!inLahore(p)) return setErr("from", "You seem to be outside Lahore, so we cannot plan from here. Type a place or tap the map.");
      const n = R.nearestPlace(D, p);
      setPlace("from", { label: "My location (near " + n.name + ")", lat: p.lat, lng: p.lng, kind: "My location" }, true);
      if (homeMap) homeMap.setView([p.lat, p.lng], 14);
    }, (err) => {
      btn.disabled = false; btn.lastChild.textContent = " My location";
      setErr("from", err.code === 1 ? "Location permission was blocked. Allow it in your browser, or type a place / tap the map." : "Could not get your location (timed out). Type a place or tap the map.");
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  };

  $("#btnSwap").onclick = () => {
    const a = S.sel.from, b = S.sel.to, ta = F.from.input.value, tb = F.to.input.value;
    setPlace("from", b); setPlace("to", a);
    if (!b) F.from.input.value = tb; if (!a) F.to.input.value = ta;
    toast("Swapped From and To");
  };

  /* ---------- saved places ---------- */
  function persistPlaces() { store.set("places", S.savedPlaces); }
  function renderPlanExtras() {
    const box = $("#savedChips");
    box.innerHTML = S.savedPlaces.length
      ? `<span class="lbl">Saved places (fills ${S.sel.from ? "To" : "From"}):</span>` + S.savedPlaces.map((p) => `<button type="button" class="chip" data-pid="${p.id}">★ ${esc(p.name)}</button>`).join("")
      : "";
    $$(".chip", box).forEach((b) => (b.onclick = () => {
      const sp = S.savedPlaces.find((x) => x.id === b.dataset.pid);
      const field = !S.sel.from ? "from" : !S.sel.to ? "to" : S.lastField;
      setPlace(field, Object.assign({}, sp.place, { label: sp.name + " (" + sp.place.label + ")" }), true);
      renderPlanExtras();
    }));
    renderAlertBanner();
  }
  $$("[data-saveplace]").forEach((b) => (b.onclick = () => {
    const field = b.dataset.saveplace, p = S.sel[field];
    if (!p) { setErr(field, "Choose a place first, then save it."); F[field].input.focus(); return; }
    const dlg = $("#dlgSave");
    $("#savePlaceLabel").textContent = "Place: " + p.label;
    $("#saveName").value = ""; $("#saveErr").textContent = "";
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

  /* ---------- dialogs: close buttons ---------- */
  $$("dialog [data-close]").forEach((b) => (b.onclick = () => b.closest("dialog").close()));

  /* ---------- alerts ---------- */
  const activeAlertList = () => D.alerts.filter((a) => S.activeAlerts.has(a.id));
  function renderAlertBanner() {
    const act = activeAlertList();
    $("#alertBanner").innerHTML = act.map((a) => `<div class="alert" role="status"><span aria-hidden="true">⚠</span><div><strong>${esc(a.title)}</strong> <span class="muted">(sample)</span><br><a href="#alerts">See alert details</a></div></div>`).join("");
    const c = $("#alertCount"); c.hidden = !act.length; c.textContent = act.length; c.setAttribute("aria-label", act.length + " active alerts");
  }
  function renderAlerts() {
    $("#alertsList").innerHTML = D.alerts.map((a) => `<li><div><strong>${S.activeAlerts.has(a.id) ? "⚠ " : ""}${esc(a.title)}</strong><br><span class="muted">${esc(a.text)}</span></div>
      <label class="switch"><input type="checkbox" data-aid="${a.id}" ${S.activeAlerts.has(a.id) ? "checked" : ""}> Active (demo)</label></li>`).join("");
    $$("#alertsList input").forEach((cb) => (cb.onchange = async () => {
      const id = cb.dataset.aid, on = cb.checked;
      if (API.on) {
        try { await apiGet("api/alerts/" + encodeURIComponent(id), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ active: on }) }); }
        catch (e) { cb.checked = !on; return toast("Could not update the alert on the server: " + e.message); }
      }
      on ? S.activeAlerts.add(id) : S.activeAlerts.delete(id);
      store.set("alerts", Array.from(S.activeAlerts)); renderAlertBanner(); renderAlerts(); drawNetwork();
      if (S.plan) S.plan = null; // force fresh search
      toast(cb.checked ? "Sample alert switched on" : "Sample alert switched off");
    }));
  }

  /* ---------- search & results ---------- */
  function tryAutoSelect(field) {
    if (S.sel[field]) return;
    const v = F[field].input.value.trim(); if (!v) return;
    const exact = PLACES.find((p) => p.keys.some((k) => norm(k) === norm(v)));
    if (exact) setPlace(field, exact);
  }
  $("#tripForm").addEventListener("submit", (e) => {
    e.preventDefault();
    ["from", "to"].forEach((f) => { clearErr(f); tryAutoSelect(f); });
    let bad = null;
    ["from", "to"].forEach((f) => {
      if (S.sel[f]) return;
      const v = F[f].input.value.trim(), what = f === "from" ? "a starting place" : "a destination";
      setErr(f, v ? `We could not find “${v}”. Pick a place from the suggestion list, or use Map or Speak.` : `Choose ${what}: type and pick from the list, or use Map or Speak.`);
      bad = bad || f;
    });
    if (!bad && R.distM(S.sel.from, S.sel.to) < 50) { setErr("to", "From and To are the same place. Choose a different destination."); bad = "to"; }
    if (bad) { F[bad].input.focus(); return; }
    const pref = $('input[name="pref"]:checked').value;
    runSearch(pref);
  });

  function runSearch(pref) {
    S.plan = { from: S.sel.from, to: S.sel.to, pref, result: null }; // result null = "Searching" state
    go("results");
    $("#resultsList").innerHTML = `<div class="spinner" aria-hidden="true"></div><p class="muted" style="text-align:center">Finding routes…</p>`;
    $("#resultsLive").textContent = "Finding routes";
    $("#tripSummary").textContent = S.sel.from.label + " → " + S.sel.to.label;
    const local = () => { const t0 = performance.now(); const r = R.plan(D, S.sel.from, S.sel.to, pref, S.activeAlerts); r.ms = Math.round(performance.now() - t0); r.source = "browser"; return r; };
    setTimeout(async () => {
      let result;
      if (API.on) {
        const q = new URLSearchParams({ fromLat: S.sel.from.lat, fromLng: S.sel.from.lng, fromLabel: S.sel.from.label, toLat: S.sel.to.lat, toLng: S.sel.to.lng, toLabel: S.sel.to.label, pref });
        try { result = await apiGet("api/route?" + q); result.ms = Math.round(result.ms * 10) / 10; }
        catch (e) {
          if (/outside Lahore|same place/i.test(e.message)) { go("plan"); setErr("to", e.message + ". Choose another place."); return F.to.input.focus(); }
          result = local(); toast("Server not reachable. Route calculated in the browser instead.");
        }
      } else result = local();
      if (!S.plan) return;
      S.plan.result = result;
      renderResults();
    }, 300); // short pause so the "Searching" state is visible (STN feedback)
  }

  function chainHTML(o) {
    return o.legs.map((l) => l.type === "walk"
      ? `<span class="pill walk">🚶 ${fmtDist(l.walk)}</span>`
      : `<span class="pill" style="background:${l.color}">${l.mode === "Train" ? "🚆" : "🚌"} ${esc(l.lineShort)}</span>`).join('<span class="arrow" aria-hidden="true">›</span>');
  }
  function renderResults() {
    const P = S.plan, opts = P.result.options;
    $$('input[name="sort"]').forEach((r) => (r.checked = r.value === P.pref));
    let html = "";
    if (P.result.rerouted.length) html += `<div class="notice" role="status"><strong>↻ Rerouted</strong> to avoid: ${P.result.rerouted.map(esc).join(", ")} <span class="muted">(sample alert)</span></div>`;
    if (!opts.length) {
      html += `<div class="card"><h3>No route found</h3><p>We could not find a public transport route between these places${activeAlertList().length ? ", possibly because of an active service alert" : ""}.</p><ul><li>Try a nearby landmark or station.</li><li>Check <a href="#alerts">service alerts</a>.</li></ul><button class="primary" id="btnChange">Change trip</button></div>`;
      $("#resultsList").innerHTML = html; $("#resultsLive").textContent = "No route found.";
      $("#btnChange").onclick = () => { go("plan"); F.to.input.focus(); };
      return;
    }
    const minT = Math.min(...opts.map((o) => o.totals.time)), minF = Math.min(...opts.map((o) => o.totals.fare)), minX = Math.min(...opts.map((o) => o.totals.transfers));
    html += opts.map((o, i) => {
      const tags = []; if (o.totals.time === minT) tags.push("Fastest"); if (o.totals.fare === minF) tags.push("Cheapest"); if (o.totals.transfers === minX) tags.push("Fewest changes");
      return `<button class="option" data-i="${i}" aria-label="Option ${i + 1}: ${fmtMin(o.totals.time)}, ${o.totals.fare} rupees, walk ${fmtDist(o.totals.walk)}, ${o.totals.transfers} changes. Open details.">
        <div class="top"><span class="big">${fmtMin(o.totals.time)}</span><span>${tags.map((t) => `<span class="tag">${t}</span>`).join(" ")}</span></div>
        <div class="facts"><span>💰 <b>Rs ${o.totals.fare}</b></span><span>🚶 <b>${fmtDist(o.totals.walk)}</b> walk</span><span>🔁 <b>${o.totals.transfers}</b> ${o.totals.transfers === 1 ? "change" : "changes"}</span></div>
        <div class="chain">${chainHTML(o)}</div></button>`;
    }).join("");
    html += `<p class="muted">Fares from public sources; times are <strong>estimates</strong>. Route calculated ${P.result.source === "server" ? "by the server" : "in your browser"} in ${P.result.ms} ms.</p>`;
    $("#resultsList").innerHTML = html;
    $("#resultsLive").textContent = opts.length + (opts.length === 1 ? " route found" : " routes found") + ", sorted by " + PREF_LABEL[P.pref] + ".";
    $$("#resultsList .option").forEach((b) => (b.onclick = () => { S.detail = { option: opts[+b.dataset.i], from: P.from, to: P.to }; go("detail"); }));
  }
  $$('input[name="sort"]').forEach((r) => (r.onchange = () => {
    if (!S.plan || !S.plan.result) return; S.plan.pref = r.value; R.sortOptions(S.plan.result.options, r.value);
    $$('input[name="pref"]').forEach((p) => (p.checked = p.value === r.value)); renderResults();
  }));

  /* ---------- route detail / offline card ---------- */
  let detailMap = null;
  function renderDetail() {
    const d = S.detail, o = d.option, t = o.totals, isCard = !!d.cardId;
    $("#h-detail").textContent = isCard ? "Offline route card" : "Route details";
    let html = "";
    if (isCard) html += `<div class="notice"><strong>Saved copy</strong> from ${new Date(d.savedAt).toLocaleString()}. Works offline. Alerts and times may have changed since then.</div>`;
    html += `<p><strong>${esc(d.from.label)}</strong> → <strong>${esc(d.to.label)}</strong></p>`;
    html += `<div class="summary"><div><b>${fmtMin(t.time)}</b><span>total time</span></div><div><b>Rs ${t.fare}</b><span>fare</span></div><div><b>${fmtDist(t.walk)}</b><span>walking</span></div><div><b>${t.transfers}</b><span>${t.transfers === 1 ? "change" : "changes"}</span></div></div>`;
    if (!isCard && navigator.onLine && window.L) html += `<div id="detailMap" role="img" aria-label="Map of this route. The steps below describe the same route."></div>`;
    html += `<ol class="steps">`;
    let rideNo = 0;
    o.legs.forEach((l, i) => {
      if (l.type === "walk") {
        const toDest = i === o.legs.length - 1;
        html += `<li style="--leg:#4B5563"><span class="dot" aria-hidden="true">🚶</span><div class="title">Walk ${fmtDist(l.walk)} to ${esc(toDest ? d.to.label : l.to + " station")}</div><div class="sub">About ${fmtMin(l.time)}</div></li>`;
      } else {
        rideNo++;
        const n = l.stopsList.length;
        html += `<li style="--leg:${l.color}"><span class="dot" aria-hidden="true">${l.mode === "Train" ? "🚆" : "🚌"}</span><div class="title">${rideNo > 1 ? "Change: " : ""}Board ${esc(l.lineName)} towards ${esc(l.towards)}</div>
          <div class="sub">At ${esc(l.from)} station · wait about ${fmtMin(l.wait)} (estimate) · fare Rs ${l.fare}${l.km ? " for about " + l.km.toFixed(1) + " km" : ""}${l.hours ? " · runs " + esc(l.hours) : ""}</div></li>
          <li style="--leg:${l.color}"><span class="dot" aria-hidden="true">⏏</span><div class="title">Get off at ${esc(l.to)}</div><div class="sub">${n} ${n === 1 ? "stop" : "stops"} · about ${fmtMin(l.time)}</div></li>`;
      }
    });
    html += `<li><span class="dot" aria-hidden="true" style="background:var(--ok)">✓</span><div class="title">Arrive at ${esc(d.to.label)}</div></li></ol>`;
    html += `<div class="actions">`;
    if (isCard) html += `<button class="secondary" id="btnPrint">Print card</button><button class="secondary" id="btnDelCard">Delete card</button>`;
    else {
      const already = S.savedCards.find((c) => c.option.signature === o.signature && c.from.label === d.from.label && c.to.label === d.to.label);
      html += already ? `<button class="secondary" id="btnSavedGo">✓ Saved. View in Saved</button>` : `<button class="primary" id="btnSaveCard">Save offline card</button>`;
    }
    html += `</div>`;
    $("#detailBody").innerHTML = html;

    if ($("#btnSaveCard")) $("#btnSaveCard").onclick = () => {
      const card = { id: "c" + Date.now(), savedAt: Date.now(), from: d.from, to: d.to, option: o };
      S.savedCards.unshift(card); store.set("cards", S.savedCards); renderDetail();
      toast("Route card saved for offline use", () => { S.savedCards = S.savedCards.filter((c) => c.id !== card.id); store.set("cards", S.savedCards); renderDetail(); });
    };
    if ($("#btnSavedGo")) $("#btnSavedGo").onclick = () => go("saved");
    if ($("#btnPrint")) $("#btnPrint").onclick = () => window.print();
    if ($("#btnDelCard")) $("#btnDelCard").onclick = () => { deleteCard(d.cardId); go("saved"); };
    if ($("#detailMap")) drawDetailMap(o, d);
  }
  function drawDetailMap(o, d) {
    try {
      if (detailMap) { detailMap.remove(); detailMap = null; }
      detailMap = L.map("detailMap", { scrollWheelZoom: false }).setView([31.535, 74.32], 12);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: "© OpenStreetMap contributors" }).addTo(detailMap);
      const pts = [[d.from.lat, d.from.lng]];
      let prev = [d.from.lat, d.from.lng];
      o.legs.forEach((l) => {
        if (l.type === "walk") {
          const end = l.toId === "D" ? [d.to.lat, d.to.lng] : (() => { const s = D.stops[l.toId.split(":").pop()]; return [s.lat, s.lng]; })();
          L.polyline([prev, end], { color: "#4B5563", weight: 4, dashArray: "6 8" }).addTo(detailMap); prev = end; pts.push(end);
        } else {
          const coords = [[D.stops[l.fromId].lat, D.stops[l.fromId].lng]].concat(l.stopsList.map((sid) => [D.stops[sid].lat, D.stops[sid].lng]));
          L.polyline(coords, { color: l.color, weight: 6 }).addTo(detailMap); prev = coords[coords.length - 1]; pts.push(...coords);
        }
      });
      L.circleMarker([d.from.lat, d.from.lng], { radius: 8, color: "#000", fillColor: "#fff", fillOpacity: 1 }).addTo(detailMap).bindTooltip("Start");
      L.circleMarker([d.to.lat, d.to.lng], { radius: 8, color: "#000", fillColor: "#146C2E", fillOpacity: 1 }).addTo(detailMap).bindTooltip("Destination");
      setTimeout(() => { if (detailMap) { detailMap.invalidateSize(); detailMap.fitBounds(pts, { padding: [20, 20] }); } }, 80);
    } catch (e) { const m = $("#detailMap"); if (m) m.remove(); }
  }

  /* ---------- saved screen ---------- */
  function deleteCard(id) {
    const idx = S.savedCards.findIndex((c) => c.id === id); if (idx < 0) return;
    const [card] = S.savedCards.splice(idx, 1); store.set("cards", S.savedCards); renderSaved();
    toast("Card deleted", () => { S.savedCards.splice(idx, 0, card); store.set("cards", S.savedCards); renderSaved(); });
  }
  function renderSaved() {
    $("#savedPlaces").innerHTML = S.savedPlaces.length ? S.savedPlaces.map((p) => `<li><div><strong>★ ${esc(p.name)}</strong><br><span class="muted">${esc(p.place.label)}</span></div>
      <div class="btns"><button data-use="from" data-pid="${p.id}">Use as From</button><button data-use="to" data-pid="${p.id}">Use as To</button><button class="danger" data-delp="${p.id}" aria-label="Delete ${esc(p.name)}">Delete</button></div></li>`).join("")
      : `<li class="empty">No saved places yet. On the Plan screen, choose a place and press “Save place”.</li>`;
    $("#savedCards").innerHTML = S.savedCards.length ? S.savedCards.map((c) => `<li><div><strong>${esc(c.from.label)} → ${esc(c.to.label)}</strong><br><span class="muted">${fmtMin(c.option.totals.time)} · Rs ${c.option.totals.fare} · saved ${new Date(c.savedAt).toLocaleDateString()}</span></div>
      <div class="btns"><button data-openc="${c.id}">Open</button><button class="danger" data-delc="${c.id}" aria-label="Delete card ${esc(c.from.label)} to ${esc(c.to.label)}">Delete</button></div></li>`).join("")
      : `<li class="empty">No route cards yet. Open a route and press “Save offline card”.</li>`;
    $$("[data-use]").forEach((b) => (b.onclick = () => { const p = S.savedPlaces.find((x) => x.id === b.dataset.pid); setPlace(b.dataset.use, Object.assign({}, p.place, { label: p.name + " (" + p.place.label + ")" })); go("plan"); toast((b.dataset.use === "from" ? "From: " : "To: ") + p.name); }));
    $$("[data-delp]").forEach((b) => (b.onclick = () => {
      const idx = S.savedPlaces.findIndex((x) => x.id === b.dataset.delp); const [p] = S.savedPlaces.splice(idx, 1); persistPlaces(); renderSaved();
      toast("Deleted “" + p.name + "”", () => { S.savedPlaces.splice(idx, 0, p); persistPlaces(); renderSaved(); });
    }));
    $$("[data-openc]").forEach((b) => (b.onclick = () => go("card-" + b.dataset.openc)));
    $$("[data-delc]").forEach((b) => (b.onclick = () => deleteCard(b.dataset.delc)));
  }

  /* ---------- map pick (W5) ---------- */
  let pickMap = null, pickMarker = null, pickPoint = null, pickField = "from";
  $$("[data-map]").forEach((b) => (b.onclick = () => openMap(b.dataset.map)));
  function openMap(field) {
    pickField = field; pickPoint = null; $("#mapUse").disabled = true;
    $("#mapTitle").textContent = field === "from" ? "Pick start on map" : "Pick destination on map";
    $("#mapNearest").textContent = "";
    const dlg = $("#dlgMap"); dlg.showModal();
    if (!window.L) { $("#mapHint").textContent = "The map could not load. Please type the place instead."; return; }
    $("#mapHint").textContent = navigator.onLine ? "Tap the map to drop a pin. Coloured lines are transport lines (station positions are approximate)." : "You are offline, so map images may not load. You can still tap, or type the place instead.";
    if (!pickMap) {
      pickMap = L.map("map").setView([31.535, 74.32], 12);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: "© OpenStreetMap contributors" }).addTo(pickMap);
      D.lines.forEach((l) => L.polyline(l.stops.map((s) => [D.stops[s].lat, D.stops[s].lng]), { color: l.color, weight: 4, opacity: 0.8 }).addTo(pickMap).bindTooltip(l.short));
      Object.values(D.stops).forEach((s) => L.circleMarker([s.lat, s.lng], { radius: 5, color: "#111", fillColor: "#fff", fillOpacity: 1, weight: 2 }).addTo(pickMap).bindTooltip(s.name));
      pickMap.on("click", (e) => {
        pickPoint = { lat: e.latlng.lat, lng: e.latlng.lng };
        if (pickMarker) pickMarker.setLatLng(e.latlng); else pickMarker = L.marker(e.latlng).addTo(pickMap);
        const n = R.nearestPlace(D, pickPoint);
        pickPoint.near = n;
        $("#mapNearest").innerHTML = `📍 Pin dropped. Nearest: <strong>${esc(n.name)}</strong> (${fmtDist(n.d)} away)`;
        $("#mapUse").disabled = false;
      });
    }
    if (pickMarker) { pickMarker.remove(); pickMarker = null; }
    setTimeout(() => pickMap.invalidateSize(), 60);
  }
  $("#mapUse").onclick = () => {
    if (!pickPoint) return;
    setPlace(pickField, { label: "Map point near " + pickPoint.near.name, lat: pickPoint.lat, lng: pickPoint.lng, kind: "Map point" }, true);
    $("#dlgMap").close();
  };

  /* ---------- voice input (W12, STN-2) ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, voiceField = "to", voiceLang = "ur-PK";
  $$("[data-voice]").forEach((b) => (b.onclick = () => openVoice(b.dataset.voice)));
  function openVoice(field) {
    voiceField = field; $("#voiceTitle").textContent = field === "from" ? "Speak your starting place" : "Speak your destination";
    $("#dlgVoice").showModal();
    if (!SR) return voiceState("unsupported");
    voiceState("intro");
  }
  $("#dlgVoice").addEventListener("close", () => { if (rec) { try { rec.abort(); } catch (e) {} rec = null; } });
  function voiceState(st, data) {
    const b = $("#voiceBody");
    if (st === "unsupported") {
      b.innerHTML = `<p class="error">Voice input is not supported in this browser.</p><p>Please use Chrome or Edge, or type the place instead.</p><div class="dlg-actions"><button class="primary" id="vType">Type instead</button></div>`;
    } else if (st === "intro") {
      b.innerHTML = `<p>Choose a language, then press Start and say the place name.</p>
        <div class="seg" role="radiogroup" aria-label="Language"><input type="radio" name="vlang" id="vUr" value="ur-PK" ${voiceLang === "ur-PK" ? "checked" : ""}><label for="vUr"><span lang="ur">اردو</span>&nbsp;Urdu</label><input type="radio" name="vlang" id="vEn" value="en-US" ${voiceLang === "en-US" ? "checked" : ""}><label for="vEn">English</label></div>
        <p class="muted">Privacy: your browser may send the audio to its speech service (for example Google in Chrome). Nothing is stored by this app.</p>
        <div class="dlg-actions"><button class="secondary" id="vType">Cancel</button><button class="primary" id="vStart">🎤 Start</button></div>`;
      $$('input[name="vlang"]').forEach((r) => (r.onchange = () => (voiceLang = r.value)));
      $("#vStart").onclick = startListening; $("#vStart").focus();
    } else if (st === "listening") {
      b.innerHTML = `<div class="mic on" aria-hidden="true">🎤</div><p class="heard">Listening…</p><p class="muted" style="text-align:center">Say a place, for example “Badshahi Mosque” or “مینار پاکستان”.</p><div class="dlg-actions"><button class="secondary" id="vStop">Stop</button></div>`;
      $("#vStop").onclick = () => { if (rec) rec.abort(); voiceState("intro"); };
    } else if (st === "confirm") {
      b.innerHTML = `<p>We heard: <q>${esc(data.heard)}</q></p><p class="heard">Did you mean <span>${esc(data.place.label)}</span>? <span lang="ur" dir="rtl" class="ur">${esc(data.place.ur || "")}</span></p>
        <div class="dlg-actions"><button class="secondary" id="vRetry">No, try again</button><button class="primary" id="vYes">Yes, use it</button></div>`;
      $("#vRetry").onclick = startListening;
      $("#vYes").onclick = () => { setPlace(voiceField, data.place, true); $("#dlgVoice").close(); };
      $("#vYes").focus();
    } else if (st === "error") {
      b.innerHTML = `<p class="error">${esc(data)}</p><div class="dlg-actions"><button class="secondary" id="vType">Type instead</button><button class="primary" id="vRetry">Try again</button></div>`;
      $("#vRetry").onclick = startListening; $("#vRetry").focus();
    }
    const t = $("#vType"); if (t) t.onclick = () => { $("#dlgVoice").close(); F[voiceField].input.focus(); };
  }
  function startListening() {
    try {
      rec = new SR(); rec.lang = voiceLang; rec.interimResults = false; rec.maxAlternatives = 3;
      let got = false;
      rec.onresult = (e) => {
        got = true;
        const alts = Array.from(e.results[0]).map((a) => a.transcript);
        let place = null; for (const a of alts) { place = voiceMatch(a); if (place) break; }
        if (place) voiceState("confirm", { heard: alts[0], place });
        else voiceState("error", `We heard “${alts[0]}” but could not match it to a place. Try again, or type it.`);
      };
      rec.onerror = (e) => { got = true; voiceState("error", e.error === "not-allowed" ? "Microphone permission was blocked. Allow the microphone in your browser settings, or type instead." : e.error === "network" ? "Voice needs an internet connection. Please type instead." : "Sorry, we didn't catch that. Please try again."); };
      rec.onend = () => { if (!got && $("#dlgVoice").open && $("#voiceBody .mic")) voiceState("error", "No speech heard (timed out). Please try again."); };
      rec.start(); voiceState("listening");
    } catch (e) { voiceState("error", "Voice input could not start. Please type instead."); }
  }

  /* ---------- offline status + service worker ---------- */
  const updOnline = () => ($("#offlineBadge").hidden = navigator.onLine);
  window.addEventListener("online", updOnline); window.addEventListener("offline", () => { updOnline(); toast("You are offline. Saved route cards still work."); });
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});

  /* ---------- home map: whole network, tap to set From / To ---------- */
  let homeMap = null, netLayer = null, pinLayer = null;
  function popupFor(title, sub, ur, pt, closed) {
    const el = document.createElement("div"); el.className = "pop";
    el.innerHTML = `<b>${esc(title)}</b>${ur ? `<span class="ur" lang="ur" dir="rtl">${esc(ur)}</span>` : ""}${sub ? `<span class="muted">${esc(sub)}</span>` : ""}${closed ? `<div class="closed">⚠ Closed by alert</div>` : ""}
      <div class="btns"><button type="button" class="go" data-set="from">Set as From</button><button type="button" data-set="to">Set as To</button></div>`;
    $$("button", el).forEach((b) => (b.onclick = () => {
      setPlace(b.dataset.set, { label: pt.label, lat: pt.lat, lng: pt.lng, kind: pt.kind, ur }, true);
      homeMap.closePopup();
      if (S.sel.from && S.sel.to) $("#tripForm .primary").focus();
    }));
    return el;
  }
  function drawNetwork() {
    if (!homeMap) return;
    if (netLayer) netLayer.remove();
    netLayer = L.layerGroup().addTo(homeMap);
    const closedStops = new Set(), closedLines = new Set();
    activeAlertList().forEach((a) => (a.type === "stop" ? closedStops : closedLines).add(a.target));
    D.lines.forEach((l) => L.polyline(l.stops.map((s) => [D.stops[s].lat, D.stops[s].lng]), { color: l.color, weight: 5, opacity: closedLines.has(l.id) ? 0.3 : 0.9, dashArray: closedLines.has(l.id) ? "6 8" : null }).addTo(netLayer).bindTooltip(l.name + (closedLines.has(l.id) ? " (suspended)" : "")));
    Object.entries(D.stops).forEach(([id, s]) => {
      const closed = closedStops.has(id);
      L.circleMarker([s.lat, s.lng], { radius: 6, color: closed ? "#B00020" : "#111", fillColor: closed ? "#FECACA" : "#fff", fillOpacity: 1, weight: closed ? 3 : 2 })
        .addTo(netLayer).bindTooltip(s.name + (closed ? " (closed)" : ""))
        .bindPopup(() => popupFor(s.name + " station", lineNamesAt(id).join(", "), s.ur, { label: s.name + " station", lat: s.lat, lng: s.lng, kind: "Station" }, closed));
    });
    D.landmarks.forEach((l) => L.circleMarker([l.lat, l.lng], { radius: 6, color: "#0E7490", fillColor: "#67E8F9", fillOpacity: 1, weight: 2 })
      .addTo(netLayer).bindTooltip(l.name).bindPopup(() => popupFor(l.name, "Landmark", l.ur, { label: l.name, lat: l.lat, lng: l.lng, kind: "Landmark" })));
  }
  function updateHomePins() {
    if (!homeMap) return;
    if (pinLayer) pinLayer.remove();
    pinLayer = L.layerGroup().addTo(homeMap);
    [["from", "From"], ["to", "To"]].forEach(([f, t]) => {
      const p = S.sel[f]; if (!p) return;
      L.marker([p.lat, p.lng], { title: t + ": " + p.label, alt: t }).addTo(pinLayer).bindTooltip(t, { permanent: true, direction: "top", offset: [-15, -12], className: "pin-label" + (f === "to" ? " to" : "") });
    });
    const pts = ["from", "to"].filter((f) => S.sel[f]).map((f) => [S.sel[f].lat, S.sel[f].lng]);
    if (pts.length === 2) homeMap.fitBounds(pts, { padding: [40, 40], maxZoom: 14 });
  }
  function initHomeMap() {
    $("#legend").innerHTML = D.lines.map((l) => `<li><i style="background:${l.color}"></i>${esc(l.short)}</li>`).join("") + `<li><i class="lm"></i>Landmark</li>`;
    if (!window.L) { $("#homeMap").outerHTML = `<p class="muted">The map could not load. You can still type places below.</p>`; return; }
    homeMap = L.map("homeMap", { scrollWheelZoom: false, tap: true }).setView([31.53, 74.33], 12);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: "© OpenStreetMap contributors" }).addTo(homeMap);
    drawNetwork();
    homeMap.on("click", (e) => {
      const pt = { lat: e.latlng.lat, lng: e.latlng.lng };
      if (!inLahore(pt)) return L.popup().setLatLng(e.latlng).setContent("This point is outside Lahore.").openOn(homeMap);
      const n = R.nearestPlace(D, pt);
      L.popup().setLatLng(e.latlng).setContent(popupFor("Point on map", "Near " + n.name + " (" + fmtDist(n.d) + ")", "", { label: "Map point near " + n.name, lat: pt.lat, lng: pt.lng, kind: "Map point" })).openOn(homeMap);
    });
  }
  window.addEventListener("hashchange", () => { if ((location.hash || "#plan") === "#plan" && homeMap) setTimeout(() => homeMap.invalidateSize(), 50); });

  /* ---------- start ---------- */
  $("#dataNote").textContent = D.dataNote;
  applySettings(); updOnline(); initHomeMap(); renderPlanExtras(); route();
  detectApi().then(async () => {
    $("#apiStatus").textContent = API.on ? "✓ Connected to server" : "Running in browser (no server)";
    if (API.on) {
      try {
        const j = await apiGet("api/alerts");
        S.activeAlerts = new Set(j.alerts.filter((a) => a.active).map((a) => a.id));
        renderAlertBanner(); drawNetwork(); if (location.hash === "#alerts") renderAlerts();
      } catch (e) {}
    }
  });
})();
