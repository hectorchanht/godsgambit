// God's Gambit — map 1 is pick, walk, strike; the damage forecast is the lesson of map 2 (Supercell quality gate S2/S7).
//   node tests/first-map.test.mjs [url] [--file other.html]
// Fails if broken:
//   (a) on a new player's first map a tap on a red enemy does not strike at once, or a forecast asks to be read;
//   (b) on map 2, or on map 1 once it has been cleared, a tap strikes without the forecast, or HP goes before the confirm;
//   (c) winning map 1 does not bring the forecast.
import path from "node:path";
import { chromium } from "playwright";

const i = process.argv.indexOf("--file"), file = path.resolve(i > 0 ? process.argv[i + 1] : new URL("../index.html", import.meta.url).pathname);
const url = process.argv.slice(2).find((a) => a.startsWith("http")) || "http://godsgambit.test/";
let bad = 0;
const check = (name, ok, got) => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : " — " + JSON.stringify(got)}`); if (!ok) bad++; };
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
  await ctx.route(/cloudflareinsights|posthog|fonts\./, (r) => r.abort());
  await ctx.route("http://godsgambit.test/**", (r) => new URL(r.request().url()).pathname === "/" ? r.fulfill({ path: file, contentType: "text/html" }) : r.fulfill({ status: 404 }));
  const page = await ctx.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(url); await page.waitForFunction(() => window.TIANYI && window.DawnGlyph);
  await page.tap("#btnStart"); await page.waitForTimeout(900);
  // stand the first ally beside the first enemy, pick it, tap the enemy
  const strike = async () => {
    await page.waitForFunction(() => !TIANYI.S.busy && TIANYI.S.phase === "player");
    const at = await page.evaluate(() => { const S = TIANYI.S, a = S.units.find((u) => u.side === "ally" && u.hp > 0 && !u.hasActed), f = S.units.find((u) => u.side === "foe" && u.hp > 0), free = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => [f.x + x, f.y + y]).find(([x, y]) => document.querySelector(`.tile[data-x="${x}"][data-y="${y}"]`) && !S.units.some((u) => u.hp > 0 && u !== a && u.x === x && u.y === y));
      a.x = free[0]; a.y = free[1]; f.hp = f.maxHp; S.selected = null; render(); window.__f = f; window.__hp = f.hp; return { a: [a.x, a.y], f: [f.x, f.y] }; });
    await page.tap(`.tile[data-x="${at.a[0]}"][data-y="${at.a[1]}"]`); await page.waitForTimeout(80);
    await page.tap(`.tile[data-x="${at.f[0]}"][data-y="${at.f[1]}"]`); await page.waitForTimeout(700);
    return page.evaluate(() => ({ lost: window.__hp - window.__f.hp, forecast: !!TIANYI.S.forecast, asks: !!document.getElementById("btnConfirm") }));
  };
  let r = await strike();
  check("(a) map 1, new player: the tap is the blow, no forecast", r.lost > 0 && !r.forecast && !r.asks, r);
  await page.waitForFunction(() => !TIANYI.S.busy);
  await page.evaluate(() => { onWin(); }); await page.waitForTimeout(200); await page.evaluate(() => { nextMap(); }); await page.waitForTimeout(900);
  r = await strike();
  check("(b)(c) map 1 won, map 2: the forecast comes first, no HP lost yet", r.lost === 0 && r.forecast && r.asks, r);
  await page.tap("#btnConfirm"); await page.waitForTimeout(700);
  check("(b) map 2: the confirm is the blow", await page.evaluate(() => window.__f.hp < window.__hp));
  await page.waitForFunction(() => !TIANYI.S.busy);
  await page.reload(); await page.waitForFunction(() => window.TIANYI && window.DawnGlyph); await page.tap("#btnStart"); await page.waitForTimeout(900);
  r = await strike();
  check("(b) map 1 again, after clearing it: the forecast stays", r.lost === 0 && r.asks, r);
  check("no page errors", !errors.length, errors);
} finally { await browser.close(); }
console.log(bad ? `${bad} FAILED` : "first-map ok"); process.exit(bad ? 1 : 0);
