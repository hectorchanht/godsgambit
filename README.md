# Gods' Gambit

**[繁體中文](README.md) | [English](README.en.md)**

**JadeFall series（玉降系列）**：Gods' Gambit 是 JadeFall 系列其中一作（系列名在前，遊戲名在後：`JadeFall 系列 — 天弈 Gods' Gambit`）。共用的 canon、核心怪物／元素、美術聖經及 pixel-fx 均存於系列層級，不在本 repo。

https://godsgambit.dawnstudio.app/ 的線上網站檔案；本 repo 是部署來源。

**Pipeline（自 2026-11-30 起，G1）：** Cloudflare Pages 以 git 連接本 repo；每次 push 到 `main` 都會自動部署。要推出新 build：匯出 artifact，把檔案寫入本機 dist 鏡像，然後以此指令 push：

    ~/workspace/venvs/deploy/bin/python ~/workspace/game-sites/gh-push-dist.py godsgambit <dist-dir> "<message>"

切勿直接上載此項目（以 git 連接的項目會拒絕 pages-deploy-dir.py）。
基準 commit = 2026-11-30 線上網站逐 byte 相同的快照。

**測試（GAME FOCUS LOCK + 難度準則，2026-12-07）：** `cd tests && npm install && npm test`（本機副本）或 `npm run test:live`（線上網站）。固定項目：鎖定開關存在，且圖示會切換；鎖定後的棋盤永不捲動／移位，回合中途沒有任何東西遮蓋它；關卡開始即鎖定；「地獄」會改變敵方 HP/ATK/MOV 及關卡休息。此鎖是 Dawn 共用元件 `DawnFocusLock v1`（`https://dawnstudio.app/lib/dawn-focus-lock/v1/`），只以 URL 載入（沒有 vendored 副本；若載入失敗，角落會顯示紅色「!」，按下即重新載入）。

**圖示法則（Hector，conv-1771，2026-12-25）：** 遊玩畫面只顯示符號與數字。每個符號都來自共用的 Dawn Glyph Lib（index.html 內的 `G(id, size, word)`；lib 無法繪製的 id 會退回顯示其文字）。文字放在 `aria-label` 及詳情面板：點按 dock 內的單位卡，或資訊按鈕。刻意保留：標題畫面的遊戲名稱、勝利卡上的 S/A/B/C 評級。
- 地形：名稱、顏色及含義來自共用的 Dawn Map Lib（`https://dawnstudio.app/lib/dawn-map/v1/dawn-map.js`）；本遊戲只保留自己的數字 `TERRAIN_TUNING`（森林 −2 傷害），`tests/terrain.test.mjs` 以 `checkTuning` 核對。
- 版面：HUD 列 56px（若再矮，共用設定 lib 會在載入後把它撐高，令棋盤移位）、棋盤、dock 72px。直向螢幕把 8x6 棋盤轉四分之一圈顯示，己方在下；規則保留自己的 x,y，只有 `col()` / `row()` / `cellAt()` 知道棋盤已轉向。
- 測試：`npm run test:icon-law`（320x640，zh + en，由標題畫面到落敗卡），屬 `npm test` 一部分。fleet lint 為 `node ~/agent-board/tools/design-lint/lint.js games --only godsgambit`（T33-T35，線上網站）。

**彈出視窗（Hector，conv-679）：** 在彈出視窗以外按下並在以外放開，即會關閉它。index.html 內由一個 handler 負責所有 overlay：`OVERLAY_CLOSE` 把 overlay id 對應到其關閉按鈕所用的函式，因此新的彈出視窗只需在該處加一項。玩家必須回應的 overlay（標題、勝利／落敗卡）則改為帶有 `data-must-answer="<reason>"`。測試：`npm run test:popup`（320x640，觸控 + 滑鼠），屬 `npm test` 一部分；fleet lint 規則 T41（`node ~/agent-board/tools/design-lint/lint.js check <repo>`）。

**攻擊預覽由第二關開始（Supercell gate，2027-01-01）：** 新玩家第一關撳紅格即出手（`firstMap()`）；首次通過第一關後寫入 `tianyi-past-map1`，此後各關（包括重玩第一關）先出預覽再確認。`tests/first-map.test.mjs` 守住。

**新手禮包：** 復盤券 ×3 及「天弈初子」外觀，清過第一關後於 ⚙ 出現，存於 `godsgambit.save`（共用 Dawn Save）。復盤券返到今回合開始，計多一回合，故不能換取更佳評級。戰鬥進度本身不存檔。測試：`tests/save-pack.test.mjs`。
