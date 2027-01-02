// God's Gambit — the starter pack gives what its card prints, and a rewind ticket returns to the start of the turn.
//   node tests/save-pack.test.mjs [url] [--file other.html]
// Fails if broken:
//   (a) the card shows before stage 1 is cleared, does not fit 320px, gives something without the tester unlock, or gives other numbers than it prints;
//   (b) the pack or its tickets are lost by a reload, or the pack is for sale again;
//   (c) a rewind does not put every piece back, is free, does not count as one more turn, or is offered with nothing to take back or no ticket left;
//   (d) a lost battle cannot be rewound to the turn before it; the buttons of the lose card do not fit 320px;
//   (e) a damaged save resets the pack without a word, or blocked storage gives a pack that cannot be kept.
import path from "node:path";
import { chromium } from "playwright";

const at = process.argv.indexOf("--file"), file = path.resolve(at > 0 ? process.argv[at + 1] : new URL("../index.html", import.meta.url).pathname);
const url = process.argv.slice(2).find((a) => a.startsWith("http")) || "http://godsgambit.test/";
const KEY = "godsgambit.save", buy = "#dgsSheet #dawnPack button";
let bad = 0;
const check = (name, ok, got) => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : " — " + JSON.stringify(got)}`); if (!ok) bad++; };
const browser = await chromium.launch();
async function open(seed = {}, init) {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  await ctx.route(/cloudflareinsights|posthog|fonts\./, (r) => r.abort());
  await ctx.route("http://godsgambit.test/**", (r) => new URL(r.request().url()).pathname === "/" ? r.fulfill({ path: file, contentType: "text/html" }) : r.fulfill({ status: 404 }));
  await ctx.addInitScript((kv) => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; for (const k in kv) localStorage.setItem(k, kv[k]); } }, seed);
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage(), errors = []; page.on("pageerror", (e) => errors.push(String(e)));
  const boot = () => page.waitForFunction(() => window.TIANYI && document.querySelector("#dgsSheet #dawnPack"));
  await page.goto(url); await boot();
  return { page, errors, boot, done: async (name) => { check(`no page errors (${name})`, !errors.length, errors); await ctx.close(); } };
}
const play = async (page) => { await page.evaluate(() => document.getElementById("btnStart").click()); await page.waitForTimeout(300); };
const units = (page) => page.evaluate(() => JSON.stringify(TIANYI.S.units));
const hurt = (page) => page.evaluate(() => { const a = TIANYI.S.units[0]; a.hp = 1; a.hasActed = a.hasMoved = true; render(); });
await Promise.all([
  (async () => {
    const { page, boot, done } = await open(); await page.waitForTimeout(1000);
    check("(a) no pack before stage 1 is cleared", !(await page.$(buy)));
    await page.evaluate(() => localStorage.setItem("tianyi-past-map1", "1")); await page.waitForSelector(buy, { state: "attached" });
    await page.evaluate(() => document.getElementById("dgsGear").click());
    const card = await page.evaluate((q) => { const s = document.getElementById("dgsSheet"); return { h: document.querySelector(q).getBoundingClientRect().height, wide: s.scrollWidth <= s.clientWidth, list: [...document.querySelectorAll("#dawnPack li")].map((l) => l.innerText.replace(/\s+/g, "")).join() }; }, buy);
    check("(a) the card fits 320px with a 44px button", card.h >= 44 && card.wide, card);
    check("(a) the card prints three tickets and the look", card.list === "復盤券×3,天弈初子（我方金邊棋子）×1", card.list);
    await page.tap(buy);
    check("(a) no unlock: nothing given, and the card says so", await page.evaluate(() => !SAVE.data().pack && !SAVE.data().tickets) && /付款未開通/.test(await page.innerText("#dawnPack [role=status]")));
    await page.evaluate(() => localStorage.setItem("dawn-tester-unlock", "1")); await page.tap(buy);
    const own = () => page.evaluate(() => [SAVE.data().tickets, document.body.classList.contains("firstpiece")].join());
    check("(a) unlocked: three tickets and the look, the card is gone", await own() === "3,true" && !(await page.$(buy)), await own());
    await page.reload(); await boot(); await page.waitForTimeout(1000);
    check("(b) after a reload: kept, not for sale", await own() === "3,true" && !(await page.$(buy)), await own());
    await play(page);
    check("(c) nothing to take back: no rewind button", !(await page.$("#btnRewind")));
    const before = await units(page); await hurt(page);
    const dock = await page.evaluate(() => ["btnInfo", "btnRewind", "btnEnd"].map((i) => { const r = document.getElementById(i).getBoundingClientRect(); return [r.left, r.right, r.height].map(Math.round); }));
    check("(c) the three dock buttons fit 320px", dock.every((r) => r[0] >= 0 && r[1] <= 320 && r[2] >= 44), dock);
    await page.tap("#btnRewind");
    const r = await page.evaluate(() => [TIANYI.S.turn, TIANYI.S.totalTurns, SAVE.data().tickets, !!document.getElementById("btnRewind")].join());
    check("(c) a rewind puts every piece back, costs one ticket and one turn", await units(page) === before && r === "2,1,2,false", r);
    await page.evaluate(() => { TIANYI.S.units.forEach((u) => { if (u.side === "ally") u.hp = 0; }); TIANYI.S.phase = "foe"; render(); onLose(); });
    const lose = await page.evaluate(() => [...document.querySelectorAll("#ocard button")].map((b) => { const q = b.getBoundingClientRect(); return [q.left, q.right, q.height].map(Math.round); }));
    check("(d) the lose card fits 320px with the rewind on it", lose.length === 3 && lose.every((q) => q[0] >= 0 && q[1] <= 320 && q[2] >= 44), lose);
    await page.tap("#btnRewindLose");
    const back = await page.evaluate(() => [TIANYI.S.phase, TIANYI.S.turn, SAVE.data().tickets, document.getElementById("overlay").classList.contains("show")].join());
    check("(d) a lost battle returns to the start of its last turn", await units(page) === before && back === "player,3,1,false", back);
    await hurt(page); await page.tap("#btnRewind"); await hurt(page);
    check("(c) the last ticket is spent: no button", await page.evaluate(() => SAVE.data().tickets === 0 && !document.getElementById("btnRewind")));
    await done("pack");
  })(),
  (async () => {
    const { page, done } = await open({ [KEY]: JSON.stringify({ v: 1, data: { pack: true, tickets: 2 } }) }); await play(page);
    const first = await units(page);
    await page.evaluate(() => { TIANYI.S.units.forEach((u) => { if (u.side === "ally") u.maxHp = u.hp = 500; }); document.getElementById("btnEnd").click(); });
    await page.waitForFunction(() => TIANYI.S.phase === "player" && TIANYI.S.turn === 2 && !TIANYI.S.busy, null, { timeout: 20000 });
    const second = await units(page); await hurt(page); await page.tap("#btnRewind");
    check("(c) after an enemy phase the rewind goes to this turn, not to the stage start", await units(page) === second && second !== first);
    await done("turns");
  })(),
  (async () => {
    const { page, done } = await open({ [KEY]: "{broken", [KEY + ".bak"]: JSON.stringify({ v: 1, data: { pack: true, tickets: 2 } }) });
    check("(e) a damaged save comes back from its backup, said out loud", await page.evaluate(() => SAVE.data().tickets === 2) && /備份/.test(await page.innerText("#scard")));
    await done("damaged");
  })(),
  (async () => {
    const { page, done } = await open({}, () => { for (const k of ["getItem", "setItem"]) Storage.prototype[k] = () => { throw new Error("blocked"); }; });
    await page.evaluate(() => { window.dawnTesterUnlocked = () => true; });
    const r = await page.evaluate(() => { let threw = ""; try { SAVE.update((d) => { d.x = 1; }); } catch (e) { threw = String(e); } return threw; });
    check("(e) blocked storage: saving does not throw, the battle starts", !r, r); await play(page);
    check("(e) blocked storage: no pack on offer", !(await page.$(buy)));
    await done("blocked");
  })(),
  (async () => {
    const { page, done } = await open({ "tianyi-past-map1": "1", "dawn-tester-unlock": "1" }); await page.waitForSelector(buy, { state: "attached" });
    const r = await page.evaluate((q) => { Storage.prototype.setItem = () => { throw new Error("full"); }; document.querySelector(q).click(); return [SAVE.data().pack, SAVE.data().tickets, document.querySelector("#dawnPack [role=status]").textContent].join(); }, buy);
    check("(e) full storage: the pack is not given, and the card says so", /^false,0,存檔失敗/.test(r), r);
    await done("full");
  })(),
]).catch((e) => check("suite ran", false, String(e.stack || e)));
await browser.close();
console.log(bad ? `save-pack FAIL (${bad})` : "save-pack ok"); process.exit(bad ? 1 : 0);
