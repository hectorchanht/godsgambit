# Gods' Gambit

**[繁體中文](README.md) | [English](README.en.md)**

**JadeFall series (玉降系列)** — Gods' Gambit is one entry in the JadeFall series (series name first, game name after: `JadeFall 系列 — 天弈 Gods' Gambit`). Shared canon, core monsters/elements, art bible and pixel-fx live at series level, not in this repo.

Live site files for https://godsgambit.dawnstudio.app/ — this repo is the deploy source.

**Pipeline (since 2026-11-30, G1):** Cloudflare Pages is git-connected to this repo; every push to `main` auto-deploys. To ship a new build: export the artifact, write the files into the local dist mirror, then push with

    ~/workspace/venvs/deploy/bin/python ~/workspace/game-sites/gh-push-dist.py godsgambit <dist-dir> "<message>"

Do NOT direct-upload this project (pages-deploy-dir.py is rejected on git-connected projects).
Baseline commit = byte-identical snapshot of the live site on 2026-11-30.

**Tests (GAME FOCUS LOCK + difficulty doctrine, 2026-12-07):** `cd tests && npm install && npm test` (local copy) or `npm run test:live` (live site). Pins: lock toggle present + icon swaps; locked board never scrolls/shifts and nothing covers it mid-round; stage start locks; 地獄 changes enemy HP/ATK/MOV and stage rest. The lock is the shared Dawn component `DawnFocusLock v1` (`https://dawnstudio.app/lib/dawn-focus-lock/v1/`), loaded by URL only (no vendored copy; if it fails to load, the corner shows a red "!" that reloads).

**Icon law (Hector, conv-1771, 2026-12-25):** a play surface shows signs and numbers only. Every sign comes from the shared Dawn Glyph Lib (`G(id, size, word)` in index.html; an id the lib cannot draw falls back to its word). The words are the `aria-label` and the detail sheets: tap the unit card in the dock, or the info button. Kept on purpose: the game's name on the title, the S/A/B/C grade on the win card.
- Ground: names, colours and meanings come from the shared Dawn Map Lib (`https://dawnstudio.app/lib/dawn-map/v1/dawn-map.js`); this game keeps only its number, `TERRAIN_TUNING` (forest: −2 damage), and `tests/terrain.test.mjs` checks it with `checkTuning`.
- Layout: HUD bar 56px (shorter and the shared settings lib grows it after load, which moves the board), board, dock 72px. A portrait screen shows the 8x6 board turned a quarter, own side at the bottom; the rules keep their own x,y, and only `col()` / `row()` / `cellAt()` know the turn.
- Tests: `npm run test:icon-law` (320x640, zh + en, title to lose card), part of `npm test`. The fleet lint is `node ~/agent-board/tools/design-lint/lint.js games --only godsgambit` (T33-T35, live site).

**Popups (Hector, conv-679):** a popup closes on a press that starts and ends outside it. One handler in index.html does it for all overlays: `OVERLAY_CLOSE` maps an overlay id to the function its close button uses, so a new popup needs one entry there. An overlay the player must answer (title, win / lose card) carries `data-must-answer="<reason>"` instead. Test: `npm run test:popup` (320x640, touch + mouse), part of `npm test`; fleet lint rule T41 (`node ~/agent-board/tools/design-lint/lint.js check <repo>`).

**The forecast starts with map 2 (Supercell gate, 2027-01-01):** on the first map a new player strikes with one tap on a red tile (`firstMap()`). Clearing it once stores `tianyi-past-map1`; from then on every map, map 1 included, shows the forecast before the blow. Pinned by `tests/first-map.test.mjs`.

**Starter pack:** three rewind tickets and the First Piece look, in ⚙ once stage 1 is cleared, kept in `godsgambit.save` (shared Dawn Save). A ticket returns to the start of the turn and counts as one more turn, so it cannot buy a better grade. Battle progress itself is not saved. Test: `tests/save-pack.test.mjs`.
