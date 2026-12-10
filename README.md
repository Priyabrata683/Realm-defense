# Lantern Keep

An original tower defense game that runs in any browser. Shadow creatures march through a night forest toward the last lantern. Build towers on the glowing stones to keep the light burning.

No build step and no dependencies: open `index.html` in a browser to play.

## How to play

- Click a glowing stone to build a tower. Click a tower to upgrade or sell it.
- Press **Start wave** when you're ready. Calling the next wave early gives bonus gold.
- Each shadow that reaches the lantern dims it. When it goes dark, the game is over.
- Every 5th wave brings a Gloom Titan.

Keys: `1` `2` `3` build the chosen tower on the selected stone, `Space` calls the next wave, `F` toggles 2x speed, `P` or `Esc` pauses, `M` toggles sound.

### Towers

| Tower | Cost | Role |
| --- | --- | --- |
| Spark Spire | 50 | Fast bolts at one target |
| Frost Bell | 70 | Pulse that damages and slows everything nearby |
| Ember Mortar | 100 | Slow lobbed shells with splash damage |

Each tower upgrades twice. Selling refunds 70% of what you spent.

### Enemies

Shades (basic), Wisps (fast, fragile), Golems (slow, armored) and the Gloom Titan boss. Waves never end, they just get harder. Your best wave is saved in the browser.

## Files

| Path | What it is |
| --- | --- |
| `index.html`, `style.css`, `game.js` | The whole game |
| `covers/` | Cover images in the three sizes CrazyGames asks for |
| `tools/package.sh` | Builds `dist/lantern-keep.zip` for upload |
| `tools/make-covers.js` | Re-renders the covers from the game (needs Playwright) |

## Publishing on CrazyGames

1. Run `./tools/package.sh` to make `dist/lantern-keep.zip`.
2. Go to [developer.crazygames.com](https://developer.crazygames.com/), sign in, and choose to submit a game.
3. Upload the zip, the three images in `covers/`, a name, a description and the controls above.
4. CrazyGames also asks for short preview videos (landscape and portrait). Record a few seconds of gameplay for those.

The game already loads the CrazyGames HTML5 SDK and reports when gameplay starts and stops, and calls `happytime` when a boss falls. The SDK is optional for Basic Launch, and the game works the same if it doesn't load. Ads only switch on after a Full Launch. See the [requirements](https://docs.crazygames.com/requirements/intro/).
