// Lantern Keep: an original tower defense game.
// Shadow creatures march through a night forest toward the last lantern.
// Build towers on the glowing stones to keep the light alive.
'use strict';

(() => {
  // ---------------------------------------------------------------------------
  // Setup and scaling
  // ---------------------------------------------------------------------------
  const W = 960;
  const H = 540;
  const HUD_H = 44;
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  let scale = 1;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const fit = Math.min(window.innerWidth / W, window.innerHeight / H);
    const cssW = Math.floor(W * fit);
    const cssH = Math.floor(H * fit);
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
    scale = (cssW * dpr) / W;
  }
  window.addEventListener('resize', resize);
  resize();

  // ---------------------------------------------------------------------------
  // CrazyGames SDK wrapper (every call is safe when the SDK is missing)
  // ---------------------------------------------------------------------------
  const Platform = {
    sdk: null,
    async init() {
      try {
        if (window.CrazyGames && window.CrazyGames.SDK) {
          await window.CrazyGames.SDK.init();
          this.sdk = window.CrazyGames.SDK;
        }
      } catch (e) {
        this.sdk = null;
      }
    },
    call(fn) {
      try {
        if (this.sdk && this.sdk.game && typeof this.sdk.game[fn] === 'function') this.sdk.game[fn]();
      } catch (e) { /* ignore */ }
    },
    gameplayStart() { this.call('gameplayStart'); },
    gameplayStop() { this.call('gameplayStop'); },
    happytime() { this.call('happytime'); },
    loadingStart() { this.call('loadingStart'); },
    loadingStop() { this.call('loadingStop'); },
  };

  // ---------------------------------------------------------------------------
  // Storage
  // ---------------------------------------------------------------------------
  const Store = {
    get(key, fallback) {
      try {
        const v = localStorage.getItem('lanternkeep.' + key);
        return v === null ? fallback : JSON.parse(v);
      } catch (e) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem('lanternkeep.' + key, JSON.stringify(value)); } catch (e) { /* ignore */ }
    },
  };

  // ---------------------------------------------------------------------------
  // Sound (tiny synth, no audio files)
  // ---------------------------------------------------------------------------
  const Sound = {
    ctx: null,
    muted: Store.get('muted', false),
    ensure() {
      if (this.ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    },
    play(type) {
      if (this.muted) return;
      this.ensure();
      const a = this.ctx;
      if (!a) return;
      if (a.state === 'suspended') a.resume();
      const presets = {
        spark: { f: 880, f2: 1320, d: 0.06, wave: 'square', v: 0.03 },
        frost: { f: 520, f2: 260, d: 0.25, wave: 'sine', v: 0.06 },
        mortar: { f: 140, f2: 60, d: 0.3, wave: 'triangle', v: 0.12 },
        boom: { f: 90, f2: 40, d: 0.25, wave: 'sawtooth', v: 0.05 },
        build: { f: 440, f2: 660, d: 0.12, wave: 'triangle', v: 0.08 },
        coin: { f: 990, f2: 1480, d: 0.08, wave: 'sine', v: 0.04 },
        leak: { f: 220, f2: 110, d: 0.35, wave: 'square', v: 0.06 },
        wave: { f: 330, f2: 495, d: 0.4, wave: 'triangle', v: 0.08 },
        lose: { f: 300, f2: 80, d: 1.0, wave: 'sawtooth', v: 0.08 },
        click: { f: 600, f2: 600, d: 0.04, wave: 'sine', v: 0.05 },
      };
      const p = presets[type];
      if (!p) return;
      const t = a.currentTime;
      const o = a.createOscillator();
      const g = a.createGain();
      o.type = p.wave;
      o.frequency.setValueAtTime(p.f, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, p.f2), t + p.d);
      g.gain.setValueAtTime(p.v, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + p.d);
      o.connect(g).connect(a.destination);
      o.start(t);
      o.stop(t + p.d + 0.02);
    },
    toggle() {
      this.muted = !this.muted;
      Store.set('muted', this.muted);
    },
  };

  // ---------------------------------------------------------------------------
  // Map: the path and the build stones
  // ---------------------------------------------------------------------------
  const PATH = [
    { x: -30, y: 120 },
    { x: 220, y: 120 },
    { x: 220, y: 400 },
    { x: 480, y: 400 },
    { x: 480, y: 180 },
    { x: 740, y: 180 },
    { x: 740, y: 430 },
    { x: 890, y: 430 },
  ];
  const LANTERN = { x: 900, y: 430 };

  const segs = [];
  let PATH_LEN = 0;
  for (let i = 0; i < PATH.length - 1; i++) {
    const a = PATH[i];
    const b = PATH[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    segs.push({ a, b, len, start: PATH_LEN });
    PATH_LEN += len;
  }

  function pointAt(d) {
    if (d <= 0) return { x: PATH[0].x, y: PATH[0].y };
    for (const s of segs) {
      if (d <= s.start + s.len) {
        const t = (d - s.start) / s.len;
        return { x: s.a.x + (s.b.x - s.a.x) * t, y: s.a.y + (s.b.y - s.a.y) * t };
      }
    }
    const last = PATH[PATH.length - 1];
    return { x: last.x, y: last.y };
  }

  function distToPath(x, y) {
    let best = Infinity;
    for (const s of segs) {
      const dx = s.b.x - s.a.x;
      const dy = s.b.y - s.a.y;
      const t = Math.max(0, Math.min(1, ((x - s.a.x) * dx + (y - s.a.y) * dy) / (s.len * s.len)));
      const px = s.a.x + dx * t;
      const py = s.a.y + dy * t;
      best = Math.min(best, Math.hypot(x - px, y - py));
    }
    return best;
  }

  const PAD_SPOTS = [
    [130, 195], [300, 200], [140, 330], [300, 330],
    [350, 478], [400, 290], [560, 290], [400, 100],
    [600, 100], [650, 260], [820, 260], [650, 480],
    [820, 350], [560, 478],
  ];
  const PAD_R = 22;

  // Background scenery, generated once from a fixed seed so it never changes.
  let seed = 7;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  }
  const TREES = [];
  for (let i = 0; i < 90 && TREES.length < 46; i++) {
    const x = rand() * W;
    const y = HUD_H + 10 + rand() * (H - HUD_H - 10);
    const r = 14 + rand() * 18;
    if (distToPath(x, y) < 40 + r) continue;
    if (PAD_SPOTS.some(([px, py]) => Math.hypot(px - x, py - y) < PAD_R + r + 6)) continue;
    if (Math.hypot(LANTERN.x - x, LANTERN.y - y) < 70) continue;
    TREES.push({ x, y, r, shade: rand() });
  }
  TREES.sort((a, b) => a.y - b.y);
  const GRASS = [];
  for (let i = 0; i < 160; i++) GRASS.push({ x: rand() * W, y: HUD_H + rand() * (H - HUD_H), s: rand() });

  // ---------------------------------------------------------------------------
  // Definitions
  // ---------------------------------------------------------------------------
  const TOWERS = {
    spark: {
      name: 'Spark Spire',
      color: '#ffd45c',
      desc: 'Fast bolts, one target',
      cost: 50,
      levels: [
        { dmg: 9, rate: 0.5, range: 120 },
        { dmg: 15, rate: 0.42, range: 135, cost: 60 },
        { dmg: 24, rate: 0.34, range: 150, cost: 110 },
      ],
    },
    frost: {
      name: 'Frost Bell',
      color: '#7fe3ff',
      desc: 'Slows everything nearby',
      cost: 70,
      levels: [
        { dmg: 4, rate: 1.2, range: 95, slow: 0.45, slowTime: 1.6 },
        { dmg: 7, rate: 1.0, range: 105, slow: 0.55, slowTime: 1.8 },
        { dmg: 11, rate: 0.85, range: 118, slow: 0.62, slowTime: 2.0 },
      ],
      upgradeCosts: [80, 130],
    },
    mortar: {
      name: 'Ember Mortar',
      color: '#ff7a45',
      desc: 'Slow, splash damage',
      cost: 100,
      levels: [
        { dmg: 34, rate: 2.2, range: 170, splash: 55 },
        { dmg: 55, rate: 2.0, range: 185, splash: 62, cost: 120 },
        { dmg: 85, rate: 1.8, range: 200, splash: 70, cost: 180 },
      ],
    },
  };
  // Normalise upgrade costs onto the level entries.
  TOWERS.frost.levels[1].cost = TOWERS.frost.upgradeCosts[0];
  TOWERS.frost.levels[2].cost = TOWERS.frost.upgradeCosts[1];
  const TOWER_KEYS = ['spark', 'frost', 'mortar'];

  const ENEMIES = {
    shade: { hp: 30, speed: 55, armor: 0, bounty: 6, dmg: 1, r: 11, color: '#7b4fd6' },
    wisp: { hp: 18, speed: 95, armor: 0, bounty: 5, dmg: 1, r: 8, color: '#5ad1ff' },
    golem: { hp: 120, speed: 34, armor: 3, bounty: 14, dmg: 2, r: 15, color: '#8b8fa3' },
    titan: { hp: 900, speed: 27, armor: 4, bounty: 80, dmg: 5, r: 24, color: '#3a1e5c' },
  };

  function buildWave(n) {
    const list = [];
    const count = 6 + n * 2;
    for (let i = 0; i < count; i++) {
      let type = 'shade';
      if (n >= 2 && i % 4 === 1) type = 'wisp';
      if (n >= 3 && i % 3 === 2) type = 'wisp';
      if (n >= 4 && i % 5 === 4) type = 'golem';
      if (n >= 8 && i % 3 === 0) type = 'golem';
      list.push({ type, gap: type === 'wisp' ? 0.45 : 0.8 });
    }
    if (n % 5 === 0) list.push({ type: 'titan', gap: 1.5 });
    return list;
  }

  function hpScale(n) {
    return 1 + (n - 1) * 0.2 + Math.pow(Math.max(0, n - 6), 2) * 0.03;
  }

  // ---------------------------------------------------------------------------
  // Game state
  // ---------------------------------------------------------------------------
  const START_GOLD = 120;
  const START_LIVES = 20;
  let state = 'menu'; // menu | play | over
  let game = null;
  let best = Store.get('bestWave', 0);
  let menuTime = 0;
  let hideHud = false; // used only when rendering store covers

  function newGame() {
    game = {
      gold: START_GOLD,
      lives: START_LIVES,
      wave: 0,
      kills: 0,
      enemies: [],
      bolts: [],
      shells: [],
      particles: [],
      floaters: [],
      rings: [],
      pads: PAD_SPOTS.map(([x, y]) => ({ x, y, tower: null })),
      spawnQueue: [],
      spawnTimer: 0,
      selected: null, // pad index with an open menu
      speed: 1,
      paused: false,
      time: 0,
      shake: 0,
      banner: { text: 'Build towers, then call the first wave', t: 4 },
    };
  }

  function waveActive() {
    return game.spawnQueue.length > 0 || game.enemies.length > 0;
  }

  function callWave() {
    if (game.spawnQueue.length > 0) return; // still spawning the current wave
    let bonus = 0;
    if (game.enemies.length > 0) {
      bonus = 10 + game.wave * 2;
      game.gold += bonus;
      floater(LANTERN.x - 60, HUD_H + 30, '+' + bonus + ' early bonus', '#ffd45c');
    }
    game.wave++;
    game.spawnQueue = buildWave(game.wave);
    game.spawnTimer = 0;
    const boss = game.wave % 5 === 0;
    game.banner = { text: boss ? 'Wave ' + game.wave + ': a Gloom Titan approaches!' : 'Wave ' + game.wave, t: 2.2 };
    Sound.play('wave');
  }

  function spawn(type) {
    const def = ENEMIES[type];
    const hp = Math.round(def.hp * hpScale(game.wave));
    game.enemies.push({
      type,
      def,
      hp,
      maxHp: hp,
      d: 0,
      x: PATH[0].x,
      y: PATH[0].y,
      slowT: 0,
      slow: 0,
      hitT: 0,
      wob: Math.random() * 6.28,
    });
  }

  function towerStats(t) {
    return TOWERS[t.type].levels[t.level];
  }

  function towerValue(t) {
    const def = TOWERS[t.type];
    let v = def.cost;
    for (let i = 1; i <= t.level; i++) v += def.levels[i].cost;
    return v;
  }

  function damage(e, amount) {
    const real = Math.max(1, amount - e.def.armor);
    e.hp -= real;
    e.hitT = 0.08;
    if (e.hp <= 0 && !e.dead) {
      e.dead = true;
      game.kills++;
      game.gold += e.def.bounty;
      floater(e.x, e.y - 14, '+' + e.def.bounty, '#ffd45c');
      burst(e.x, e.y, e.def.color, e.type === 'titan' ? 40 : 14, e.type === 'titan' ? 160 : 90);
      if (e.type === 'titan') {
        game.shake = 0.4;
        Platform.happytime();
      }
      Sound.play('coin');
    }
  }

  // ---------------------------------------------------------------------------
  // Effects
  // ---------------------------------------------------------------------------
  function burst(x, y, color, n, power) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = power * (0.3 + Math.random() * 0.7);
      game.particles.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0.4 + Math.random() * 0.5,
        max: 0.9,
        color,
        size: 1.5 + Math.random() * 2.5,
      });
    }
  }

  function floater(x, y, text, color) {
    game.floaters.push({ x, y, text, color, life: 1 });
  }

  // Fireflies for the menu and the map
  const FIREFLIES = [];
  for (let i = 0; i < 26; i++) {
    FIREFLIES.push({ x: Math.random() * W, y: HUD_H + Math.random() * (H - HUD_H), p: Math.random() * 6.28, s: 0.5 + Math.random() });
  }

  // ---------------------------------------------------------------------------
  // Update
  // ---------------------------------------------------------------------------
  function update(dt) {
    game.time += dt;
    if (game.banner) {
      game.banner.t -= dt;
      if (game.banner.t <= 0) game.banner = null;
    }
    game.shake = Math.max(0, game.shake - dt);

    // Spawning
    if (game.spawnQueue.length > 0) {
      game.spawnTimer -= dt;
      if (game.spawnTimer <= 0) {
        const next = game.spawnQueue.shift();
        spawn(next.type);
        game.spawnTimer = next.gap;
      }
    }

    // Enemies
    for (const e of game.enemies) {
      if (e.slowT > 0) e.slowT -= dt; else e.slow = 0;
      e.hitT = Math.max(0, e.hitT - dt);
      e.wob += dt * 6;
      e.d += e.def.speed * (1 - e.slow) * dt;
      const p = pointAt(e.d);
      e.x = p.x;
      e.y = p.y;
      if (e.d >= PATH_LEN && !e.dead) {
        e.dead = true;
        e.leaked = true;
        game.lives -= e.def.dmg;
        game.shake = 0.25;
        burst(LANTERN.x, LANTERN.y, '#2a1645', 18, 120);
        Sound.play('leak');
      }
    }
    game.enemies = game.enemies.filter((e) => !e.dead);

    // Towers
    for (const pad of game.pads) {
      const t = pad.tower;
      if (!t) continue;
      const s = towerStats(t);
      t.cool -= dt;
      t.flash = Math.max(0, t.flash - dt);
      if (t.cool > 0) continue;

      if (t.type === 'frost') {
        const hit = game.enemies.filter((e) => Math.hypot(e.x - pad.x, e.y - pad.y) <= s.range);
        if (hit.length) {
          for (const e of hit) {
            damage(e, s.dmg);
            if (s.slow >= e.slow) { e.slow = s.slow; e.slowT = s.slowTime; }
          }
          game.rings.push({ x: pad.x, y: pad.y, r: 10, max: s.range, life: 0.45, color: '#7fe3ff' });
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            game.particles.push({ x: pad.x, y: pad.y, vx: Math.cos(a) * s.range * 1.6, vy: Math.sin(a) * s.range * 1.6, life: 0.35, max: 0.35, color: '#d8f7ff', size: 2 });
          }
          t.cool = s.rate;
          t.flash = 0.15;
          Sound.play('frost');
        }
        continue;
      }

      // Target the enemy furthest along the path within range.
      let target = null;
      for (const e of game.enemies) {
        if (Math.hypot(e.x - pad.x, e.y - pad.y) <= s.range && (!target || e.d > target.d)) target = e;
      }
      if (!target) continue;
      t.angle = Math.atan2(target.y - pad.y, target.x - pad.x);
      t.cool = s.rate;
      t.flash = 0.1;
      if (t.type === 'spark') {
        game.bolts.push({ x: pad.x, y: pad.y - 14, target, dmg: s.dmg, speed: 520, trail: [] });
        Sound.play('spark');
      } else {
        // Mortar: lob at where the target will be in a moment.
        const flight = 0.8;
        const lead = pointAt(target.d + target.def.speed * (1 - target.slow) * flight);
        game.shells.push({ sx: pad.x, sy: pad.y - 10, tx: lead.x, ty: lead.y, t: 0, flight, dmg: s.dmg, splash: s.splash });
        Sound.play('mortar');
      }
    }

    // Spark bolts (homing)
    for (const b of game.bolts) {
      if (b.target.dead) {
        b.done = true;
        continue;
      }
      const dx = b.target.x - b.x;
      const dy = b.target.y - b.y;
      const dist = Math.hypot(dx, dy);
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 6) b.trail.shift();
      const step = b.speed * dt;
      if (dist <= step + b.target.def.r * 0.5) {
        damage(b.target, b.dmg);
        burst(b.target.x, b.target.y, '#ffe9a0', 4, 60);
        b.done = true;
      } else {
        b.x += (dx / dist) * step;
        b.y += (dy / dist) * step;
      }
    }
    game.bolts = game.bolts.filter((b) => !b.done);

    // Mortar shells
    for (const s of game.shells) {
      s.t += dt;
      if (s.t >= s.flight) {
        s.done = true;
        for (const e of game.enemies) {
          const d = Math.hypot(e.x - s.tx, e.y - s.ty);
          if (d <= s.splash) damage(e, d < s.splash * 0.4 ? s.dmg : s.dmg * 0.6);
        }
        burst(s.tx, s.ty, '#ff8a3c', 22, 140);
        burst(s.tx, s.ty, '#ffd45c', 10, 80);
        game.rings.push({ x: s.tx, y: s.ty, r: 6, max: s.splash, life: 0.3, color: '#ff8a3c' });
        game.shake = Math.max(game.shake, 0.12);
        Sound.play('boom');
      }
    }
    game.shells = game.shells.filter((s) => !s.done);

    // Particles, rings, floaters
    for (const p of game.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92;
      p.vy *= 0.92;
      p.life -= dt;
    }
    game.particles = game.particles.filter((p) => p.life > 0);
    if (game.particles.length > 600) game.particles.splice(0, game.particles.length - 600);
    for (const r of game.rings) {
      r.life -= dt;
      r.r += (r.max - r.r) * Math.min(1, dt * 12);
    }
    game.rings = game.rings.filter((r) => r.life > 0);
    for (const f of game.floaters) {
      f.y -= 28 * dt;
      f.life -= dt;
    }
    game.floaters = game.floaters.filter((f) => f.life > 0);

    // Wave cleared reward
    if (game.wave > 0 && !waveActive() && !game.cleared) {
      game.cleared = true;
      const reward = 20 + game.wave * 3;
      game.gold += reward;
      game.banner = { text: 'Wave ' + game.wave + ' cleared!  +' + reward + ' gold', t: 2.2 };
      if (game.wave > best) {
        best = game.wave;
        Store.set('bestWave', best);
      }
    }
    if (waveActive()) game.cleared = false;

    if (game.lives <= 0) {
      game.lives = 0;
      endGame();
    }
  }

  function endGame() {
    state = 'over';
    const survived = Math.max(0, game.wave - 1);
    if (survived > best) {
      best = survived;
      Store.set('bestWave', best);
    }
    game.selected = null;
    Sound.play('lose');
    Platform.gameplayStop();
  }

  // ---------------------------------------------------------------------------
  // Drawing helpers
  // ---------------------------------------------------------------------------
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function text(str, x, y, size, color, align, weight) {
    ctx.font = (weight || '700') + ' ' + size + 'px "Trebuchet MS", "Segoe UI", Arial, sans-serif';
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function glow(x, y, r, color, alpha) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Buttons are rebuilt every frame; clicks are tested against this list.
  let buttons = [];
  let hover = { x: -1, y: -1 };

  function button(id, x, y, w, h, label, opts) {
    opts = opts || {};
    const over = hover.x >= x && hover.x <= x + w && hover.y >= y && hover.y <= y + h;
    const disabled = !!opts.disabled;
    roundRect(x, y, w, h, opts.radius || 8);
    ctx.fillStyle = disabled ? 'rgba(60,60,80,0.7)' : over ? (opts.hoverFill || '#3d4c7a') : (opts.fill || '#283456');
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = disabled ? 'rgba(120,120,140,0.5)' : (opts.stroke || '#6f86c9');
    ctx.stroke();
    text(label, x + w / 2, y + h / 2 + 1, opts.size || 15, disabled ? '#8a8aa0' : (opts.color || '#fff'), 'center');
    if (!disabled) buttons.push({ id, x, y, w, h, data: opts.data });
  }

  // ---------------------------------------------------------------------------
  // World drawing
  // ---------------------------------------------------------------------------
  function drawWorld(t) {
    // Ground
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0f1d2b');
    bg.addColorStop(1, '#122a22');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    for (const g of GRASS) {
      ctx.fillStyle = g.s > 0.5 ? 'rgba(80,140,100,0.18)' : 'rgba(40,90,70,0.25)';
      ctx.fillRect(g.x, g.y, 2, 5 + g.s * 4);
    }

    // Lantern light on the ground
    glow(LANTERN.x, LANTERN.y, 230, 'rgba(255,200,90,0.35)', 1);

    // Path
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(PATH[0].x, PATH[0].y);
    for (const p of PATH) ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = '#2b2218';
    ctx.lineWidth = 50;
    ctx.stroke();
    ctx.strokeStyle = '#4a3a28';
    ctx.lineWidth = 40;
    ctx.stroke();
    ctx.setLineDash([4, 14]);
    ctx.strokeStyle = 'rgba(255,230,180,0.12)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);

    // Build stones
    if (game) {
      game.pads.forEach((pad, i) => {
        if (pad.tower) return;
        const sel = game.selected === i;
        const pulse = 0.5 + 0.5 * Math.sin(t * 2 + i);
        glow(pad.x, pad.y, PAD_R + 10, 'rgba(140,200,255,0.5)', sel ? 0.8 : 0.2 + pulse * 0.15);
        ctx.beginPath();
        ctx.ellipse(pad.x, pad.y + 4, PAD_R, PAD_R * 0.7, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#3a4352';
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(pad.x, pad.y, PAD_R, PAD_R * 0.7, 0, 0, Math.PI * 2);
        ctx.fillStyle = sel ? '#6d7f9e' : '#566275';
        ctx.fill();
        ctx.strokeStyle = 'rgba(160,210,255,' + (0.3 + pulse * 0.3) + ')';
        ctx.lineWidth = 2;
        ctx.stroke();
        text('+', pad.x, pad.y, 18, 'rgba(220,235,255,0.7)', 'center');
      });
    }

    // Trees
    for (const tr of TREES) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(tr.x + 4, tr.y + tr.r * 0.8, tr.r * 0.9, tr.r * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3b2a1c';
      ctx.fillRect(tr.x - 3, tr.y, 6, tr.r * 0.7);
      ctx.fillStyle = tr.shade > 0.5 ? '#1d3b2e' : '#183326';
      ctx.beginPath();
      ctx.moveTo(tr.x, tr.y - tr.r * 1.5);
      ctx.lineTo(tr.x + tr.r, tr.y + tr.r * 0.2);
      ctx.lineTo(tr.x - tr.r, tr.y + tr.r * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = tr.shade > 0.5 ? '#25493a' : '#1f4031';
      ctx.beginPath();
      ctx.moveTo(tr.x, tr.y - tr.r * 1.9);
      ctx.lineTo(tr.x + tr.r * 0.75, tr.y - tr.r * 0.5);
      ctx.lineTo(tr.x - tr.r * 0.75, tr.y - tr.r * 0.5);
      ctx.closePath();
      ctx.fill();
    }

    // Fireflies
    for (const f of FIREFLIES) {
      const fx = f.x + Math.sin(t * f.s + f.p) * 18;
      const fy = f.y + Math.cos(t * f.s * 0.8 + f.p) * 12;
      const a = 0.35 + 0.35 * Math.sin(t * 3 + f.p);
      glow(fx, fy, 7, 'rgba(220,255,140,1)', a * 0.6);
      ctx.fillStyle = 'rgba(240,255,180,' + a + ')';
      ctx.fillRect(fx - 1, fy - 1, 2, 2);
    }

    drawLantern(t);
  }

  function drawLantern(t) {
    const lives = game ? game.lives / START_LIVES : 1;
    const flick = 0.9 + 0.1 * Math.sin(t * 13) * Math.sin(t * 7);
    glow(LANTERN.x, LANTERN.y - 20, 80 * (0.4 + lives * 0.6) * flick, 'rgba(255,210,110,0.9)', 0.7);
    // Post
    ctx.fillStyle = '#2a2a33';
    ctx.fillRect(LANTERN.x - 4, LANTERN.y - 10, 8, 40);
    ctx.fillRect(LANTERN.x - 14, LANTERN.y + 26, 28, 6);
    // Lamp
    roundRect(LANTERN.x - 13, LANTERN.y - 44, 26, 34, 5);
    ctx.fillStyle = 'rgba(255,' + Math.floor(160 + 70 * lives) + ',90,' + (0.5 + 0.5 * lives) + ')';
    ctx.fill();
    ctx.strokeStyle = '#1b1b22';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#1b1b22';
    ctx.beginPath();
    ctx.moveTo(LANTERN.x - 17, LANTERN.y - 44);
    ctx.lineTo(LANTERN.x + 17, LANTERN.y - 44);
    ctx.lineTo(LANTERN.x, LANTERN.y - 56);
    ctx.closePath();
    ctx.fill();
  }

  function drawTower(pad, t, now) {
    const s = towerStats(t);
    const def = TOWERS[t.type];
    const x = pad.x;
    const y = pad.y;
    // Base
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(x, y + 8, 22, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4b5263';
    ctx.beginPath();
    ctx.ellipse(x, y + 4, 20, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    if (t.type === 'spark') {
      ctx.fillStyle = '#6a5a8a';
      ctx.beginPath();
      ctx.moveTo(x - 12, y + 4);
      ctx.lineTo(x + 12, y + 4);
      ctx.lineTo(x + 6, y - 22);
      ctx.lineTo(x - 6, y - 22);
      ctx.closePath();
      ctx.fill();
      const pulse = 0.6 + 0.4 * Math.sin(now * 5);
      glow(x, y - 26, 16 + t.flash * 60, 'rgba(255,220,100,1)', 0.5 + t.flash * 3);
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.moveTo(x, y - 36);
      ctx.lineTo(x + 6, y - 26);
      ctx.lineTo(x, y - 16);
      ctx.lineTo(x - 6, y - 26);
      ctx.closePath();
      ctx.globalAlpha = pulse;
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (t.type === 'frost') {
      ctx.fillStyle = '#3e6c86';
      ctx.fillRect(x - 3, y - 26, 6, 28);
      ctx.fillRect(x - 14, y - 28, 28, 5);
      glow(x, y - 10, 18 + t.flash * 80, 'rgba(140,230,255,1)', 0.35 + t.flash * 3);
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.moveTo(x - 11, y - 2);
      ctx.quadraticCurveTo(x - 11, y - 22, x, y - 22);
      ctx.quadraticCurveTo(x + 11, y - 22, x + 11, y - 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#dff8ff';
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#5a4038';
      ctx.beginPath();
      ctx.arc(x, y - 4, 14, 0, Math.PI * 2);
      ctx.fill();
      const a = t.angle || -Math.PI / 2;
      ctx.save();
      ctx.translate(x, y - 6);
      ctx.rotate(a);
      ctx.fillStyle = '#2d2a30';
      ctx.fillRect(0, -6, 20, 12);
      ctx.restore();
      glow(x, y - 4, 10 + t.flash * 50, 'rgba(255,120,60,1)', 0.5 + t.flash * 3);
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(x, y - 4, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Level pips
    for (let i = 0; i <= t.level; i++) {
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(x - (t.level * 6) / 2 + i * 6, y + 16, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    void s;
  }

  function drawEnemy(e) {
    const { x, y } = e;
    const r = e.def.r;
    const bob = Math.sin(e.wob) * 2;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.9, r * 0.9, r * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();

    const flash = e.hitT > 0;
    const body = flash ? '#ffffff' : e.def.color;

    if (e.type === 'wisp') {
      glow(x, y + bob, r * 3, 'rgba(90,210,255,1)', 0.45);
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(x, y + bob, r, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === 'golem') {
      roundRect(x - r, y - r + bob * 0.3, r * 2, r * 2, 5);
      ctx.fillStyle = body;
      ctx.fill();
      ctx.strokeStyle = '#4a4d5c';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#6d7084';
      ctx.fillRect(x - r + 3, y - 2, r * 2 - 6, 3);
    } else {
      // shade and titan: wavy shadow blob
      if (e.type === 'titan') glow(x, y, r * 2.4, 'rgba(120,60,200,1)', 0.45);
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(x - r, y + r * 0.6);
      ctx.quadraticCurveTo(x - r * 1.05, y - r * 1.2 + bob, x, y - r * 1.2 + bob);
      ctx.quadraticCurveTo(x + r * 1.05, y - r * 1.2 + bob, x + r, y + r * 0.6);
      const waves = 4;
      for (let i = waves; i >= 0; i--) {
        const wx = x - r + (2 * r * i) / waves;
        const wy = y + r * 0.6 + (i % 2 === 0 ? 0 : r * 0.35) + Math.sin(e.wob + i) * 1.5;
        ctx.lineTo(wx, wy);
      }
      ctx.closePath();
      ctx.fill();
    }

    // Eyes
    const eyeY = y - r * 0.2 + (e.type === 'golem' ? -3 : bob);
    const eyeColor = e.type === 'wisp' ? '#ffffff' : '#ffe066';
    ctx.fillStyle = eyeColor;
    ctx.beginPath();
    ctx.arc(x - r * 0.35, eyeY, Math.max(1.6, r * 0.16), 0, Math.PI * 2);
    ctx.arc(x + r * 0.35, eyeY, Math.max(1.6, r * 0.16), 0, Math.PI * 2);
    ctx.fill();

    if (e.slow > 0) {
      ctx.strokeStyle = 'rgba(160,235,255,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r + 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Health bar
    if (e.hp < e.maxHp) {
      const bw = Math.max(22, r * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(x - bw / 2, y - r - 12, bw, 4);
      ctx.fillStyle = e.hp / e.maxHp > 0.4 ? '#6ee07a' : '#ff6b5a';
      ctx.fillRect(x - bw / 2, y - r - 12, bw * Math.max(0, e.hp / e.maxHp), 4);
    }
  }

  function drawEffects() {
    for (const r of game.rings) {
      ctx.globalAlpha = Math.max(0, r.life * 2);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (const b of game.bolts) {
      ctx.strokeStyle = 'rgba(255,220,120,0.6)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      b.trail.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      glow(b.x, b.y, 10, 'rgba(255,230,140,1)', 0.8);
      ctx.fillStyle = '#fff6c8';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const s of game.shells) {
      const k = s.t / s.flight;
      const x = s.sx + (s.tx - s.sx) * k;
      const y = s.sy + (s.ty - s.sy) * k - Math.sin(k * Math.PI) * 90;
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(s.sx + (s.tx - s.sx) * k, s.sy + (s.ty - s.sy) * k, 5, 2, 0, 0, Math.PI * 2);
      ctx.fill();
      glow(x, y, 14, 'rgba(255,140,60,1)', 0.7);
      ctx.fillStyle = '#ffb070';
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
      if (Math.random() < 0.6) {
        game.particles.push({ x, y, vx: (Math.random() - 0.5) * 20, vy: (Math.random() - 0.5) * 20, life: 0.3, max: 0.3, color: '#ff9a50', size: 2 });
      }
    }

    for (const p of game.particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.max));
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    for (const f of game.floaters) {
      ctx.globalAlpha = Math.max(0, f.life);
      text(f.text, f.x, f.y, 13, f.color, 'center');
    }
    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // HUD and menus
  // ---------------------------------------------------------------------------
  function drawHud() {
    ctx.fillStyle = 'rgba(8,12,24,0.85)';
    ctx.fillRect(0, 0, W, HUD_H);
    ctx.fillStyle = 'rgba(255,210,110,0.25)';
    ctx.fillRect(0, HUD_H - 1, W, 1);

    // Lives
    glow(24, 22, 14, 'rgba(255,200,90,1)', 0.6);
    ctx.fillStyle = '#ffd36b';
    ctx.beginPath();
    ctx.arc(24, 22, 6, 0, Math.PI * 2);
    ctx.fill();
    text(String(game.lives), 40, 23, 18, '#ffe7b0');

    // Gold
    ctx.fillStyle = '#ffcf3f';
    ctx.beginPath();
    ctx.arc(108, 22, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(String(game.gold), 124, 23, 18, '#ffe7b0');

    text('Wave ' + Math.max(1, game.wave), 220, 23, 18, '#cfe0ff');
    text('Best ' + best, 330, 23, 14, '#8ea3c9', 'left', '400');

    // Buttons on the right
    const busy = game.spawnQueue.length > 0;
    const label = game.wave === 0 ? 'Start wave' : busy ? 'Incoming...' : game.enemies.length ? 'Next wave +' + (10 + game.wave * 2) : 'Next wave';
    button('wave', 560, 7, 150, 30, label, { disabled: busy, fill: '#3a5a2e', hoverFill: '#4f7a3e', stroke: '#8fd36b', size: 14 });
    button('speed', 718, 7, 56, 30, game.speed + 'x', { size: 14 });
    button('pause', 782, 7, 74, 30, game.paused ? 'Resume' : 'Pause', { size: 14 });
    button('mute', 864, 7, 88, 30, Sound.muted ? 'Sound off' : 'Sound on', { size: 13 });
  }

  function drawPadMenu() {
    if (game.selected === null) return;
    const pad = game.pads[game.selected];
    const t = pad.tower;

    if (t) {
      const s = towerStats(t);
      // Range preview
      ctx.fillStyle = 'rgba(160,210,255,0.08)';
      ctx.strokeStyle = 'rgba(160,210,255,0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(pad.x, pad.y, s.range, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    const w = 210;
    const h = t ? 112 : 150;
    let x = pad.x + 34;
    let y = pad.y - h / 2;
    if (x + w > W - 6) x = pad.x - 34 - w;
    y = Math.max(HUD_H + 6, Math.min(H - h - 6, y));

    roundRect(x, y, w, h, 10);
    ctx.fillStyle = 'rgba(12,18,36,0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,190,255,0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (!t) {
      text('Build a tower', x + 12, y + 16, 14, '#cfe0ff');
      TOWER_KEYS.forEach((key, i) => {
        const def = TOWERS[key];
        const by = y + 32 + i * 38;
        const can = game.gold >= def.cost;
        button('build', x + 8, by, w - 16, 32, '', { disabled: !can, data: key, radius: 6 });
        ctx.fillStyle = def.color;
        ctx.beginPath();
        ctx.arc(x + 24, by + 16, 7, 0, Math.PI * 2);
        ctx.fill();
        text((i + 1) + '. ' + def.name, x + 38, by + 11, 13, can ? '#fff' : '#8a8aa0');
        text(def.desc, x + 38, by + 24, 10, can ? '#a9b8d8' : '#6f6f86', 'left', '400');
        text(String(def.cost), x + w - 18, by + 16, 13, can ? '#ffd45c' : '#8a7a50', 'right');
      });
    } else {
      const def = TOWERS[t.type];
      const s = towerStats(t);
      text(def.name + '  Lv ' + (t.level + 1), x + 12, y + 16, 14, def.color);
      let info = 'Dmg ' + s.dmg + '  Range ' + s.range;
      if (s.slow) info += '  Slow ' + Math.round(s.slow * 100) + '%';
      text(info, x + 12, y + 36, 11, '#a9b8d8', 'left', '400');
      const next = def.levels[t.level + 1];
      if (next) {
        button('upgrade', x + 8, y + 50, w - 16, 26, 'Upgrade  (' + next.cost + ')', { disabled: game.gold < next.cost, size: 13, fill: '#2e4a5a', stroke: '#7fc8e8' });
      } else {
        text('Max level', x + w / 2, y + 63, 13, '#8ea3c9', 'center');
      }
      const refund = Math.floor(towerValue(t) * 0.7);
      button('sell', x + 8, y + 80, w - 16, 26, 'Sell  (+' + refund + ')', { size: 13, fill: '#4a2a2a', stroke: '#d07a6a' });
    }
  }

  function drawBanner() {
    if (!game.banner) return;
    const a = Math.min(1, game.banner.t * 2);
    ctx.globalAlpha = a;
    ctx.font = '700 22px "Trebuchet MS", "Segoe UI", Arial, sans-serif';
    const w = ctx.measureText(game.banner.text).width + 40;
    roundRect(W / 2 - w / 2, HUD_H + 14, w, 40, 10);
    ctx.fillStyle = 'rgba(10,14,28,0.8)';
    ctx.fill();
    text(game.banner.text, W / 2, HUD_H + 35, 22, '#ffe7b0', 'center');
    ctx.globalAlpha = 1;
  }

  function drawPauseOverlay() {
    ctx.fillStyle = 'rgba(5,8,16,0.6)';
    ctx.fillRect(0, HUD_H, W, H - HUD_H);
    text('Paused', W / 2, H / 2 - 30, 40, '#ffe7b0', 'center');
    button('pause', W / 2 - 80, H / 2 + 6, 160, 42, 'Resume', { size: 18 });
    button('quit', W / 2 - 80, H / 2 + 58, 160, 36, 'Main menu', { size: 15, fill: '#3a2a3a', stroke: '#b07ab0' });
  }

  function drawTitle(t) {
    const y = 150;
    glow(W / 2, y, 260, 'rgba(255,200,90,0.5)', 0.5);
    text('LANTERN KEEP', W / 2 + 3, y + 3, 68, 'rgba(0,0,0,0.5)', 'center', '900');
    text('LANTERN KEEP', W / 2, y, 68, '#ffd77a', 'center', '900');
    text('Keep the last light burning through the night', W / 2, y + 52, 18, '#cfe0ff', 'center', '400');
    void t;
  }

  function drawMenu(t) {
    drawWorld(t);
    ctx.fillStyle = 'rgba(5,8,16,0.55)';
    ctx.fillRect(0, 0, W, H);
    drawTitle(t);
    button('play', W / 2 - 100, 260, 200, 54, 'Play', { size: 24, fill: '#3a5a2e', hoverFill: '#4f7a3e', stroke: '#8fd36b' });
    button('mute', W / 2 - 60, 326, 120, 32, Sound.muted ? 'Sound off' : 'Sound on', { size: 14 });
    if (best > 0) text('Best: wave ' + best, W / 2, 380, 16, '#8ea3c9', 'center', '400');
    const tips = [
      'Click a glowing stone to build. Click a tower to upgrade or sell it.',
      'Keys: 1 2 3 pick a tower, Space calls the next wave, P pauses, F changes speed.',
    ];
    tips.forEach((s, i) => text(s, W / 2, 440 + i * 24, 14, '#a9b8d8', 'center', '400'));
  }

  function drawGameOver(t) {
    drawPlay(t, true);
    ctx.fillStyle = 'rgba(5,8,16,0.7)';
    ctx.fillRect(0, 0, W, H);
    text('The lantern went dark', W / 2, 170, 40, '#ffb38a', 'center', '900');
    const survived = Math.max(0, game.wave - 1);
    text('You held out for ' + survived + (survived === 1 ? ' wave' : ' waves') + ' and banished ' + game.kills + ' shadows', W / 2, 220, 18, '#cfe0ff', 'center', '400');
    text('Best: wave ' + best, W / 2, 250, 16, '#8ea3c9', 'center', '400');
    button('play', W / 2 - 100, 290, 200, 50, 'Play again', { size: 22, fill: '#3a5a2e', hoverFill: '#4f7a3e', stroke: '#8fd36b' });
    button('quit', W / 2 - 80, 352, 160, 36, 'Main menu', { size: 15 });
  }

  function drawPlay(t, frozen) {
    ctx.save();
    if (game.shake > 0 && !frozen) {
      const k = game.shake * 10;
      ctx.translate((Math.random() - 0.5) * k, (Math.random() - 0.5) * k);
    }
    drawWorld(t);
    // Towers and enemies, sorted by y for overlap
    const drawables = [];
    game.pads.forEach((pad) => { if (pad.tower) drawables.push({ y: pad.y, f: () => drawTower(pad, pad.tower, t) }); });
    game.enemies.forEach((e) => drawables.push({ y: e.y, f: () => drawEnemy(e) }));
    drawables.sort((a, b) => a.y - b.y).forEach((d) => d.f());
    drawEffects();
    ctx.restore();
    if (!frozen && !hideHud) {
      drawPadMenu();
      drawBanner();
      drawHud();
      if (game.paused) drawPauseOverlay();
    }
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------
  function toLogical(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    return { x: ((clientX - r.left) / r.width) * W, y: ((clientY - r.top) / r.height) * H };
  }

  function startGame() {
    newGame();
    state = 'play';
    Platform.gameplayStart();
  }

  function setPaused(p) {
    if (!game || state !== 'play') return;
    game.paused = p;
    if (p) {
      game.selected = null;
      Platform.gameplayStop();
    } else {
      Platform.gameplayStart();
    }
  }

  function build(key) {
    const pad = game.pads[game.selected];
    const def = TOWERS[key];
    if (!pad || pad.tower || game.gold < def.cost) return;
    game.gold -= def.cost;
    pad.tower = { type: key, level: 0, cool: 0, flash: 0, angle: -Math.PI / 2 };
    burst(pad.x, pad.y, def.color, 16, 90);
    game.selected = null;
    Sound.play('build');
  }

  function handleButton(b) {
    Sound.play('click');
    switch (b.id) {
      case 'play': startGame(); return;
      case 'quit':
        if (state === 'play') Platform.gameplayStop();
        state = 'menu';
        game = null;
        return;
      case 'mute': Sound.toggle(); return;
      case 'pause': setPaused(!game.paused); return;
      case 'speed': game.speed = game.speed === 1 ? 2 : 1; return;
      case 'wave': callWave(); return;
      case 'build': build(b.data); return;
      case 'upgrade': {
        const pad = game.pads[game.selected];
        const t = pad && pad.tower;
        const next = t && TOWERS[t.type].levels[t.level + 1];
        if (next && game.gold >= next.cost) {
          game.gold -= next.cost;
          t.level++;
          burst(pad.x, pad.y - 10, TOWERS[t.type].color, 20, 110);
          Sound.play('build');
        }
        return;
      }
      case 'sell': {
        const pad = game.pads[game.selected];
        if (pad && pad.tower) {
          game.gold += Math.floor(towerValue(pad.tower) * 0.7);
          burst(pad.x, pad.y, '#9aa3b5', 14, 80);
          pad.tower = null;
          game.selected = null;
          Sound.play('coin');
        }
        return;
      }
      default:
    }
  }

  function onPointer(x, y) {
    Sound.ensure();
    for (let i = buttons.length - 1; i >= 0; i--) {
      const b = buttons[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        handleButton(b);
        return;
      }
    }
    if (state !== 'play' || game.paused) return;
    const idx = game.pads.findIndex((p) => Math.hypot(p.x - x, (p.y - y) * 1.2) <= PAD_R + 6);
    if (idx >= 0) {
      game.selected = game.selected === idx ? null : idx;
      Sound.play('click');
    } else {
      game.selected = null;
    }
  }

  canvas.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    const p = toLogical(ev.clientX, ev.clientY);
    hover = p;
    onPointer(p.x, p.y);
  });
  canvas.addEventListener('pointermove', (ev) => {
    hover = toLogical(ev.clientX, ev.clientY);
  });
  canvas.addEventListener('pointerleave', () => { hover = { x: -1, y: -1 }; });
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

  window.addEventListener('keydown', (ev) => {
    // Keep the page from scrolling inside the CrazyGames frame.
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(ev.key)) ev.preventDefault();
    if (state === 'menu' && (ev.key === 'Enter' || ev.key === ' ')) { startGame(); return; }
    if (state === 'over' && (ev.key === 'Enter' || ev.key === ' ')) { startGame(); return; }
    if (state !== 'play') return;
    const k = ev.key.toLowerCase();
    if (k === 'p' || k === 'escape') {
      if (k === 'escape' && game.selected !== null) { game.selected = null; return; }
      setPaused(!game.paused);
      return;
    }
    if (game.paused) return;
    if (k === ' ') callWave();
    else if (k === 'f') game.speed = game.speed === 1 ? 2 : 1;
    else if (k === 'm') Sound.toggle();
    else if (['1', '2', '3'].includes(k) && game.selected !== null && !game.pads[game.selected].tower) build(TOWER_KEYS[Number(k) - 1]);
  });

  // Pause automatically when the tab or the CrazyGames frame loses focus.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === 'play' && !game.paused) setPaused(true);
  });

  // ---------------------------------------------------------------------------
  // Main loop
  // ---------------------------------------------------------------------------
  let last = performance.now();
  const STEP = 1 / 60;
  let acc = 0;

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const t = now / 1000;
    menuTime += dt;

    if (state === 'play' && !game.paused) {
      acc += dt * game.speed;
      let steps = 0;
      while (acc >= STEP && steps < 12 && state === 'play') {
        update(STEP);
        acc -= STEP;
        steps++;
      }
      if (steps >= 12) acc = 0;
    }

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    buttons = [];
    if (state === 'menu') drawMenu(t);
    else if (state === 'play') drawPlay(t, false);
    else drawGameOver(t);

    requestAnimationFrame(frame);
  }

  // Exposed for automated tests only.
  window.__lanternKeep = {
    get state() { return state; },
    get game() { return game; },
    startGame,
    callWave,
    build(padIndex, key) { game.selected = padIndex; build(key); },
    update,
    pads: PAD_SPOTS,
    set hideHud(v) { hideHud = v; },
    distToPath,
  };

  Platform.init();
  requestAnimationFrame(frame);
})();
