# Context: Realm Defense

- Browser tower-defense game: canvas 2D, plain JavaScript, Tailwind and Font Awesome from CDNs. No build step, no package.json.
- `index.html` is the page (loads `main.js`); `main.js` is the game; `README.md` describes the game and how to run it.
- The HUD panel (`#healthDisplay`, `#moneyDisplay`, `#waveDisplay` in `index.html`) is updated by `drawUI()` in `main.js`.
- Game state lives in globals at the top of the script: `enemies`, `towers`, `projectiles`, `money`, `health`, `wave`, `gameOver`; enemies follow `pathPoints`.
- Project check: `node --check main.js` for syntax. Smoke check: a Playwright script that serves the repo with `python3 -m http.server`, aborts non-local (CDN) requests, fails on page errors or console errors from 127.0.0.1, and asserts that enemies move, a click places a tower (-$50) and the HUD matches the game state.
- Known gameplay bugs, not fixed yet: waves can overlap when towers clear a wave before the next enemy spawns; the first wave shows as "Wave: 2"; clicks still place towers after game over, and towers can go on the path; an enemy killed on the last path point still costs 1 health.
- Keep the game original: its own art, names and levels, not a copy of another game's.
