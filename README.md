# Realm Defense

A small tower-defense game that runs in the browser. Plain HTML, JavaScript and a 2D canvas: no build step and nothing to install.

## How to play

- Enemies walk along the grey path from the left edge of the map to the right edge.
- Click on the map to build a tower for $50. You start with $100.
- Towers shoot the nearest enemy in range. Each enemy you defeat earns $10.
- Each enemy that reaches the end of the path costs 1 health. You start with 10 health; at 0 the game is over.
- Every wave has more enemies, and they are faster and tougher.

## How to run

Open `index.html` in a browser, or serve the folder and open it:

    python3 -m http.server 8000

then go to http://localhost:8000/.

Styling (Tailwind CSS, fonts) and the map background load from the internet; the game itself works without them.

## Files

- `index.html`: the page, its styles and the HUD panel
- `main.js`: the game (enemies, towers, projectiles, waves, game loop)
