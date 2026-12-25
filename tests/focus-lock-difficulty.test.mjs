#!/usr/bin/env node
/* Gods' Gambit 天弈 — GAME FOCUS LOCK + difficulty doctrine pins (dawn-games listing audit 2026-12-07).
 *   npm test                      local copy of this repo (served on 127.0.0.1; the lock lib still loads from dawnstudio.app)
 *   npm run test:live             https://godsgambit.dawnstudio.app/
 *   node focus-lock-difficulty.test.mjs <url> [--shots <dir>]
 * Exit 1 on any failure. Phone viewport 390x844 with touch, system Chrome.
 *   (i)   the shared lock toggle (DawnFocusLock v1) sits in the HUD, >=44px hit / >=22px icon, and its icon swaps on tap;
 *   (ii)  while locked the page does not scroll and the board does not shift — wheel, touch drag, scrollTo,
 *         and a full enemy turn (no banner or overlay appears over the board mid-round);
 *   (iii) a round (stage) start sets it locked — also after a manual unlock; a win/loss releases it;
 *   (iv)  picking 地獄 (top difficulty) changes the named numbers: enemy HP ×1.5, ATK +2, MOV +1, stage rest 0.
 */
import { chromium } from "playwright";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const shotDir = args.includes("--shots") ? args[args.indexOf("--shots") + 1] : null;
let url = args.includes("--live") ? "https://godsgambit.dawnstudio.app/" : args.find((a) => /^https?:/.test(a));
let fails = 0;
const ok = (m) => console.log("ok   " + m);
const fail = (m) => { fails++; console.log("FAIL " + m); };
const check = (cond, m) => (cond ? ok(m) : fail(m));

let srv = null;
if (!url) {
  const root = path.join(here, "..");
  const types = { ".html": "text/html", ".js": "application/javascript", ".png": "image/png", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json" };
  srv = http.createServer((q, s) => {
    const p = path.join(root, decodeURIComponent(q.url.split("?")[0]).replace(/^\/$/, "/index.html"));
    if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { s.writeHead(404); return s.end(); }
    s.writeHead(200, { "content-type": types[path.extname(p)] || "application/octet-stream" });
    fs.createReadStream(p).pipe(s);
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  url = `http://127.0.0.1:${srv.address().port}/`;
}
console.log("target " + url);

const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });

async function fresh(diff) {
  const page = await ctx.newPage();
  await page.addInitScript((d) => { try { localStorage.setItem("tianyi-diff", d); } catch (e) {} }, diff || "novice");
  await page.goto(url, { waitUntil: "load" });
  await page.waitForFunction(() => window.TIANYI !== undefined, null, { timeout: 8000 }).catch(() => {});
  return page;
}
const lockState = (page) => page.evaluate(() => {
  const b = document.getElementById("btnLock");
  if (!b) return null;
  const svg = b.querySelector("svg"), r = b.getBoundingClientRect(), ir = svg ? svg.getBoundingClientRect() : { width: 0, height: 0 };
  return { state: b.getAttribute("data-state"), icon: svg && svg.getAttribute("data-state"), pressed: b.getAttribute("aria-pressed"),
    w: r.width, h: r.height, iw: ir.width, ih: ir.height, top: r.top, right: innerWidth - r.right, inHud: !!b.closest(".topbar"),
    aboveBoard: r.bottom <= document.getElementById("boardwrap").getBoundingClientRect().top + 1,
    locked: window.TIANYI && window.TIANYI.lock() ? window.TIANYI.lock().locked() : null };
});
const boardRect = (page) => page.evaluate(() => { const r = document.getElementById("boardwrap").getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10).join(","); });

