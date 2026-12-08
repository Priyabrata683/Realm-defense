# Decisions

<!-- Append newest last: date, decision, why. -->

- 2026-12-08: Page renamed README.md -> index.html and script Realm-defense-clone -> main.js with git mv, committed alone; README.md is now a real README. Why: the page loaded main.js, which did not exist, so the game never ran.
- 2026-12-08: drawUI() writes Health/Money/Wave into #healthDisplay/#moneyDisplay/#waveDisplay instead of drawing them on the canvas. Why: the canvas text was hidden under #uiPanel and the panel showed stale numbers.
- 2026-12-08: Fixed four gameplay bugs in main.js. Waves: `enemiesToSpawn` counter, and `wave++` moved from spawnWave() into gameLoop, so wave N is shown and built as wave N and a wave can't start mid-wave. Clicks: ignored after game over and within 30px of the path. Leak: dead enemies return early in Enemy.update(). Side effect: each wave is one step weaker than before (enemies used to be built with wave+1 stats).
