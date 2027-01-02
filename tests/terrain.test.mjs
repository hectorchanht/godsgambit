// Gods' Gambit: a ground is the shared Dawn Map Lib's ground, with this game's number.
//   node terrain.test.mjs [url] [--file other.html]
// Fails if broken: the number flips the fleet meaning; a map letter has no ground; a tile is not painted in the lib's colour;
// the forest does not take its number off a blow; the words on tap differ from the lib; no lib = no name or no cover.
import path from "node:path";
import { chromium } from "playwright";
const i = process.argv.indexOf("--file"), file = path.resolve(i > 0 ? process.argv[i + 1] : new URL("../index.html", import.meta.url).pathname);
const url = process.argv.slice(2).find((a) => a.startsWith("http")) || "http://godsgambit.test/";
let bad = 0;
const check = (ok, name, got) => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : " — " + JSON.stringify(got)}`); if (!ok) bad++; };
const browser = await chromium.launch({ channel: "chrome" });
const look = async (lang, noLib) => {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });
  await ctx.route(/cloudflareinsights|posthog|fonts\./, (r) => r.abort());
  await ctx.route("http://godsgambit.test/**", (r) => new URL(r.request().url()).pathname === "/" ? r.fulfill({ path: file, contentType: "text/html" }) : r.fulfill({ status: 404 }));
  if (noLib) await ctx.route("**/dawn-map.js*", (r) => r.abort());
  const page = await ctx.newPage(), errs = []; page.on("pageerror", (e) => errs.push(String(e)));
  await page.addInitScript((l) => localStorage.setItem("tianyi-lang", l), lang);
  await page.goto(url); await page.waitForFunction(() => window.TIANYI && window.DawnGameSettingsMounted);
  await page.tap("#btnTitleInfo"); const words = await page.textContent("#scard"); await page.tap("#btnSheetX");
  await page.tap("#btnStart"); await page.waitForTimeout(900);
  const r = await page.evaluate(() => {
    const T = TIANYI, M = window.DawnMap, S = T.S, rgb = (e) => getComputedStyle(e).backgroundColor, hex = (h) => `rgb(${[1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16)).join(", ")})`;
    const tiles = []; S.mapIdx = 1; render();
    T.MAPS[1].terrain.forEach((row, y) => [...row].forEach((c, x) => { if (c !== "." && !S.units.some((u) => u.hp > 0 && u.x === x && u.y === y)) { const e = document.querySelector(`.tile[data-x="${x}"][data-y="${y}"]`); tiles.push([c, rgb(e), e.getAttribute("aria-label"), M ? hex(M.TERRAIN[T.TERR[c]].palette[0]) : ""]); } }));
    const a = S.units[0], f = S.units.find((u) => u.side === "foe"), blow = (x, y) => { f.x = x; f.y = y; return computeHit(a, f); };
    const open = blow(0, 0), cover = blow(1, 1); // map 2: (1,1) is forest
    return { tiles, open: open.dmg, cover: cover.dmg, terr: cover.terr, tuning: T.TERRAIN_TUNING, letters: Object.keys(T.TERR), flips: M ? M.checkTuning(T.TERRAIN_TUNING) : [], detail: M ? M.detail("forest", T.TERRAIN_TUNING, LANG) : t("forest"), names: M ? T.MAPS.flatMap((m) => [...m.terrain.join("")]).filter((c) => c !== "." && !M.TERRAIN[T.TERR[c]]) : [], water: M ? M.name("water", LANG) : "~" };
  });
  await ctx.close(); return { ...r, words, errs };
};
try {
  const [zh, en, off] = await Promise.all([look("zh"), look("en"), look("en", true)]);
  for (const [l, r] of [["zh", zh], ["en", en]]) {
    check(!r.flips.length && !r.names.length, `${l} the number keeps the fleet meaning, every map letter is a shared ground`, [r.flips, r.names]);
    check(r.tiles.length > 5 && r.tiles.every((t) => t[1] === t[3]), `${l} ${r.tiles.length} ground tiles wear the lib's colours`, r.tiles);
    check(r.tiles.filter((t) => t[0] === "~").every((t) => t[2].includes(r.water)), `${l} a water tile is called ${r.water}`, r.tiles);
    check(r.words.includes(r.detail), `${l} the sign list says "${r.detail}"`);
    check(r.cover === r.open + r.tuning.forest.damageTakenAdd, `${l} a blow into the forest: ${r.open} -> ${r.cover}`);
    check(!r.errs.length, `${l} no page error`, r.errs);
  }
  check(!off.errs.length && off.terr === 2 && off.words.includes("Forest −2"), "map lib blocked: the forest still covers and still has its name", [off.errs, off.terr]);
} catch (e) { check(false, "exception", e.stack); }
await browser.close(); console.log(bad ? `${bad} FAILED` : "ALL PASS"); process.exit(bad ? 1 : 0);
