// Gods' Gambit — game icon law pins (Hector, conv-1771): play surfaces show signs + numbers, words live in detail sheets.
//   node icon-law.test.mjs [url]      default: this repo's index.html, served on 127.0.0.1
// Fails if broken, at 320x640: a word on any play surface; a control without a name; a board under 70% of the screen or a
// tile under 44px; the turned board losing the rules' coordinates; a HUD that grows after load; a missing sign lib = blanks.
import { chromium } from "playwright";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let url = process.argv.slice(2).find((a) => /^https?:/.test(a)), srv = null, fails = 0;
const check = (c, m) => { if (!c) fails++; console.log((c ? "ok   " : "FAIL ") + m); };
if (!url) {
  srv = http.createServer((q, s) => {
    const p = path.join(root, q.url.split("?")[0].replace(/^\/$/, "/index.html"));
    if (!p.startsWith(root) || !fs.existsSync(p)) { s.writeHead(404); return s.end(); }
    s.writeHead(200, { "content-type": p.endsWith(".html") ? "text/html" : "application/octet-stream" }); fs.createReadStream(p).pipe(s);
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r)); url = `http://127.0.0.1:${srv.address().port}/`;
}
const browser = await chromium.launch({ channel: "chrome" });

// words a player can see inside `sel`, and controls there without a name
const scan = (page, sel) => page.evaluate((sel) => {
  const words = [], nameless = [];
  for (const r of document.querySelectorAll(sel)) {
    const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) {
      const e = n.parentElement, b = e.getBoundingClientRect(), t = n.textContent.replace(/[^\p{L}]/gu, "");
      if (t && b.width > 2 && b.height > 2 && getComputedStyle(e).visibility !== "hidden" && !e.closest("h1,.gradeStamp,.dgs-gear")) words.push(t.slice(0, 20));
    }
    for (const b of r.querySelectorAll("button")) if (b.getBoundingClientRect().width && !/\p{L}/u.test(b.getAttribute("aria-label") || "")) nameless.push(b.id || b.className);
  }
  return { words, nameless };
}, sel);
const open = async (lang, prep) => {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true }), page = await ctx.newPage(), errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript((l) => localStorage.setItem("tianyi-lang", l), lang);
  if (prep) await prep(page);
  await page.goto(url); await page.waitForFunction(() => window.TIANYI && window.DawnGameSettingsMounted); await page.waitForTimeout(500);
  return { ctx, page, errs };
};

async function surfaces(lang) {
  const { ctx, page, errs } = await open(lang);
  const clean = async (name, sel) => { const r = await scan(page, sel); check(!r.words.length && !r.nameless.length, `${lang} ${name}: signs + numbers only, every control named ${JSON.stringify(r)}`); };
  await clean("title", "#titleScreen");
  await page.tap("#btnTitleInfo");
  check((await page.textContent("#scard")).length > 400, `${lang} title info opens the words`);
  await page.tap("#btnSheetX"); await page.tap("#btnStart"); await page.waitForTimeout(900);
  await clean("idle", "#wrap");
  await page.tap('.tile[data-x="0"][data-y="2"]'); await page.waitForTimeout(100);
  await clean("unit picked", "#wrap");
  await page.tap("#btnCard");
  const s = await page.evaluate(() => ({ sheet: document.getElementById("scard").innerText, name: uname(TIANYI.S.units[1]), atk: t("atk") }));
  check(s.sheet.includes(s.name) && s.sheet.includes(s.atk), `${lang} a tap on the unit card opens its name and stats`);
  await page.tap("#btnSheetX");
  // burning, rooted, on a forest tile, next to the enemy: every mark at once
  await page.evaluate(() => { const S = TIANYI.S, a = S.units[1], b = S.units[3]; a.x = 5; a.y = 3; b.burn = 3; b.root = true; render(); });
  await page.evaluate(() => localStorage.setItem("tianyi-past-map1", "1"));   // the forecast starts after map 1 (first-map.test.mjs)
  await page.tap('.tile[data-x="6"][data-y="3"]'); await page.waitForTimeout(100);
  const fc = await page.evaluate(() => ({ shown: document.getElementById("btnCard").innerText.replace(/\s/g, ""), dmg: TIANYI.S.forecast.hit.dmg, hp: TIANYI.S.forecast.def.hp }));
  check(fc.shown.includes(`${fc.hp}→${fc.hp - fc.dmg}`), `${lang} forecast shows the HP before and after (${fc.shown})`);
  await clean("forecast", "#wrap");
  await page.tap("#btnConfirm"); await page.waitForTimeout(260);
  await clean("hit", "#wrap");
  await page.waitForFunction(() => !TIANYI.S.busy);
  check((await page.evaluate(() => TIANYI.S.units[6].hp)) === fc.hp - fc.dmg, `${lang} the blow does what the forecast said`);
  await page.tap('.tile[data-x="7"][data-y="1"]'); await clean("enemy picked", "#wrap");
  await page.tap("#btnClosePeek"); await page.tap("#btnEnd"); await page.waitForTimeout(150); await clean("enemy phase", "#wrap");
  await page.waitForFunction(() => TIANYI.S.phase === "player" && !TIANYI.S.busy, null, { timeout: 15000 });
  await page.evaluate(() => { TIANYI.S.units.forEach((u) => { if (u.side === "foe") u.hp = 0; }); TIANYI.S.units[2].hp = 0; checkEnd(); }); await page.waitForTimeout(1900);
  await clean("win card", "#ocard");
  check((await page.evaluate(() => document.querySelector(".carry .down").innerText.trim())) === "1", `${lang} a fallen unit is shown returning with 1 HP`);
  await page.evaluate(() => { TIANYI.S.mapIdx = 1; onLose(); }); await clean("lose card", "#ocard");
  check(!errs.length, `${lang} no page error ${errs}`);
  await ctx.close();
}

