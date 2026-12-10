// Renders the three CrazyGames cover images into covers/.
// Usage: node tools/make-covers.js   (needs Playwright with Chromium)
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const outDir = path.join(root, 'covers');

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await browser_launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto('file://' + path.join(root, 'index.html'));
  await page.waitForTimeout(300);

  // Set up a busy mid-game scene, then freeze it.
  await page.evaluate(() => {
    Math.random = (() => { let s = 42; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    const k = window.__lanternKeep;
    k.startGame();
    const g = k.game;
    g.gold = 99999;
    const plan = [[5, 'spark'], [6, 'mortar'], [1, 'frost'], [3, 'spark'], [9, 'spark'], [10, 'mortar'], [12, 'frost'], [2, 'spark']];
    plan.forEach(([i, t]) => k.build(i, t));
    g.pads.forEach((p, i) => { if (p.tower) p.tower.level = i % 2; });
    g.wave = 8;
    k.callWave();
    for (let i = 0; i < 60 * 21.5; i++) k.update(1 / 60);
    g.banner = null;
    g.floaters = [];
    g.selected = null;
    g.paused = true; // freeze the simulation but keep drawing
    k.hideHud = true;
  });
  await page.waitForTimeout(300);
  const canvas = await page.$('#game');
  const scenePath = path.join(outDir, '_scene.png');
  await canvas.screenshot({ path: scenePath });

  const sizes = [
    { name: 'cover-landscape-1920x1080.png', w: 1920, h: 1080, pos: '50% 50%', title: 150 },
    { name: 'cover-portrait-800x1200.png', w: 800, h: 1200, pos: '28% 50%', title: 104 },
    { name: 'cover-square-800x800.png', w: 800, h: 800, pos: '30% 50%', title: 104 },
  ];
  const img = 'data:image/png;base64,' + fs.readFileSync(scenePath).toString('base64');
  for (const s of sizes) {
    const p = await browser.newPage({ viewport: { width: s.w, height: s.h } });
    await p.setContent(`<!DOCTYPE html><html><body style="margin:0">
      <div style="position:relative;width:${s.w}px;height:${s.h}px;overflow:hidden;background:#070b14">
        <img src="${img}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:${s.pos}">
        <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(5,8,16,0.75) 0%,rgba(5,8,16,0) 45%)"></div>
        <div style="position:absolute;left:0;right:0;top:${Math.round(s.h * 0.06)}px;text-align:center;
          font:900 ${s.title}px/1 'Trebuchet MS','Segoe UI',Arial,sans-serif;color:#ffd77a;
          text-shadow:0 6px 0 rgba(0,0,0,0.55),0 0 40px rgba(255,190,80,0.6);letter-spacing:2px">
          ${s.w < s.h ? 'LANTERN<br>KEEP' : 'LANTERN KEEP'}
        </div>
      </div></body></html>`);
    await p.screenshot({ path: path.join(outDir, s.name) });
    await p.close();
  }
  fs.unlinkSync(scenePath);
  await browser.close();
  console.log('Covers written to', outDir);
})();

function browser_launch() {
  return chromium.launch();
}
