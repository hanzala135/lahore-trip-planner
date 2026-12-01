// Builds BUTTON_AUDIT.md from the rows written by tests/buttons.spec.js (run: npm run test:buttons)
const fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "..", "test-output");
const rows = fs.readdirSync(dir).filter((f) => f.startsWith("button-audit-")).flatMap((f) => JSON.parse(fs.readFileSync(path.join(dir, f))));
const order = ["Home", "Plan", "Results", "Route detail", "Explore map", "Saved", "Alerts", "Help", "Guide", "FAQ", "Data sources", "Accessibility", "Privacy"];
const cell = (t) => String(t).replace(/\|/g, "/");
let md = "# Button audit (Playwright)\n\nEvery visible button, link and toggle on 13 screens was clicked by `tests/buttons.spec.js` in Chromium, each one from a fresh page load, with a fixed clock (12:00 noon in Lahore). A control passes when it does something visible (goes to a screen, opens or closes a window, changes the screen, shows a message, or moves focus) without a JavaScript error. Links to other websites are listed but not opened.\n\n";
md += `Run on ${new Date().toISOString().slice(0, 10)}. **${rows.length} controls checked: ${rows.filter((r) => r.ok).length} pass, ${rows.filter((r) => !r.ok).length} fail.**\n\n`;
for (const s of order) {
  const r = rows.filter((x) => x.screen === s); if (!r.length) continue;
  md += `## ${s} (${r.length})\n\n| Control | Result | What happened |\n|---|---|---|\n` + r.map((x) => `| ${cell(x.control)} | ${x.ok ? "Pass" : "FAIL"} | ${cell(x.result)} |`).join("\n") + "\n\n";
}
fs.writeFileSync(path.join(__dirname, "..", "BUTTON_AUDIT.md"), md);
console.log("BUTTON_AUDIT.md:", rows.length, "controls,", rows.filter((r) => !r.ok).length, "failing");