try {
  /* ---------------- (i) + (iii): toggle present, swaps, round start locks ---------------- */
  {
    const page = await fresh("novice");
    const hasApi = await page.evaluate(() => !!window.TIANYI && !!window.DawnFocusLock);
    check(hasApi, "game API + shared DawnFocusLock loaded");
    const shared = await page.evaluate(() => {
      const srcs = [...document.scripts].map((x) => x.src).filter(Boolean);
      return { lib: srcs.includes("https://dawnstudio.app/lib/dawn-focus-lock/v1/dawn-focus-lock.js"), copies: srcs.filter((x) => /dawn-focus-lock/.test(x) && x !== "https://dawnstudio.app/lib/dawn-focus-lock/v1/dawn-focus-lock.js").concat(/vendor\/dawn-focus-lock/.test(document.documentElement.outerHTML) ? ["vendor fallback in page"] : []),
        mark: !!(document.getElementById("btnLock") || {}).hasAttribute && document.getElementById("btnLock").hasAttribute("data-dawn-focus-lock") };
    });
    check(shared.lib && shared.mark && shared.copies.length === 0, `(i) toggle is the shared lib from dawnstudio.app, no vendored/private copy (${JSON.stringify(shared.copies)})`);
    let s = await lockState(page);
    check(!!s, "(i) lock toggle #btnLock present");
    if (s) {
      check(s.inHud, "(i) toggle sits in the HUD bar above the board");
      check(s.w >= 44 && s.h >= 44, `(i) hit area >=44px (${s.w}x${s.h})`);
      check(s.iw >= 22 && s.ih >= 22, `(i) icon >=22px (${s.iw}x${s.ih})`);
      check(s.right < 40 && s.aboveBoard, `(i) top-right corner of the game HUD, above the board (top ${Math.round(s.top)}, right gap ${Math.round(s.right)})`);
      check(s.state === "unlocked", "(iii) on the title screen (no round yet) the lock is open");
    }
    await page.click("#btnStart");
    await page.waitForTimeout(300);
    s = await lockState(page);
    check(s && s.state === "locked" && s.icon === "locked" && s.pressed === "true" && s.locked === true, "(iii) round start sets locked (icon = closed padlock)");
    if (shotDir) { fs.mkdirSync(shotDir, { recursive: true }); await page.waitForTimeout(900); await page.screenshot({ path: path.join(shotDir, "godsgambit-390x844-locked.png") }); }
    await page.tap("#btnLock");
    s = await lockState(page);
    check(s && s.state === "unlocked" && s.icon === "unlocked" && s.pressed === "false", "(i) one tap → icon swaps to open padlock");
    await page.tap("#btnLock");
    s = await lockState(page);
    check(s && s.state === "locked" && s.icon === "locked", "(i) second tap → icon swaps back to closed padlock");
    await page.tap("#btnLock"); // manual unlock mid-round …
    await page.evaluate(() => window.retryMap());
    await page.waitForTimeout(200);
    s = await lockState(page);
    check(s && s.state === "locked", "(iii) next round start re-locks after a manual unlock");
    await page.evaluate(() => { window.TIANYI.S.units.filter((u) => u.side === "foe").forEach((u) => { u.hp = 0; }); window.checkEnd(); });
    s = await lockState(page);
    check(s && s.state === "unlocked", "(iii) round end (win card) releases the lock");
    await page.close();
  }

  /* ---------------- (ii): locked surface does not scroll / shift; no mid-round overlay ---------------- */
  {
    const page = await fresh("novice");
    await page.click("#btnStart");
    await page.waitForTimeout(1500); // stage intro (tile cascade) done
    const s = await lockState(page);
    check(s && s.state === "locked", "(ii) precondition: locked");
    const ob = await page.evaluate(() => [getComputedStyle(document.documentElement).overscrollBehaviorY, getComputedStyle(document.body).overscrollBehaviorY]);
    check(ob[0] === "none" && ob[1] === "none", `(ii) overscroll-behavior none on html/body (${ob})`);
    const r0 = await boardRect(page);
    const box = await page.locator("#boardwrap").boundingBox();
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.wheel(0, 600);
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: cx, y: cy }] });
    for (let i = 1; i <= 8; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: cx, y: cy - i * 40 }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.evaluate(() => { window.scrollTo(0, 400); document.documentElement.scrollTop = 400; document.body.scrollTop = 400; });
    await page.waitForTimeout(150);
    const sc = await page.evaluate(() => [scrollX, scrollY, document.documentElement.scrollTop, document.body.scrollTop]);
    check(sc.every((v) => v === 0), `(ii) page did not scroll while locked (${sc})`);
    check((await boardRect(page)) === r0, "(ii) board did not shift after wheel / drag / scrollTo");
    // a full enemy turn: sample the board rect + what sits over the board centre every frame
    const turn = await page.evaluate(async () => {
      const bw = document.getElementById("boardwrap");
      const rect = () => { const r = bw.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10).join(","); };
      const r0 = rect(), shifts = new Set(), covers = new Set();
      window.startEnemyPhase();
      const t0 = performance.now();
      await new Promise((res) => {
        (function f() {
          const r = rect(); if (r !== r0) shifts.add(r);
          const br = bw.getBoundingClientRect();
          for (const [fx, fy] of [[0.5, 0.42], [0.25, 0.5], [0.75, 0.5]]) {
            const el = document.elementFromPoint(br.x + br.width * fx, br.y + br.height * fy);
            if (el && !bw.contains(el)) covers.add(el.id || el.className || el.tagName);
          }
          if ((window.TIANYI.S.phase === "player" && performance.now() - t0 > 400) || performance.now() - t0 > 15000) return res();
          requestAnimationFrame(f);
        })();
      });
      await new Promise((r) => setTimeout(r, 1300)); // the old banner lived 1.15s after the turn flip
      const br = bw.getBoundingClientRect(), el = document.elementFromPoint(br.x + br.width / 2, br.y + br.height * 0.42);
      if (el && !bw.contains(el)) covers.add(el.id || el.className || el.tagName);
      const bannerish = [...bw.querySelectorAll("*")].filter((n) => /banner/i.test(n.className + " " + n.id) && getComputedStyle(n).opacity !== "0").length;
      return { shifts: [...shifts], covers: [...covers], bannerish, phase: window.TIANYI.S.phase, turn: window.TIANYI.S.turn };
    });
    check(turn.phase === "player" && turn.turn === 2, `(ii) enemy turn completed (phase ${turn.phase}, turn ${turn.turn})`);
    check(turn.shifts.length === 0, `(ii) board never shifted through the turn change (${turn.shifts.length} shifts)`);
    check(turn.covers.length === 0 && turn.bannerish === 0, `(ii) nothing appeared over the board mid-round (covers: ${turn.covers.join("|") || "none"}, banners: ${turn.bannerish})`);
    await page.close();
  }

  /* ---------------- (iv): top difficulty changes the named numbers ---------------- */
  {
    const page = await fresh("novice");
    const labels = await page.$$eval("#diffRow button", (bs) => bs.map((b) => b.getAttribute("data-diff") + "=" + b.getAttribute("aria-label")));
    check(labels.length === 3 && labels[2].startsWith("hell=") && labels[2].includes("地獄"), `(iv) title offers 3 tiers, top = 地獄 (${labels.join(", ")})`);
    await page.click("#diffRow button[data-diff=hell]");
    const note = await page.textContent("#diffNote");
    check(/×1\.5/.test(note) && /\+2/.test(note) && /\+1/.test(note) && /\+0/.test(note), `(iv) title states the 地獄 numbers ("${note}")`);
    await page.click("#btnStart");
    await page.waitForTimeout(200);
    const r = await page.evaluate(() => {
      const T = window.TIANYI, base = T.MAPS[0].foes;
      const live = T.S.units.filter((u) => u.side === "foe");
      return { key: T.S.diff.key, rest: T.S.diff.rest, novRest: T.DIFFS.novice.rest,
        rows: live.map((u, i) => ({ n: u.nkey, hp: u.hp, maxHp: u.maxHp, atk: u.atk, mov: u.mov, bhp: base[i].hp, batk: base[i].atk, bmov: base[i].mov })),
        pill: document.getElementById("mapPill").getAttribute("aria-label"), stars: document.querySelectorAll("#mapPill [data-glyph=star]").length };
    });
    check(r.key === "hell", "(iv) run started on 地獄");
    const allRight = r.rows.length === 3 && r.rows.every((x) => x.hp === Math.round(x.bhp * 1.5) && x.maxHp === x.hp && x.atk === x.batk + 2 && x.mov === x.bmov + 1);
    check(allRight, `(iv) enemy HP ×1.5 / ATK +2 / MOV +1 on the live board (${r.rows.map((x) => `${x.n} ${x.bhp}→${x.hp} ${x.batk}→${x.atk} ${x.bmov}→${x.mov}`).join("; ")})`);
    check(r.rest === 0 && r.novRest === 5, `(iv) stage rest heal 5 → 0 on 地獄`);
    check(r.pill.includes("地獄") && r.stars === 3, `(iv) HUD shows the difficulty: 3 stars, named for screen readers ("${r.pill}")`);
    await page.close();
    const p2 = await fresh("novice");
    await p2.click("#btnStart");
    const same = await p2.evaluate(() => window.TIANYI.S.units.filter((u) => u.side === "foe").every((u, i) => { const b = window.TIANYI.MAPS[0].foes[i]; return u.hp === b.hp && u.atk === b.atk && u.mov === b.mov; }));
    check(same, "(iv) 入門 keeps the base numbers (control)");
    await p2.close();
  }
} catch (e) {
  fail("exception: " + (e && e.stack || e));
} finally {
  await browser.close();
  if (srv) srv.close();
}
console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
process.exit(fails ? 1 : 0);
