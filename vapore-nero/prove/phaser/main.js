// Engine trial: the same fight as ../godot, on Phaser 4.3's World3D. Same art, same staging, same camera moves.
const PX = 250;
const DPR = Math.min(window.devicePixelRatio || 1, 2);
const $ = (id) => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const V = (x, y, z) => ({ x, y, z });
const SHAPES = { ariete: ['corpo', 'zampa', 'testa'], granchio: ['campana', 'corpo', 'chela_sx', 'chela_dx'] };

class Duel extends Phaser.Scene {
  preload() {
    this.load.json('rig', 'art/rig.json');
    for (const who in SHAPES) for (const k of SHAPES[who]) this.load.image(`${who}_${k}`, [`art/${who}_${k}.webp`, `art/${who}_${k}_n.webp`]);
    this.load.image('pietra', ['art/pietra.webp', 'art/pietra_n.webp']);
    for (const k of ['fondale', 'torre', 'rovina']) this.load.image(k, `art/${k}.webp`);
    for (const k of ['dash', 'hit', 'tower', 'collapse', 'death', 'parry', 'win']) this.load.audio(k, `snd/${k}.mp3`);
  }

  create() {
    const soft = this.textures.createCanvas('soft', 64, 64);
    const g = soft.context.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    soft.context.fillStyle = g; soft.context.fillRect(0, 0, 64, 64); soft.refresh();
    const ring = this.textures.createCanvas('ring', 256, 256);
    const r = ring.context.createRadialGradient(128, 128, 88, 128, 128, 127);
    r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.85, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    ring.context.fillStyle = r; ring.context.fillRect(0, 0, 256, 256); ring.refresh();
    // The tower is drawn in pieces, so it can fall apart.
    const tw = this.textures.get('torre'); const { width, height } = tw.getSourceImage();
    for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) tw.add(`${x}_${y}`, 0, (width / 5) * x, (height / 7) * y, width / 5, height / 7);
    for (const k of ['corpo', 'chela_sx', 'chela_dx']) {
      const t = this.textures.get(`granchio_${k}`); const s = t.getSourceImage(); const n = k === 'corpo' ? 5 : 2;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) t.add(`${x}_${y}`, 0, (s.width / n) * x, (s.height / n) * y, s.width / n, s.height / n);
    }

    const w = this.w = this.add.world3D(0, 0, this.scale.width, this.scale.height).setOrigin(0);
    const step = w.preUpdate.bind(w);
    w.preUpdate = (time, delta) => step(time, Math.min(100, this.game.loop.rawDelta || delta) * this.speed);
    w.setBackgroundColor(0x0c1213).setAmbientColor(0xb4c4c8).setDirectionalLight(-0.45, -0.8, -0.6, 0xa9c8d2, 1.5);
    w.setFog(0x101a1b, 9, 34).setShadows(22, 1024, 0.75).setGlow(1.6, 1.4);
    w.normalStrength = 1;
    w.addQuad(2, 9.5, -17, 33, 44, 'fondale').setLighting(false).setTint(0xd8d8d8).setCastShadow(false);
    w.addPlane(0, 0, -1, 60, 34, 'pietra').setTextureRepeat(9.6, 5.44).setTint(0xd8d8d8);
    this.furnace = w.addLight(0, 1, 0, 6.5, 0xff7a2a, 2);
    this.abyss = w.addLight(0, 1, 0, 5, 0x35e0b0, 0.9);
    this.blast = w.addLight(0, 1, 0, 13, 0xffc890, 0);
    w.addLight(7.4, 3.4, 2.4, 6, 0xffb070, 0.9);
    for (const z of [-9, -5, 2.6]) w.addParticles(3, 0.7, z, 'soft', { frequency: 600, lifespan: 9000, maxParticles: 18, speed: { min: 0.2, max: 0.6 }, direction: V(1, 0, 0), spread: 12, zone: V(26, 1, 1.2), size: { start: 5, end: 6.5 }, alpha: { start: z < 0 ? 0.12 : 0.06, end: 0 }, tint: 0x8caeae });
    w.addParticles(3, 0.2, 0, 'soft', { frequency: 180, lifespan: 5000, maxParticles: 34, speed: { min: 0.2, max: 0.7 }, spread: 25, gravityX: 0.12, gravityY: 0.15, zone: V(18, 0.8, 6), size: 0.06, tint: 0xffa040, blendMode: 'ADD', glow: 0.7 });

    this.pos = V(0.1, 2.2, 13.5); this.look = V(0.1, 1.9, 0); this.speed = 1; this.trauma = 0; this.clock = 0; this.bits = []; this.waits = [];
    this.cameras.main.filters.external.addVignette(0.5, 0.5, 1, 0.35);
    this.tweens.setLagSmooth(100, 100);
    this.stage();
    this.scale.on('resize', (s) => w.resize(s.width, s.height));
    $('vai').onclick = () => this.fight();
    window.__pronto = performance.now(); $('carica').remove(); $('pannello').hidden = false;
    window.__duel = this;
    if (location.hash === '#auto') this.fight();
  }

  puppet(who) {
    const rig = this.cache.json.get('rig')[who]; const foot = rig.corpo; const root = this.w.addContainer(0, 0, 0); const parts = {};
    SHAPES[who].forEach((k, i) => {
      const r = rig[k];
      const pivot = this.w.addContainer((r.px - foot.px) / PX, -(r.py - foot.py) / PX, i * 0.05);
      const quad = this.w.addQuad((r.x + r.w / 2 - r.px) / PX, -(r.y + r.h / 2 - r.py) / PX, 0, r.w / PX, r.h / PX, `${who}_${k}`, "__BASE").setDoubleSided();
      pivot.add(quad); root.add(pivot); pivot.quad = quad; parts[k] = pivot;
    });
    return Object.assign(root, { parts });
  }

  stage() {
    for (const m of this.actors || []) m.destroy();
    for (const e of this.smoke || []) e.destroy();
    for (const b of this.bits) b.m.destroy();
    this.bits = [];
    const w = this.w;
    this.ram = this.puppet('ariete').setPosition(-1.9, 0, 0.5);
    this.crab = this.puppet('granchio').setPosition(1.9, 0, -0.9).setScale(1.1, 1.1, 1.1);
    this.core = w.addBillboard(0.62, 1.12, 0.25, 'soft').setOrigin(0.5, 0.5).setSize(1.5, 1.2).setTint(0xff7a20).setBlendMode('ADD').setLighting(false).setAlpha(0.35).setGlow(0.5);
    this.ram.add(this.core);
    const h = 4.3, tw = h * 322 / 392;
    this.tower = w.addContainer(8.2, 0, -0.6);
    this.ruin = w.addQuad(0, h * 367 / 392 / 2 - 0.05, -0.12, h * 382 / 392, h * 367 / 392, 'rovina').setVisible(false);
    this.tower.add(this.ruin);
    this.chunks = [];
    for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) {
      const c = w.addQuad((x + 0.5) * tw / 5 - tw / 2, h - (y + 0.5) * h / 7 - 0.05, 0, tw / 5, h / 7, 'torre', `${x}_${y}`).setDoubleSided();
      this.tower.add(c); this.chunks.push(c);
    }
    this.actors = [this.ram, this.crab, this.tower];
    this.smoke = [-0.34, 0.6].map((x) => { const e = w.addParticles(0, 0, 0, 'soft', { frequency: 75, lifespan: 1900, maxParticles: 40, speed: { min: 0.8, max: 1.5 }, direction: V(-0.2, 1, 0), spread: 14, gravityX: -0.4, gravityY: 0.3, size: { start: 0.35, end: 1.5 }, alpha: { start: 0.22, end: 0 }, tint: 0x9aa3a3 }); e.startFollow(this.ram, x, 3.4, 0.1); return e; });
    this.abyss.setIntensity(0.9); Object.assign(this.pos, V(0.1, 2.2, 13.5)); Object.assign(this.look, V(0.1, 1.9, 0));
  }

  update() {
    // Tweens run on the wall clock, so the script does too: on a slow phone they stay together.
    const now = Date.now(), raw = now - (this.last || now), ms = Math.min(100, raw); this.last = now;
    const dt = ms / 1000; this.clock += dt;
    this.tweens.timeScale = this.speed;
    for (const x of [...this.waits]) { x.left -= dt * (x.real ? 1 : this.speed); if (x.left <= 0) { this.waits.splice(this.waits.indexOf(x), 1); x.go(); } }
    if (this.playing) { this.frames++; this.sum += raw / 1000; if (this.frames > 5) this.worst = Math.max(this.worst, raw); }
    this.trauma = Math.max(0, this.trauma - dt * 1.5);
    const t = this.clock, k = this.trauma ** 2, s = dt * this.speed, { pos, look } = this;
    const back = Phaser.Math.Clamp(0.64 / (this.scale.width / this.scale.height), 0.6, 1.6);
    const cam = this.w.camera; cam.fov = 42;
    cam.setPosition(look.x + (pos.x - look.x) * back + Math.sin(t * 0.5) * 0.12 + Math.sin(t * 47) * 0.4 * k, look.y + (pos.y - look.y) * back + Math.sin(t * 0.7) * 0.06 + Math.cos(t * 53) * 0.35 * k, look.z + (pos.z - look.z) * back);
    cam.lookAt(look.x, look.y, look.z); cam.rotationZ += Math.sin(t * 41) * 0.05 * k;
    this.furnace.setPosition(this.ram.x + 0.75, 1.25 + this.ram.y, this.ram.z + 1.1).setIntensity(2 + Math.sin(t * 9) * 0.25);
    this.abyss.setPosition(this.crab.x + 0.1, 1.3 + this.crab.y, this.crab.z + 1);
    // Breathing.
    this.ram.setScale(1, 1 + Math.sin(t * 2.1) * 0.012, 1); if (!this.crab.gone) this.crab.setScale(1.1, 1.1 + Math.sin(t * 1.9) * 0.014, 1.1);
    // World3D has no physics: loose pieces fall and bounce with a few lines of our own.
    for (const b of this.bits) {
      b.v.y += b.g * s; b.m.x += b.v.x * s; b.m.y += b.v.y * s; b.m.z += b.v.z * s;
      b.m.rotationX += b.r.x * s; b.m.rotationY += b.r.y * s; b.m.rotationZ += b.r.z * s;
      if (b.floor && b.m.y < 0.12 && b.v.y < 0) { b.m.y = 0.12; b.v.y *= -0.32; b.v.x *= 0.55; b.v.z *= 0.55; for (const a of 'xyz') b.r[a] *= 0.4; if (Math.abs(b.v.y) < 0.4) { b.v.y = 0; b.g = 0; b.r = V(0, 0, 0); b.m.rotationX = -Math.PI / 2 + 0.05; } }
      if (b.life !== undefined) { b.life -= s; b.m.setAlpha(Math.max(0.001, Math.min(1, b.life / b.fade))); if (b.life <= 0) b.m.setVisible(false); }
    }
  }

  wait(s, real) { return new Promise((go) => this.waits.push({ left: s, go, real })); }
  to(targets, props, s, ease = 'Sine.easeInOut') { return this.tweens.add({ targets, ...props, duration: s * 1000, ease }); }
  cam(p, l, s, ease = 'Cubic.easeInOut') { this.to(this.pos, V(...p), s, ease); this.to(this.look, V(...l), s, ease); }
  burst(at, n, life, tint, size, speed, g, o = {}) {
    const e = this.w.addParticles(at[0], at[1], at[2], 'soft', { emitting: false, maxParticles: n, lifespan: { min: life * 500, max: life * 1000 }, speed: { min: speed * 0.25, max: speed * 0.7 }, spread: 180, gravityY: g, size: { start: size, end: size * (o.grow || 0.4) }, scale: { min: 0.4, max: 1.3 }, alpha: { start: o.alpha || 1, end: 0 }, tint, zone: V(0.7, 0.7, 0.4), ...(o.add ? { blendMode: 'ADD', glow: 0.8 } : {}), ...(o.dir ? { direction: V(...o.dir), spread: o.spread } : {}) });
    e.explode(n); this.wait(life + 0.3).then(() => e.destroy());
  }
  flash(who, s) { const q = Object.values(who.parts).map((p) => p.quad); q.forEach((m) => m.setLighting(false).setGlow(0.9)); this.wait(s).then(() => q.forEach((m) => m.setLighting(true).setGlow(0))); }
  number(at, text) {
    const p = this.w.camera.project(...at); const d = document.createElement('div'); d.className = 'danno'; d.textContent = text;
    d.style.left = `${100 * Phaser.Math.Clamp(p.x / this.scale.width, 0.12, 0.88)}%`; d.style.top = `${100 * p.y / this.scale.height}%`; document.body.append(d); setTimeout(() => d.remove(), 1100);
  }
  name(text, color) { const n = $('nome'); n.textContent = text; n.style.color = color; n.classList.remove('su'); void n.offsetWidth; n.classList.add('su'); }
  snd(k) { this.sound.play(k); }
  async impact(at, tint, power, slow) {
    this.trauma = power; this.blast.setPosition(at[0], at[1], at[2] + 1.5).setColor(tint).setIntensity(3 * power); this.to(this.blast, { intensity: 0 }, 0.35);
    this.burst(at, 50, 0.7, tint, 0.13, 17, -9, { add: true }); this.burst(at, 16, 0.9, 0x807868, 1.0, 4.5, 0.6, { alpha: 0.35, grow: 1.8 });
    const r = this.w.addQuad(at[0], at[1], at[2] + 0.6, 1, 1, 'ring').setTint(tint).setBlendMode('ADD').setLighting(false).setGlow(0.6).setScale(1.6, 1.6, 1);
    this.to(r, { scaleX: 9, scaleY: 9, alpha: 0 }, 0.4, 'Linear').on('complete', () => r.destroy());
    this.speed = slow; await this.wait(0.42, true); this.speed = 1;
  }
  shatterCrab() {
    const c = this.crab; c.gone = true;
    for (const k of ['corpo', 'chela_sx', 'chela_dx']) {
      const q = c.parts[k].quad, n = k === 'corpo' ? 5 : 2;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const p = q.getWorldPoint(((x + 0.5) / n - 0.5), (0.5 - (y + 0.5) / n), 0);
        const m = this.w.addQuad(p.x, p.y, p.z, q.width * 1.1 / n, q.height * 1.1 / n, `granchio_${k}`, `${x}_${y}`).setDoubleSided().setRotation(0, 0, c.rotationZ).setTint(0x9dffe0).setGlow(0.5).setTransparent();
        this.bits.push({ m, g: 1.5, v: V(rand(1, 4.5), rand(-0.5, 3), rand(-1.5, 1.5)), r: V(rand(-3, 3), rand(-3, 3), rand(-3, 3)), life: rand(0.5, 1.1), fade: 0.6 });
      }
    }
    c.setVisible(false); Object.values(c.parts).forEach((p) => p.quad.setVisible(false));
  }

  async fight() {
    if (this.playing) return;
    $('pannello').hidden = true; document.body.classList.add('scena'); this.stage(); this.frames = this.sum = this.worst = 0; this.playing = true;
    const { ram, crab } = this; const { testa: head, zampa: leg } = ram.parts; const { chela_dx: cr, chela_sx: cl, campana: bell } = crab.parts;
    // 1. The ram wakes up.
    this.cam([-0.2, 1.7, 6.4], [-1.5, 2, 0], 1.1); this.name('Ariete di Ghisa', '#ff9a55'); await this.wait(0.8);
    this.to(head, { rotationZ: 0.24 }, 0.35, 'Back.easeOut'); this.to(this.core, { alpha: 0.95 }, 0.2); this.trauma = 0.45; this.snd('tower');
    this.burst([ram.x + 1.1, 1.1, 1.2], 30, 0.8, 0xff8030, 0.11, 6, -1, { add: true, dir: [1, 0.3, 0.4], spread: 35 }); await this.wait(0.8);
    // 2. The crab answers.
    this.cam([2.7, 1.5, 6.2], [1.9, 2.3, -0.9], 0.75); this.name('Granchio Campanile', '#6cf0c8'); await this.wait(0.55);
    for (let i = 0; i < 2; i++) { this.to(cr, { rotationZ: -0.3 }, 0.13); this.to(cl, { rotationZ: 0.3 }, 0.13); await this.wait(0.15); this.to(cr, { rotationZ: 0.12 }, 0.11); this.to(cl, { rotationZ: -0.12 }, 0.11); this.snd('parry'); this.trauma = 0.3; await this.wait(0.2); }
    this.tweens.chain({ targets: bell, tweens: [0.35, -0.3, 0.22, -0.15, 0].map((rotationZ) => ({ rotationZ, duration: 240, ease: 'Sine.easeInOut' })) }); await this.wait(0.35);
    // 3. Charge.
    this.cam([-4.6, 1.1, 5.6], [0.2, 1.5, -0.3], 0.7); this.to(head, { rotationZ: -0.32 }, 0.4); this.to(ram, { x: -2.9, rotationZ: 0.05 }, 0.45);
    for (let i = 0; i < 2; i++) { this.to(leg, { rotationZ: 0.5 }, 0.16); await this.wait(0.17); this.to(leg, { rotationZ: -0.15 }, 0.08); await this.wait(0.1); this.burst([ram.x + 0.9, 0.1, 0.9], 12, 0.6, 0x8c8070, 0.5, 2.5, 0.4, { alpha: 0.4, grow: 1.8, dir: [-1, 0.6, 0], spread: 40 }); this.snd('hit'); }
    this.snd('dash'); this.to(ram, { x: 0.35, y: 0.25, z: -0.1 }, 0.26, 'Quad.easeIn'); this.to(ram, { rotationZ: -0.13 }, 0.26); this.to(leg, { rotationZ: 0.7 }, 0.26); this.cam([0.9, 1.4, 7.6], [1.5, 1.8, -0.4], 0.26, 'Cubic.easeIn'); await this.wait(0.25);
    // 4. Impact in slow motion.
    this.snd('tower'); this.snd('hit'); this.flash(crab, 0.05); this.to(crab, { x: 3.5 }, 0.5, 'Quart.easeOut'); this.to(crab, { rotationZ: -0.26 }, 0.2, 'Quart.easeOut');
    this.to(head, { rotationZ: 0.25 }, 0.12); this.to(cr, { rotationZ: 0.6 }, 0.3); this.to(cl, { rotationZ: 0.7 }, 0.3); this.to(bell, { rotationZ: 0.8 }, 0.2); this.number([1.5, 3.9, 1], '−5');
    await this.impact([1.55, 1.75, 0.5], 0xffb060, 1, 0.12); await this.wait(0.45);
    this.to(crab, { rotationZ: 0 }, 0.3, 'Bounce.easeOut'); this.to(ram, { x: -0.7, y: 0, z: 0.4 }, 0.5); this.to(ram, { rotationZ: 0 }, 0.3); this.to(leg, { rotationZ: 0 }, 0.3); this.to(cr, { rotationZ: -0.45 }, 0.5); this.to(cl, { rotationZ: -0.2 }, 0.5);
    this.cam([3.4, 2.2, 8.2], [0.9, 1.9, 0], 0.5); await this.wait(0.6);
    // 5. The crab strikes back.
    this.snd('dash'); this.to(crab, { x: 1.75, y: 0.1, z: -0.2, rotationZ: 0.16 }, 0.16, 'Quad.easeIn'); this.to(cl, { rotationZ: 0.75 }, 0.16); await this.wait(0.15);
    this.snd('parry'); this.snd('hit'); this.flash(ram, 0.06); this.to(ram, { x: -1.5 }, 0.35, 'Quart.easeOut'); this.to(head, { rotationZ: 0.45 }, 0.15); this.number([0, 4.1, 0.8], '−4');
    await this.impact([0.35, 1.7, 0.9], 0x7dffd8, 0.75, 0.25); await this.wait(0.3);
    // 6. Finishing blow: the crab breaks up.
    this.to(head, { rotationZ: -0.35 }, 0.25); this.to(ram, { x: -2.2 }, 0.28); this.cam([1.6, 0.9, 7.6], [1.7, 1.9, 0], 0.4); await this.wait(0.32);
    this.snd('dash'); this.to(ram, { x: 0.9, y: 0.2, z: 0.2 }, 0.2, 'Quad.easeIn'); await this.wait(0.19);
    this.snd('tower'); this.snd('death'); this.flash(crab, 0.04); this.to(head, { rotationZ: 0.35 }, 0.12); this.to(crab, { x: 3, y: 0.4, z: -1.2, rotationZ: -0.35 }, 0.3, 'Quart.easeOut'); this.to(this.abyss, { intensity: 0 }, 0.8);
    this.wait(0.06).then(() => { this.shatterCrab(); this.burst([2.8, 2, -0.4], 70, 1.4, 0x50ffc0, 0.11, 6, 1.6, { add: true }); });
    await this.impact([2, 1.8, 0.6], 0xffb060, 1, 0.14); await this.wait(0.55);
    // 7. The way to the tower is open.
    this.cam([5, 1.3, 9], [7.1, 2, -0.6], 0.9); this.to(head, { rotationZ: -0.25 }, 0.3); await this.wait(0.55);
    this.snd('dash'); this.to(ram, { x: 6.3, y: 0.2, z: 0.1 }, 0.42, 'Quad.easeIn');
    for (let i = 0; i < 4; i++) { this.burst([ram.x - 0.8, 0.1, 0.5], 8, 0.7, 0x8c8070, 0.6, 2, 0.5, { alpha: 0.35, grow: 1.8 }); await this.wait(0.1); }
    this.snd('collapse'); this.number([7.2, 4.8, 0.8], '−7'); this.to(ram, { x: 5.6 }, 0.7, 'Quart.easeOut'); this.to(ram, { y: 0 }, 0.3); this.to(head, { rotationZ: 0.3 }, 0.3);
    this.ruin.setVisible(true);
    for (const m of this.chunks) this.bits.push({ m, g: -9.8, floor: true, v: V(rand(0.5, 5), rand(1, 3) + m.y * 0.9, rand(-1.5, 4)), r: V(rand(-6, 6), rand(-6, 6), rand(-6, 6)) });
    await this.impact([7.3, 1.9, 0.6], 0xffb060, 1, 0.16);
    this.burst([8.2, 0.6, 0.4], 34, 2.4, 0x6c655a, 1.5, 4, 0.3, { alpha: 0.45, grow: 2 }); this.cam([5.6, 2.2, 10], [7.1, 1.9, 0], 1.6); await this.wait(1.5);
    this.snd('win'); await this.wait(0.6); this.playing = false; document.body.classList.remove('scena');
    $('info').textContent = `Avvio: ${(window.__pronto / 1000).toFixed(1)} s\nFluidità: ${Math.round(this.frames / this.sum)} fotogrammi al secondo\nScatto peggiore: ${Math.round(this.worst)} ms`;
    window.__fine = $('info').textContent; $('vai').textContent = 'Rivedi'; $('pannello').hidden = false;
  }
}

const size = () => [Math.round(innerWidth * DPR), Math.round(innerHeight * DPR)];
const game = new Phaser.Game({
  type: Phaser.WEBGL, parent: 'gioco', width: size()[0], height: size()[1], backgroundColor: '#0c1213', scene: Duel, banner: false,
  scale: { mode: Phaser.Scale.NONE, zoom: 1 / DPR }, render: { mipmapFilter: 'LINEAR_MIPMAP_LINEAR', antialias: true },
});
window.__game = game;
addEventListener('resize', () => game.scale.resize(...size()));
