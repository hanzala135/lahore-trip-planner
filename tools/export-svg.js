/* Exports the running prototype's screens as editable SVG files (rectangles, text and icons as
   separate layers) so they can be opened in Figma, Penpot, Inkscape or Illustrator.
   Usage: start the server (npm start), then: node tools/export-svg.js [outDir]
   Each screen is also saved as a PNG preview. */
const path = require("path"), fs = require("fs");
let chromium;
try { ({ chromium } = require("playwright")); } catch (e) { ({ chromium } = require("@playwright/test")); }

const BASE = process.env.BASE_URL || "http://localhost:3000";
const OUT = path.resolve(process.argv[2] || "design");
const DESK = { width: 1440, height: 900 }, PHONE = { width: 390, height: 844 };

async function trip(p) {
  await p.fill("#inFrom", "Liberty"); await p.click("#listFrom li[data-i]");
  await p.fill("#inTo", "Badshahi"); await p.click("#listTo li[data-i]");
  await p.click("#tripForm button[type=submit]"); await p.waitForSelector(".option"); await p.waitForTimeout(600);
}
const SCREENS = [
  ["01-home", "/", null, true],
  ["02-plan", "/#plan", null],
  ["03-results", "/", trip],
  ["04-journey-details", "/", async (p) => { await trip(p); await p.locator(".opt-open").first().click(); await p.waitForTimeout(600); }],
  ["05-explore", "/#explore", null],
  ["06-voice-assistant", "/", async (p) => { await p.click("#btnVoice"); await p.fill("#assistInput", "from Liberty to Badshahi Mosque"); await p.click("#assistForm button[type=submit]"); await p.waitForSelector("#assistCmds:not([hidden])"); await p.waitForTimeout(300); }],
  ["07-accessibility-menu", "/", async (p) => { await p.click("#btnA11y"); await p.waitForTimeout(250); }],
  ["08-saved", "/#saved", null],
  ["09-alerts", "/#alerts", null],
  ["10-help", "/#help", null],
  ["11-faq", "/#faq", null],
  ["12-not-found", "/#no-such-page", null],
  ["13-design-system", "/design-system.html", null, true]
];