async function layout() {
  const { ctx, page } = await open("zh");
  await page.tap("#btnStart"); await page.waitForTimeout(200);
  const m = () => page.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), b = r("#board"), h = r("#hud"), d = r("#panel"), t = r(".tile"), a = r('.tile[data-x="0"][data-y="1"]'), f = r('.tile[data-x="7"][data-y="1"]');
    return { share: b.width * b.height / innerWidth / innerHeight, hud: h.height, top: b.top, tile: Math.min(t.width, t.height), over: Math.max(h.bottom - b.top, b.bottom - d.top), mine: a.top > f.top, end: d.bottom, right: r("#hud").right >= r("#btnLock").right && r("#btnLock").left >= r("#phasePill").right }; });
  const a = await m();
  check(a.share >= 0.7, `board covers ${Math.round(a.share * 100)}% of 320x640 (min 70%)`);
  check(a.over <= 0.5 && a.end <= 640.5 && a.right, "HUD, board and dock do not overlap and fit the screen");
  check(a.mine, "portrait: own side at the bottom, enemy on top");
  await page.waitForTimeout(4400); // the settings lib re-measures its row until 4.2s
  const b = await m();
  check(b.hud === a.hud && b.top === a.top && a.hud <= 90, `HUD keeps its height, the board does not move (${a.hud} -> ${b.hud}px)`);
  check(b.tile >= 44, `a tile is a thumb wide (${b.tile}px)`);
  // the turned board keeps the rules' coordinates: a tap on a blue tile walks to that tile, straight ahead = up
  await page.tap('.tile[data-x="0"][data-y="2"]');
  const up = await page.evaluate(() => { const q = (x) => document.querySelector(`.tile[data-x="${x}"][data-y="2"]`).getBoundingClientRect(); return q(1).left === q(0).left && q(1).top < q(0).top && dirClass({ x: 0, y: 2 }, { x: 1, y: 2 }) === "u"; });
  await page.tap('.tile[data-x="2"][data-y="2"]'); await page.waitForFunction(() => !TIANYI.S.busy && TIANYI.S.units[1].hasMoved);
  const at = await page.evaluate(() => { const u = TIANYI.S.units[1]; return [u.x, u.y].join(); });
  check(up && at === "2,2", `tap (2,2) walks to (2,2), forward is up (${at})`);
  await page.setViewportSize({ width: 800, height: 400 }); await page.waitForTimeout(200);
  check(await page.evaluate(() => { const q = (x) => document.querySelector(`.tile[data-x="${x}"][data-y="2"]`).getBoundingClientRect(); return q(1).left > q(0).left && q(1).top === q(0).top; }), "landscape: the board turns back to 8 columns");
  await ctx.close();
}

// the sign lib did not load: words come back, no blank button
async function noLib() {
  const { ctx, page } = await open("en", (p) => p.route("**/dawn-glyph.js*", (r) => r.abort()));
  await page.tap("#btnStart"); await page.waitForTimeout(200);
  const t = await page.evaluate(() => [document.getElementById("btnEnd").innerText, document.querySelector('.tile[data-x="0"][data-y="2"]').innerText]);
  check(/End turn/.test(t[0]) && /Seifuu/.test(t[1]), `without the sign lib the words show (${JSON.stringify(t)})`);
  await ctx.close();
}

try { await Promise.all([surfaces("zh"), surfaces("en"), layout(), noLib()]); } catch (e) { check(false, "exception: " + e.stack); }
await browser.close(); if (srv) srv.close();
console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
process.exit(fails ? 1 : 0);
