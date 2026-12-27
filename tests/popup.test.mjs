// Gods' Gambit — popups close on an outside click (Hector, conv-679), at 320x640.
//   node popup.test.mjs [url]      default: this repo's index.html, served on 127.0.0.1
// Fails if broken: a detail sheet that stays open on a press outside it, closes on a press inside it or on a drag that
// starts inside and ends outside; a page that stays blocked after; a title / win / lose card that a stray press dismisses.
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
console.log("target " + url);
const browser = await chromium.launch({ channel: "chrome" });
const OUT = { x: 160, y: 8 }; // above every card: the backdrop

async function run(touch) {
  const tag = touch ? "touch" : "mouse";
  const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, hasTouch: touch, isMobile: touch }), page = await ctx.newPage(), errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  await page.goto(url); await page.waitForFunction(() => window.TIANYI); await page.waitForTimeout(500);
  const press = (p) => (touch ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y));
  const shown = (id) => page.evaluate((i) => document.getElementById(i).classList.contains("show"), id);
  const outside = (id) => page.evaluate(([i, p]) => document.elementFromPoint(p.x, p.y) === document.getElementById(i), [id, OUT]);
  const inside = () => page.evaluate(() => { const r = document.querySelector("#scard h2").getBoundingClientRect(); return { x: r.left + 6, y: r.top + r.height / 2 }; });
  const mustAnswer = async (id, name) => {
    check(await outside(id), `${tag} ${name}: the press lands on its backdrop`);
    await press(OUT); await page.waitForTimeout(80);
    check(await shown(id), `${tag} ${name}: a press outside does not dismiss it`);
    check(await page.evaluate((i) => (document.getElementById(i).getAttribute("data-must-answer") || "").trim().split(/\s+/).length >= 3, id), `${tag} ${name}: says why it must be answered`);
  };
  const leavable = async (name, opener) => {
    await page.click(opener); check(await shown("sheet"), `${tag} ${name}: opens`);
    await press(await inside()); check(await shown("sheet"), `${tag} ${name}: a press inside keeps it open`);
    if (!touch) {
      const p = await inside(); await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move(OUT.x, OUT.y); await page.mouse.up();
      check(await shown("sheet"), `${tag} ${name}: a drag from inside to outside keeps it open`);
      if (!(await shown("sheet"))) await page.click(opener);
      await page.mouse.move(OUT.x, OUT.y); await page.mouse.down(); await page.mouse.move(p.x, p.y); await page.mouse.up();
      check(await shown("sheet"), `${tag} ${name}: a drag from outside to inside keeps it open`);
      if (!(await shown("sheet"))) await page.click(opener);
    }
    check(await outside("sheet"), `${tag} ${name}: the press lands on its backdrop`);
    await press(OUT); await page.waitForTimeout(80);
    check(!(await shown("sheet")), `${tag} ${name}: a press outside closes it`);
  };

  await mustAnswer("titleScreen", "title");
  await leavable("title info", "#btnTitleInfo");
  check((await shown("titleScreen")) && (await page.evaluate(() => document.activeElement.id)) === "btnTitleInfo", `${tag} title info: the title is back, focus on its button`);
  await page.click("#btnStart"); await page.waitForTimeout(900);
  await leavable("game info", "#btnInfo");
  await page.click('.tile[data-x="0"][data-y="2"]'); await leavable("unit card", "#btnCard");
  check(await page.evaluate(() => !!TIANYI.S.selected), `${tag} unit card: the press outside did not also reach the board`);
  await page.evaluate(() => { TIANYI.S.units.forEach((u) => { if (u.side === "foe") u.hp = 0; }); checkEnd(); }); await page.waitForTimeout(1900);
  await mustAnswer("overlay", "win card");
  await leavable("win details", "#ocard .btn.sq"); check(await shown("overlay"), `${tag} win details: the win card is still there`);
  await page.click("#ocard .btn.primary"); check(!(await shown("overlay")) && (await page.evaluate(() => TIANYI.S.mapIdx)) === 1, `${tag} win card: its own button goes on to stage 2`);
  await page.waitForTimeout(900);
  await page.evaluate(() => onLose()); await mustAnswer("overlay", "lose card");
  await leavable("lose details", "#ocard .btn.sq");
  await page.click("#ocard .btn.danger"); check(!(await shown("overlay")), `${tag} lose card: retry closes it`);
  check(!errs.length, `${tag} no page error ${errs}`);
  await ctx.close();
}
try { await run(true); await run(false); } catch (e) { check(false, "exception: " + e.stack); }
await browser.close(); if (srv) srv.close();
console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
process.exit(fails ? 1 : 0);
