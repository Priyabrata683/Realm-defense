# Context: Realm Defense

- Browser tower-defense game: canvas 2D, plain JavaScript, Tailwind and Font Awesome from CDNs. No build step, no package.json.
- `index.html` is the page (loads `main.js`); `main.js` is the game; `README.md` describes the game and how to run it.
- The HUD panel (`#healthDisplay`, `#moneyDisplay`, `#waveDisplay` in `index.html`) is updated by `drawUI()` in `main.js`.
- Game state lives in globals at the top of the script: `enemies`, `towers`, `projectiles`, `money`, `health`, `wave`, `gameOver`; enemies follow `pathPoints`.
- Project check: `node --check main.js` for syntax. Smoke check: a Playwright script that serves the repo with `python3 -m http.server`, aborts non-local (CDN) requests, fails on page errors or console errors from 127.0.0.1, and asserts that enemies move, a click places a tower (-$50) and the HUD matches the game state.
- Wave rules: `wave` is the current wave (starts at 1). spawnWave() schedules `wave + 2` enemies 1 s apart and counts them in `enemiesToSpawn`. gameLoop starts the next wave (`wave++; spawnWave();`) only when `enemies` is empty and `enemiesToSpawn === 0`.
- Clicks build nothing after game over, or when the tower centre is < 30px (path half-width 10 + tower radius 20) from any path segment (`isOnPath`). Enemy.update() does nothing for a dead enemy (health <= 0); dead enemies are filtered out in gameLoop.
- Bug checks (Playwright, kept outside the repo in the session scratchpad, not durable): check-waves.js, check-clicks.js, check-leak.js plus the shared rd-harness.js; usage `node <check>.js <repoDir> <port>`.
- Keep the game original: its own art, names and levels, not a copy of another game's.
