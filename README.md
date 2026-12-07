# Gods' Gambit

**JadeFall series (玉降系列)** — Gods' Gambit is one entry in the JadeFall series (series name first, game name after: `JadeFall 系列 — 天弈 Gods' Gambit`). Shared canon, core monsters/elements, art bible and pixel-fx live at series level, not in this repo.

Live site files for https://godsgambit.dawnstudio.app/ — this repo is the deploy source.

**Pipeline (since 2026-11-30, G1):** Cloudflare Pages is git-connected to this repo; every push to `main` auto-deploys. To ship a new build: export the artifact, write the files into the local dist mirror, then push with

    ~/workspace/venvs/deploy/bin/python ~/workspace/game-sites/gh-push-dist.py godsgambit <dist-dir> "<message>"

Do NOT direct-upload this project (pages-deploy-dir.py is rejected on git-connected projects).
Baseline commit = byte-identical snapshot of the live site on 2026-11-30.

**Tests (GAME FOCUS LOCK + difficulty doctrine, 2026-12-07):** `cd tests && npm install && npm test` (local copy) or `npm run test:live` (live site). Pins: lock toggle present + icon swaps; locked board never scrolls/shifts and nothing covers it mid-round; stage start locks; 地獄 changes enemy HP/ATK/MOV and stage rest. The lock is the shared Dawn component `DawnFocusLock v1` (`https://dawnstudio.app/lib/dawn-focus-lock/v1/`), loaded by URL only (no vendored copy; if it fails to load, the corner shows a red "!" that reloads).