/* runs inside the page: walks visible elements and builds SVG markup */
async function domToSvg(page, fullPage) {
  return page.evaluate(async (fullPage) => {
    const W = document.documentElement.clientWidth;
    const H = fullPage ? Math.max(document.documentElement.scrollHeight, innerHeight) : innerHeight;
    const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const visibleColor = (c) => c && c !== "transparent" && !/rgba\(.*,\s*0\)$/.test(c);
    const sy = fullPage ? 0 : 0;
    const out = [];
    const dataUrl = async (src) => {
      try { const r = await fetch(src); const b = await r.blob(); return await new Promise((res) => { const f = new FileReader(); f.onload = () => res(f.result); f.readAsDataURL(b); }); } catch (e) { return null; }
    };
    const name = (el) => (el.id ? "#" + el.id : el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).join(".") : el.tagName.toLowerCase()).slice(0, 60);
    function clipOf(el) {
      let r = { x1: -1e9, y1: -1e9, x2: 1e9, y2: 1e9 };
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (cs.overflow !== "visible" || cs.overflowY !== "visible") {
          const b = a.getBoundingClientRect();
          r = { x1: Math.max(r.x1, b.left), y1: Math.max(r.y1, b.top), x2: Math.min(r.x2, b.right), y2: Math.min(r.y2, b.bottom) };
        }
      }
      return r;
    }
    const inside = (b, c) => b.right > c.x1 && b.left < c.x2 && b.bottom > c.y1 && b.top < c.y2 && b.right > 0 && b.left < W && b.bottom > 0 && b.top < H;
    let clipId = 0;
    async function walk(el, depth) {
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0) return;
      if (el.matches(".vh, .skip, script, style, template, .leaflet-tile-container img, .leaflet-control-attribution a img")) return;
      const b = el.getBoundingClientRect();
      const clip = clipOf(el);
      if (!inside(b, clip) && el.tagName !== "DIALOG") { if (b.width || b.height) return; }
      const x = b.left, y = b.top + sy, w = b.width, h = b.height;
      let cp = "";
      if (clip.x1 > -1e8) { clipId++; out.push(`<clipPath id="c${clipId}"><rect x="${clip.x1}" y="${clip.y1 + sy}" width="${clip.x2 - clip.x1}" height="${clip.y2 - clip.y1}"/></clipPath>`); cp = ` clip-path="url(#c${clipId})"`; }
      out.push(`<g id="${esc(name(el))}"${cp}${+cs.opacity < 1 ? ` opacity="${cs.opacity}"` : ""}>`);
      // box
      const bg = cs.backgroundColor, bw = parseFloat(cs.borderTopWidth) || 0, bc = cs.borderTopColor;
      const rx = Math.min(parseFloat(cs.borderTopLeftRadius) || 0, h / 2, w / 2);
      const grad = cs.backgroundImage && cs.backgroundImage.startsWith("linear-gradient") ? cs.backgroundImage : null;
      if (w > 0 && h > 0 && (visibleColor(bg) || grad || (bw > 0 && visibleColor(bc)))) {
        let fill = visibleColor(bg) ? bg : "none";
        if (grad) { const cols = grad.match(/rgba?\([^)]+\)|#[0-9a-f]{3,8}/gi) || []; if (cols.length >= 2) { clipId++; out.push(`<linearGradient id="g${clipId}" x1="0" y1="0" x2="1" y2="1">${cols.map((c, i) => `<stop offset="${i / (cols.length - 1)}" stop-color="${c}"/>`).join("")}</linearGradient>`); fill = `url(#g${clipId})`; } }
        out.push(`<rect x="${x + bw / 2}" y="${y + bw / 2}" width="${Math.max(0, w - bw)}" height="${Math.max(0, h - bw)}" rx="${rx}" fill="${fill}"${bw > 0 && visibleColor(bc) ? ` stroke="${bc}" stroke-width="${bw}"` : ""}/>`);
      } else if (parseFloat(cs.borderLeftWidth) > 1 && visibleColor(cs.borderLeftColor)) {
        out.push(`<rect x="${x}" y="${y}" width="${parseFloat(cs.borderLeftWidth)}" height="${h}" fill="${cs.borderLeftColor}"/>`);
      }
      if (parseFloat(cs.borderLeftWidth) > bw + 1 && visibleColor(cs.borderLeftColor) && w > 0) out.push(`<rect x="${x}" y="${y}" width="${parseFloat(cs.borderLeftWidth)}" height="${h}" rx="2" fill="${cs.borderLeftColor}"/>`);
      // inline svg icons and Leaflet's vector layer
      if (el.tagName.toLowerCase() === "svg") {
        const c = el.cloneNode(true), color = cs.color;
        let html = new XMLSerializer().serializeToString(c).replace(/currentColor/g, color);
        const vb = el.getAttribute("viewBox") || `0 0 ${w} ${h}`;
        html = html.replace(/^<svg\b[^>]*>/, `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${vb}" overflow="visible">`);
        out.push(html, "</g>"); return;
      }
      if (el.tagName === "IMG" && w > 0) {
        const src = el.currentSrc || el.src; const d = src && (await dataUrl(src));
        if (d) out.push(`<image x="${x}" y="${y}" width="${w}" height="${h}" href="${d}"/>`);
        out.push("</g>"); return;
      }
      if (el.tagName === "INPUT" && /text|search/.test(el.type)) {
        const v = el.value || el.placeholder; const col = el.value ? cs.color : "#6B7280";
        if (v) out.push(`<text x="${x + parseFloat(cs.paddingLeft)}" y="${y + h / 2 + parseFloat(cs.fontSize) * 0.35}" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="${cs.fontSize}" fill="${col}">${esc(v)}</text>`);
      }
      // children, with text split into lines
      for (const n of el.childNodes) {
        if (n.nodeType === 3) {
          const txt = n.textContent; if (!txt.trim()) continue;
          const words = txt.split(/(\s+)/); const range = document.createRange(); let off = 0; const lines = [];
          for (const wd of words) {
            if (wd.trim()) { range.setStart(n, off); range.setEnd(n, off + wd.length); const r = range.getClientRects()[0];
              if (r) { const L = lines.find((l) => Math.abs(l.top - r.top) < 3); if (L) { L.text += (L.end < r.left - 1 ? " " : "") + wd; L.end = r.right; } else lines.push({ top: r.top, left: r.left, end: r.right, h: r.height, text: wd }); } }
            off += wd.length;
          }
          const fs = parseFloat(cs.fontSize), ff = cs.fontFamily.replace(/"/g, "'");
          // text cut off with an ellipsis: keep it inside its own box
          let tclip = clip;
          if (cs.overflow !== "visible") tclip = { x1: Math.max(clip.x1, b.left), y1: Math.max(clip.y1, b.top), x2: Math.min(clip.x2, b.right), y2: Math.min(clip.y2, b.bottom) };
          if (cs.textOverflow === "ellipsis") { clipId++; out.push(`<clipPath id="c${clipId}"><rect x="${b.left}" y="${b.top}" width="${b.width}" height="${b.height}"/></clipPath>`); out.push(`<g clip-path="url(#c${clipId})">`); }
          const tt = cs.textTransform === "uppercase" ? (t) => t.toUpperCase() : (t) => t;
          for (const l of lines) {
            if (!inside({ left: l.left, right: l.end, top: l.top, bottom: l.top + l.h }, tclip)) continue;
            out.push(`<text x="${l.left.toFixed(1)}" y="${(l.top + sy + l.h / 2 + fs * 0.35).toFixed(1)}" font-family="${esc(ff)}" font-size="${fs}" font-weight="${cs.fontWeight}" fill="${cs.color}"${cs.letterSpacing !== "normal" ? ` letter-spacing="${cs.letterSpacing}"` : ""}${cs.textDecorationLine.includes("underline") ? ' text-decoration="underline"' : ""}>${esc(tt(l.text))}</text>`);
          }
          if (cs.textOverflow === "ellipsis") out.push("</g>");
        } else if (n.nodeType === 1) await walk(n, depth + 1);
      }
      out.push("</g>");
    }
    const body = getComputedStyle(document.body).backgroundColor;
    out.push(`<rect width="${W}" height="${H}" fill="${body}"/>`);
    // dialogs render in the top layer; draw them last with a backdrop
    const dlg = [...document.querySelectorAll("dialog[open]")];
    for (const c of document.body.children) if (!dlg.includes(c)) await walk(c, 0);
    for (const d of dlg) { out.push(`<rect width="${W}" height="${H}" fill="rgba(16,24,40,0.5)"/>`); await walk(d, 0); }
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">\n${out.join("\n")}\n</svg>\n`;
  }, fullPage);
}

(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const sets = [["desktop-light", DESK, "light"], ["desktop-dark", DESK, "dark"], ["mobile-light", PHONE, "light"], ["mobile-dark", PHONE, "dark"]];
  for (const [set, vp, scheme] of sets) {
    const dir = path.join(OUT, set); fs.mkdirSync(dir, { recursive: true });
    for (const [file, url, act, full] of SCREENS) {
      if (set.startsWith("mobile") && file === "13-design-system") continue;
      const page = await browser.newPage({ viewport: vp, colorScheme: scheme });
      await page.addInitScript(() => { localStorage.setItem("tp_welcomed", "true"); });
      await page.goto(BASE + url); await page.waitForTimeout(700);
      if (act) await act(page);
      await page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
      const svg = await domToSvg(page, !!full);
      fs.writeFileSync(path.join(dir, file + ".svg"), svg);
      await page.screenshot({ path: path.join(dir, file + ".png"), fullPage: !!full });
      await page.close();
      console.log(set + "/" + file, Math.round(svg.length / 1024) + " KB");
    }
  }
  await browser.close();
})();
