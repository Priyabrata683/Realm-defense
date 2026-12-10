# Lessons

<!-- Mistakes worth not repeating: what went wrong, what to do instead. -->

- A rename plus a new file at the old path in one commit loses rename tracking (blame starts over): commit the git mv on its own first.
- The sandbox blocks CDNs: browser checks should abort non-local requests and count only errors from the game's own URLs.
- Browser checks on game logic: inject state with one synchronous page.evaluate (top-level `let` globals are reachable) and wait for requestAnimationFrame frames inside the page, not wall-clock sleeps. #uiPanel covers canvas x 10-220, y 10-152, so real clicks there hit the panel.
- Reading whole big files (e.g. a 2,000-line main.js) burns tokens on every agent → grep for the part you need, then read it with offset/limit.
