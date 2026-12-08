# Context: Realm Defense

- Browser tower-defense game: canvas 2D, plain JavaScript, Tailwind and Font Awesome from CDNs. No build step, no package.json.
- Files are unusually named (as of the current commit):
  - `README.md` holds the game's HTML page (it loads `main.js`).
  - `Realm-defense-clone` holds the game's JavaScript, but has no extension, and no `main.js` exists, so the page as committed cannot load its script.
- Game state lives in globals at the top of the script: `enemies`, `towers`, `projectiles`, `money`, `health`, `wave`, `gameOver`; enemies follow `pathPoints`.
- Project check: `node --check <the .js file>` for syntax; for behaviour, open the HTML in Chromium with Playwright and read console errors.
- Keep the game original: its own art, names and levels, not a copy of another game's.
