import { REGIONS, WORLD } from './world.js';

const W = 1280, H = 800;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const roundRect = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };

function panel(ctx, x, y, w, h, alpha = .82) {
  ctx.fillStyle = `rgba(15,22,24,${alpha})`; roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = '#e6c98299'; ctx.lineWidth = 1.5; ctx.stroke();
}

function worldPoint(ctx, cam, x, y) { return [x - cam.x, y - cam.y]; }

export function drawGame(ctx, s) {
  ctx.clearRect(0, 0, W, H); ctx.save();
  ctx.fillStyle = '#557c49'; ctx.fillRect(0, 0, W, H);
  drawGround(ctx, s); drawRoads(ctx, s); drawScenery(ctx, s); drawBuildings(ctx, s); drawStructures(ctx, s);
  drawPickups(ctx, s); drawNPCs(ctx, s); drawEnemies(ctx, s); drawPlayer(ctx, s); drawWeather(ctx, s);
  ctx.restore(); drawNight(ctx, s); drawHUD(ctx, s);
  if (s.mapOpen) drawFullMap(ctx, s);
  if (s.dialogue) drawDialogue(ctx, s);
  if (s.screen !== 'play') drawOverlay(ctx, s);
}

function drawGround(ctx, s) {
  ctx.fillStyle = '#557c49'; ctx.fillRect(0, 0, W, H);
  for (const r of REGIONS) {
    const x = r.x - s.cam.x, y = r.y - s.cam.y;
    if (x > W || y > H || x + r.w < 0 || y + r.h < 0) continue;
    ctx.fillStyle = r.color; ctx.globalAlpha = r.kind === 'lake' ? .94 : .86;
    if (r.kind === 'lake') { ctx.beginPath(); ctx.ellipse(x + r.w / 2, y + r.h / 2, r.w / 2, r.h / 2, -.08, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.beginPath(); ctx.roundRect(x, y, r.w, r.h, r.kind === 'ruins' ? 24 : 8); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  // Lake shore and glints
  const lx = 2820 - s.cam.x, ly = 630 - s.cam.y;
  if (lx < W && lx + 1320 > 0 && ly < H && ly + 1120 > 0) {
    ctx.strokeStyle = '#d6d49c'; ctx.lineWidth = 9; ctx.beginPath(); ctx.ellipse(lx + 660, ly + 560, 660, 560, -.08, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 15; i++) { const x = lx + 300 + ((i * 173) % 800), y = ly + 230 + ((i * 113) % 660); ctx.strokeStyle = '#c6ece577'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 20, y - 4); ctx.stroke(); }
  }
  ctx.fillStyle = '#d7d49a'; ctx.font = 'italic 20px Georgia'; ctx.fillText('Mirrorlake', 1020 - s.cam.x, 1080 - s.cam.y);
}

function drawRoads(ctx, s) {
  for (const r of s.world.roads) {
    const [x1, y1] = worldPoint(ctx, s.cam, r.x1, r.y1), [x2, y2] = worldPoint(ctx, s.cam, r.x2, r.y2);
    ctx.lineCap = 'round'; ctx.strokeStyle = '#6c593e'; ctx.lineWidth = r.width + 10; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = '#c4a36a'; ctx.lineWidth = r.width; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = '#d5b87966'; ctx.lineWidth = 2; ctx.setLineDash([12, 16]); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
  }
}

function drawScenery(ctx, s) {
  for (const o of s.world.scenery) {
    const x = o.x - s.cam.x, y = o.y - s.cam.y; if (x < -55 || x > W + 55 || y < -55 || y > H + 55) continue;
    const z = o.size;
    if (o.type === 'tree' || o.type === 'pine') {
      ctx.fillStyle = '#503d2b'; ctx.fillRect(x - 4, y + z * .25, 8, z * .55);
      ctx.fillStyle = o.type === 'pine' ? '#e7f0e7' : ['#254d36', '#326642', '#3e7046'][Math.floor(o.tone * 3)];
      ctx.beginPath(); ctx.arc(x, y, z * .64, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#71905a88'; ctx.beginPath(); ctx.arc(x - z * .18, y - z * .22, z * .28, 0, Math.PI * 2); ctx.fill();
      if (o.type === 'pine') { ctx.strokeStyle = '#e9f3f2'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - z * .35, y); ctx.lineTo(x + z * .32, y - z * .1); ctx.stroke(); }
    } else if (o.type === 'rock') {
      ctx.fillStyle = o.tone > .5 ? '#887f75' : '#aaa99b'; ctx.beginPath(); ctx.ellipse(x, y, z * .5, z * .34, -.25, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff33'; ctx.beginPath(); ctx.ellipse(x - z * .12, y - z * .1, z * .18, z * .08, -.25, 0, Math.PI * 2); ctx.fill();
    } else if (o.type === 'cactus') {
      ctx.strokeStyle = '#558148'; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y + 12); ctx.lineTo(x, y - 18); ctx.moveTo(x, y - 3); ctx.lineTo(x - 11, y - 11); ctx.lineTo(x - 11, y - 19); ctx.moveTo(x, y + 2); ctx.lineTo(x + 11, y - 5); ctx.lineTo(x + 11, y - 14); ctx.stroke();
    } else if (o.type === 'fern') {
      ctx.strokeStyle = '#8caa58'; ctx.lineWidth = 3; for (let a = 0; a < 6; a++) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * z * .6, y + Math.sin(a) * z * .42); ctx.stroke(); }
    } else if (o.type === 'ruin') {
      ctx.fillStyle = '#83796c'; ctx.fillRect(x - z * .48, y - z * .16, z * .96, z * .5); ctx.fillStyle = '#aaa08d'; ctx.fillRect(x - z * .42, y - z * .2, z * .84, z * .09); ctx.fillStyle = '#5d584e'; ctx.fillRect(x - z * .2, y, z * .12, z * .3);
    } else {
      ctx.fillStyle = '#7e9956'; ctx.beginPath(); ctx.ellipse(x, y, 3, 2, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawBuildings(ctx, s) {
  for (const b of s.world.buildings) {
    const x = b.x - s.cam.x, y = b.y - s.cam.y; if (x > W + 240 || x + b.w < -240 || y > H + 200 || y + b.h < -200) continue;
    ctx.fillStyle = '#3b3026'; ctx.fillRect(x - 4, y + 18, b.w + 8, b.h);
    ctx.fillStyle = b.color; ctx.fillRect(x, y + 20, b.w, b.h - 20);
    ctx.fillStyle = '#503a30'; ctx.beginPath(); ctx.moveTo(x - 14, y + 25); ctx.lineTo(x + b.w / 2, y - 28); ctx.lineTo(x + b.w + 14, y + 25); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8c678'; ctx.fillRect(x + 16, y + 40, 20, 20); ctx.fillRect(x + b.w - 38, y + 40, 20, 20);
    ctx.fillStyle = '#4e3024'; ctx.fillRect(x + b.w / 2 - 13, y + b.h - 40, 26, 40);
    ctx.fillStyle = '#f2e8c9'; ctx.font = '13px Georgia'; ctx.textAlign = 'center'; ctx.fillText(b.name, x + b.w / 2, y + b.h + 17); ctx.textAlign = 'left';
  }
}

function drawStructures(ctx, s) {
  for (const o of s.world.structures) {
    const x = o.x - s.cam.x, y = o.y - s.cam.y; if (x < -80 || x > W + 80 || y < -80 || y > H + 80) continue;
    if (o.type === 'well') {
      ctx.fillStyle = '#846f58'; ctx.beginPath(); ctx.ellipse(x, y, 36, 23, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#284d51'; ctx.beginPath(); ctx.ellipse(x, y - 3, 26, 14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c1a873'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x - 29, y - 20); ctx.lineTo(x - 29, y - 52); ctx.lineTo(x + 29, y - 52); ctx.lineTo(x + 29, y - 20); ctx.stroke();
    } else if (o.type === 'sign') {
      ctx.fillStyle = '#62452d'; ctx.fillRect(x - 3, y - 28, 6, 42); ctx.fillRect(x - 28, y - 28, 56, 18); ctx.fillStyle = '#f1d598'; ctx.font = '10px Georgia'; ctx.fillText('VALE ↗', x - 24, y - 15);
    } else if (o.type === 'lamp') {
      ctx.fillStyle = '#5a4930'; ctx.fillRect(x - 3, y - 24, 6, 28); ctx.fillStyle = '#fbd071'; ctx.beginPath(); ctx.arc(x, y - 27, 7, 0, Math.PI * 2); ctx.fill();
      const g = ctx.createRadialGradient(x, y - 27, 2, x, y - 27, 38); g.addColorStop(0, '#fbd07133'); g.addColorStop(1, '#fbd07100'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 27, 38, 0, Math.PI * 2); ctx.fill();
    } else if (o.type === 'dock') {
      ctx.fillStyle = '#79593b'; ctx.fillRect(x - 75, y - 12, 145, 24); ctx.fillRect(x + 48, y - 5, 24, 38);
    } else if (o.type === 'boat') {
      ctx.fillStyle = '#77553a'; ctx.beginPath(); ctx.moveTo(x - 33, y - 12); ctx.lineTo(x + 32, y - 12); ctx.lineTo(x + 22, y + 17); ctx.lineTo(x - 23, y + 17); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#eee0b6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y - 12); ctx.lineTo(x, y - 43); ctx.lineTo(x + 20, y - 18); ctx.stroke();
    } else if (o.type === 'wardenGate') {
      ctx.strokeStyle = '#5d594f'; ctx.lineWidth = 12; ctx.beginPath(); ctx.arc(x, y, 66, Math.PI, 0); ctx.moveTo(x - 66, y); ctx.lineTo(x - 66, y + 24); ctx.moveTo(x + 66, y); ctx.lineTo(x + 66, y + 24); ctx.stroke();
      ctx.fillStyle = s.questIndex >= 4 ? '#e1bd58' : '#8c443e'; ctx.beginPath(); ctx.arc(x, y - 66, 8, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawPickups(ctx, s) {
  for (const p of s.world.pickups) if (p.alive) {
    const x = p.x - s.cam.x, y = p.y - s.cam.y; if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue;
    const col = p.type === 'sunherb' ? '#f6d766' : p.type === 'moonpearl' ? '#b8ebee' : p.type === 'crystal' ? '#8fc9ee' : '#e8a2a2';
    ctx.fillStyle = `${col}33`; ctx.beginPath(); ctx.arc(x, y, 13 + Math.sin(s.time * 3 + x) * 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col; ctx.beginPath(); if (p.type === 'sunherb') { ctx.ellipse(x, y, 5, 10, -.5, 0, Math.PI * 2); ctx.ellipse(x + 5, y + 2, 4, 8, .5, 0, Math.PI * 2); } else { ctx.arc(x, y, 6, 0, Math.PI * 2); } ctx.fill();
  }
}

function drawNPCs(ctx, s) {
  for (const n of s.world.npcs) {
    const x = n.x - s.cam.x, y = n.y - s.cam.y; if (x < -50 || x > W + 50 || y < -50 || y > H + 50) continue;
    drawPerson(ctx, x, y, n.color, n.role === 'elder' ? '✦' : '');
    ctx.fillStyle = '#fff5d8'; ctx.font = '13px Georgia'; ctx.textAlign = 'center'; ctx.fillText(n.name, x, y - 28);
    if (Math.hypot(s.player.x - n.x, s.player.y - n.y) < 82) { ctx.fillStyle = '#f4d783'; ctx.font = 'bold 15px Georgia'; ctx.fillText('[E] Talk', x, y - 46); }
  }
  ctx.textAlign = 'left';
}

function drawPerson(ctx, x, y, color, mark = '') {
  ctx.fillStyle = '#0005'; ctx.beginPath(); ctx.ellipse(x, y + 8, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#594233'; ctx.fillRect(x - 8, y - 3, 6, 15); ctx.fillRect(x + 2, y - 3, 6, 15);
  ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y - 5, 13, 16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e9c49d'; ctx.beginPath(); ctx.arc(x, y - 20, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#68472f'; ctx.beginPath(); ctx.arc(x, y - 22, 8, Math.PI, Math.PI * 2); ctx.fill();
  if (mark) { ctx.fillStyle = '#f2d276'; ctx.font = '15px Georgia'; ctx.fillText(mark, x + 11, y - 21); }
}

function drawEnemies(ctx, s) {
  for (const e of s.world.enemies) if (e.alive) {
    const x = e.x - s.cam.x, y = e.y - s.cam.y; if (x < -70 || x > W + 70 || y < -70 || y > H + 70) continue;
    if (e.type === 'warden') { drawWarden(ctx, x, y, e, s); continue; }
    ctx.fillStyle = '#0005'; ctx.beginPath(); ctx.ellipse(x, y + 10, e.boss ? 28 : 17, 7, 0, 0, Math.PI * 2); ctx.fill();
    if (e.type === 'slime') { ctx.fillStyle = e.flash > 0 ? '#fff' : e.color; ctx.beginPath(); ctx.ellipse(x, y, 16, 13 + Math.sin(s.time * 7 + e.phase) * 2, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#28423c'; ctx.fillRect(x - 7, y - 3, 3, 3); ctx.fillRect(x + 4, y - 3, 3, 3); }
    else if (e.type === 'wolf') { ctx.fillStyle = e.flash > 0 ? '#fff' : e.color; ctx.beginPath(); ctx.ellipse(x, y, 19, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.moveTo(x + 10, y - 6); ctx.lineTo(x + 23, y - 14); ctx.lineTo(x + 21, y + 2); ctx.fill(); ctx.fillStyle = '#f0dbb1'; ctx.fillRect(x + 8, y - 5, 3, 3); }
    else if (e.type === 'scorpion') { ctx.fillStyle = e.flash > 0 ? '#fff' : e.color; ctx.beginPath(); ctx.ellipse(x, y, 16, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = e.color; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + 12, y); ctx.quadraticCurveTo(x + 24, y - 20, x + 15, y - 24); ctx.stroke(); ctx.fillRect(x - 23, y - 8, 9, 3); ctx.fillRect(x - 23, y + 5, 9, 3); }
    else if (e.type === 'wraith') { ctx.fillStyle = '#6caeb777'; ctx.beginPath(); ctx.arc(x, y - 4, 15, Math.PI, 0); ctx.lineTo(x + 15, y + 14); ctx.lineTo(x + 5, y + 8); ctx.lineTo(x - 4, y + 15); ctx.lineTo(x - 15, y + 8); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#d7f6ef'; ctx.fillRect(x - 7, y - 5, 3, 4); ctx.fillRect(x + 4, y - 5, 3, 4); }
    else { ctx.strokeStyle = e.flash > 0 ? '#fff' : '#d6c7a6'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y - 5, 9, 0, Math.PI * 2); ctx.moveTo(x, y + 4); ctx.lineTo(x, y + 19); ctx.moveTo(x - 9, y + 8); ctx.lineTo(x + 9, y + 8); ctx.moveTo(x, y + 18); ctx.lineTo(x - 7, y + 27); ctx.moveTo(x, y + 18); ctx.lineTo(x + 7, y + 27); ctx.stroke(); ctx.fillStyle = '#574b3b'; ctx.fillRect(x - 5, y - 7, 3, 3); ctx.fillRect(x + 3, y - 7, 3, 3); }
    if (e.hp < e.maxHp || e.type === 'warden') { const w = e.type === 'warden' ? 65 : 30; ctx.fillStyle = '#201e1c'; ctx.fillRect(x - w / 2, y - 27, w, 5); ctx.fillStyle = '#e56255'; ctx.fillRect(x - w / 2, y - 27, w * Math.max(0, e.hp / e.maxHp), 5); }
  }
}

function drawWarden(ctx, x, y, e, s) {
  const size = e.enraged ? 44 : 38;
  if (e.telegraph > 0) { ctx.strokeStyle = `rgba(255,90,65,${.3 + .35 * Math.sin(s.time * 12)})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, e.slamRadius || 105, 0, Math.PI * 2); ctx.stroke(); }
  ctx.fillStyle = e.flash > 0 ? '#fff' : e.color; ctx.fillRect(x - size, y - size, size * 2, size * 2);
  ctx.fillStyle = '#786d5b'; ctx.fillRect(x - size - 9, y - size + 12, 18, 35); ctx.fillRect(x + size - 9, y - size + 12, 18, 35);
  ctx.fillStyle = '#f8b857'; ctx.fillRect(x - 17, y - 13, 10, 7); ctx.fillRect(x + 7, y - 13, 10, 7);
  ctx.fillStyle = '#3d3832'; ctx.fillRect(x - 19, y + 18, 38, 7);
  ctx.fillStyle = '#211e1a'; ctx.fillRect(x - 42, y - size - 15, 84, 7); ctx.fillStyle = '#cf5549'; ctx.fillRect(x - 42, y - size - 15, 84 * e.hp / e.maxHp, 7);
  ctx.fillStyle = '#f0ddba'; ctx.font = 'bold 14px Georgia'; ctx.textAlign = 'center'; ctx.fillText('THE STONE WARDEN', x, y - size - 22); ctx.textAlign = 'left';
}

function drawPlayer(ctx, s) {
  const p = s.player, x = p.x - s.cam.x, y = p.y - s.cam.y;
  if (p.mount) {
    ctx.fillStyle = '#0005'; ctx.beginPath(); ctx.ellipse(x, y + 12, 28, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9d714d'; ctx.beginPath(); ctx.ellipse(x, y, 28, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#d3aa7b'; ctx.beginPath(); ctx.ellipse(x + 18, y - 8, 12, 10, -.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#553b2b'; ctx.beginPath(); ctx.moveTo(x + 24, y - 16); ctx.lineTo(x + 29, y - 26); ctx.lineTo(x + 32, y - 14); ctx.fill();
  }
  ctx.fillStyle = '#0006'; ctx.beginPath(); ctx.ellipse(x, y + 10, 15, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = p.invuln > 0 && Math.floor(s.time * 16) % 2 ? '#fff' : '#506fa4'; ctx.beginPath(); ctx.ellipse(x, y, 14, 17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d9b892'; ctx.beginPath(); ctx.arc(x, y - 16, 8, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#422e25'; ctx.beginPath(); ctx.arc(x, y - 19, 8, Math.PI, Math.PI * 2); ctx.fill();
  const a = p.aim; ctx.strokeStyle = '#e8d19d'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, y - 3); ctx.lineTo(x + Math.cos(a) * 24, y - 3 + Math.sin(a) * 24); ctx.stroke();
  if (p.swing > 0) { ctx.strokeStyle = `rgba(255,232,153,${Math.min(1, p.swing * 5)})`; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(x, y, 49, a - .75, a + .75); ctx.stroke(); }
}

function drawWeather(ctx, s) {
  const kind = s.weather; if (!kind) return;
  ctx.strokeStyle = kind === 'snow' ? '#e5f6ff88' : '#a5c7d888'; ctx.lineWidth = kind === 'snow' ? 2 : 1;
  for (let i = 0; i < (kind === 'snow' ? 48 : 72); i++) {
    const x = (i * 173 + s.time * (kind === 'snow' ? 15 : 95)) % W, y = (i * 97 + s.time * (kind === 'snow' ? 30 : 225)) % H;
    if (kind === 'snow') { ctx.beginPath(); ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2); ctx.fillStyle = '#f0fbff99'; ctx.fill(); }
    else { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 15); ctx.stroke(); }
  }
}

function drawNight(ctx, s) {
  const daylight = (Math.sin(s.dayTime * Math.PI * 2 - Math.PI / 2) + 1) / 2;
  const alpha = (1 - daylight) * .58; if (alpha < .03) return;
  ctx.fillStyle = `rgba(12,19,43,${alpha})`; ctx.fillRect(0, 0, W, H);
  if (daylight < .34) for (const f of s.fireflies) { const x = f.x - s.cam.x, y = f.y - s.cam.y; if (x >= 0 && x < W && y >= 0 && y < H) { ctx.fillStyle = `rgba(220,255,141,${.25 + .65 * Math.abs(Math.sin(s.time * 2 + f.phase))})`; ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill(); } }
}

function drawHUD(ctx, s) {
  panel(ctx, 18, 16, 260, 102); ctx.fillStyle = '#f7e8bf'; ctx.font = 'bold 19px Georgia'; ctx.fillText(`Level ${s.player.level}`, 34, 43);
  bar(ctx, 34, 55, 205, 13, s.player.hp / s.player.maxHp, '#d75f56'); bar(ctx, 34, 76, 205, 10, s.player.stamina / s.player.maxStamina, '#e1c75f');
  ctx.font = '12px system-ui'; ctx.fillStyle = '#f0d9c1'; ctx.fillText(`HP ${Math.ceil(s.player.hp)}/${s.player.maxHp}`, 246, 66); ctx.fillText(`XP ${s.player.xp}/${s.player.nextXp}`, 34, 105);
  panel(ctx, 18, 130, 260, 102); ctx.fillStyle = '#e9d9b7'; ctx.font = '13px system-ui'; ctx.fillText(`✦ ${s.player.gold} gold     ◈ ${s.player.potions} potions`, 32, 153); ctx.fillText(`Herbs ${s.player.herbs} · Pearls ${s.player.pearls}`, 32, 176); ctx.fillText(`Crystals ${s.player.crystals} · Wolves ${s.player.wolves}/6`, 32, 198); ctx.fillText(`Blade: ${s.player.blade ? 'Ember' : 'Traveler'} · ${s.player.mount ? 'Biscuit mounted' : 'Biscuit at stable'}`, 32, 220);
  drawMinimap(ctx, s); drawQuest(ctx, s); drawEdgeHint(ctx, s); drawBiome(ctx, s);
  if (s.toast && s.toast.time > 0) { panel(ctx, 440, 24, 400, 52, .78); ctx.fillStyle = '#ffecb4'; ctx.font = '16px Georgia'; ctx.textAlign = 'center'; ctx.fillText(s.toast.text, 640, 56); ctx.textAlign = 'left'; }
  if (s.paused) { ctx.fillStyle = '#12191e88'; ctx.fillRect(0, 0, W, H); panel(ctx, 480, 310, 320, 155); ctx.textAlign = 'center'; ctx.fillStyle = '#f4ddb0'; ctx.font = 'bold 34px Georgia'; ctx.fillText('Paused', 640, 363); ctx.font = '15px system-ui'; ctx.fillText('P to resume · M map · H help', 640, 407); ctx.textAlign = 'left'; }
}

function bar(ctx, x, y, w, h, v, color) { ctx.fillStyle = '#1a201e'; ctx.fillRect(x, y, w, h); ctx.fillStyle = color; ctx.fillRect(x, y, w * clamp(v, 0, 1), h); }

function drawMinimap(ctx, s) {
  const x = 1070, y = 18, w = 190, h = 142; panel(ctx, x - 8, y - 8, w + 16, h + 16, .86);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.fillStyle = '#567c4a'; ctx.fillRect(x, y, w, h);
  for (const r of REGIONS) { ctx.fillStyle = r.color; ctx.fillRect(x + r.x / WORLD.width * w, y + r.y / WORLD.height * h, r.w / WORLD.width * w, r.h / WORLD.height * h); }
  for (const n of s.world.npcs) { ctx.fillStyle = '#f3d47a'; ctx.fillRect(x + n.x / WORLD.width * w - 1, y + n.y / WORLD.height * h - 1, 3, 3); }
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + s.player.x / WORLD.width * w, y + s.player.y / WORLD.height * h, 3, 0, Math.PI * 2); ctx.fill();
  const q = s.questMarker; if (q) { ctx.fillStyle = '#ff584b'; ctx.beginPath(); ctx.arc(x + q.x / WORLD.width * w, y + q.y / WORLD.height * h, 4, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = '#fff9'; ctx.strokeRect(x + s.cam.x / WORLD.width * w, y + s.cam.y / WORLD.height * h, W / WORLD.width * w, H / WORLD.height * h); ctx.restore();
  ctx.fillStyle = '#f5e9cb'; ctx.font = '11px system-ui'; ctx.fillText('VALE MAP · M', x + 4, y + h + 14);
}

function drawQuest(ctx, s) {
  const q = s.quests[s.questIndex]; panel(ctx, 880, 184, 380, 105, .84); ctx.fillStyle = '#edcf80'; ctx.font = 'bold 15px Georgia'; ctx.fillText(q ? q.title : 'The Vale is at peace', 900, 209);
  ctx.fillStyle = '#f3e8ca'; ctx.font = '13px system-ui'; ctx.fillText(q ? q.hint : 'Explore, help the villagers, and enjoy the Vale.', 900, 235);
  if (q) { const count = s.questCounts[q.id] || 0; ctx.fillText(`${q.item}: ${Math.min(count, q.need)} / ${q.need}`, 900, 261); bar(ctx, 900, 271, 320, 7, count / q.need, '#d8b863'); }
}

function drawEdgeHint(ctx, s) {
  if (!s.questMarker) return; const dx = s.questMarker.x - s.player.x, dy = s.questMarker.y - s.player.y, dist = Math.hypot(dx, dy);
  const sx = s.questMarker.x - s.cam.x, sy = s.questMarker.y - s.cam.y; if (sx >= 38 && sx <= W - 38 && sy >= 38 && sy <= H - 38) return;
  const cx = W / 2, cy = H / 2, scale = Math.min((W / 2 - 55) / Math.abs(dx / dist || .001), (H / 2 - 55) / Math.abs(dy / dist || .001));
  const x = clamp(cx + dx / dist * scale, 35, W - 35), y = clamp(cy + dy / dist * scale, 35, H - 35);
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(dy, dx)); ctx.fillStyle = '#ffdd78'; ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-9, -8); ctx.lineTo(-5, 0); ctx.lineTo(-9, 8); ctx.closePath(); ctx.fill(); ctx.restore();
  panel(ctx, x - 48, y + 12, 96, 28, .8); ctx.fillStyle = '#fff0c7'; ctx.font = '12px system-ui'; ctx.textAlign = 'center'; ctx.fillText(`${Math.round(dist)} m`, x, y + 31); ctx.textAlign = 'left';
}

function drawBiome(ctx, s) {
  if (s.biomeBanner > 0) { ctx.globalAlpha = Math.min(1, s.biomeBanner); panel(ctx, 470, 86, 340, 48, .68); ctx.fillStyle = '#fff1cf'; ctx.font = 'italic 20px Georgia'; ctx.textAlign = 'center'; ctx.fillText(s.region.name, 640, 117); ctx.textAlign = 'left'; ctx.globalAlpha = 1; }
}

function drawFullMap(ctx, s) {
  ctx.fillStyle = '#111b20d9'; ctx.fillRect(0, 0, W, H); panel(ctx, 150, 70, 980, 660, .95); ctx.fillStyle = '#f5e4bd'; ctx.font = 'bold 26px Georgia'; ctx.fillText('The Vale of Emberfall', 188, 115);
  const x = 190, y = 140, w = 900, h = 540; ctx.fillStyle = '#537a4b'; ctx.fillRect(x, y, w, h);
  for (const r of REGIONS) { ctx.fillStyle = r.color; ctx.fillRect(x + r.x / WORLD.width * w, y + r.y / WORLD.height * h, r.w / WORLD.width * w, r.h / WORLD.height * h); ctx.fillStyle = '#f7edcf'; ctx.font = '14px Georgia'; ctx.fillText(r.name, x + r.x / WORLD.width * w + 8, y + r.y / WORLD.height * h + 22); }
  for (const r of s.world.roads) { ctx.strokeStyle = '#d4b97e'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + r.x1 / WORLD.width * w, y + r.y1 / WORLD.height * h); ctx.lineTo(x + r.x2 / WORLD.width * w, y + r.y2 / WORLD.height * h); ctx.stroke(); }
  ctx.fillStyle = '#f7f4dd'; ctx.beginPath(); ctx.arc(x + s.player.x / WORLD.width * w, y + s.player.y / WORLD.height * h, 7, 0, Math.PI * 2); ctx.fill();
  if (s.questMarker) { ctx.fillStyle = '#ff5c50'; ctx.beginPath(); ctx.arc(x + s.questMarker.x / WORLD.width * w, y + s.questMarker.y / WORLD.height * h, 7, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#e5d7b8'; ctx.font = '14px system-ui'; ctx.fillText('You are the pale marker · red marks the current quest · M to close', 190, 710);
}

function drawDialogue(ctx, s) {
  const d = s.dialogue; panel(ctx, 300, 584, 680, 170, .95); ctx.fillStyle = '#f2d182'; ctx.font = 'bold 21px Georgia'; ctx.fillText(d.name, 330, 622);
  ctx.fillStyle = '#f1e9d5'; ctx.font = '16px Georgia'; wrapText(ctx, d.text, 330, 657, 615, 25);
  ctx.fillStyle = '#cbbf9f'; ctx.font = '12px system-ui'; ctx.fillText('E / Enter to continue · Esc to close', 330, 727);
}

function wrapText(ctx, text, x, y, max, lineH) { let line = '', yy = y; for (const word of text.split(' ')) { const test = line ? `${line} ${word}` : word; if (ctx.measureText(test).width > max) { ctx.fillText(line, x, yy); line = word; yy += lineH; } else line = test; } ctx.fillText(line, x, yy); }

function drawOverlay(ctx, s) {
  ctx.fillStyle = '#10191dc9'; ctx.fillRect(0, 0, W, H); ctx.textAlign = 'center';
  if (s.screen === 'title') {
    ctx.fillStyle = '#f4d889'; ctx.font = 'bold 58px Georgia'; ctx.fillText('EMBERFALL VALE', 640, 222); ctx.fillStyle = '#e9ddc0'; ctx.font = 'italic 22px Georgia'; ctx.fillText('A small world with a long memory', 640, 262);
    panel(ctx, 400, 320, 480, 235, .92); ctx.fillStyle = '#f6e9c9'; ctx.font = '17px system-ui'; ctx.fillText('An open world adventure', 640, 363); ctx.font = '14px system-ui'; ctx.fillText('Explore six regions, follow the village quest,', 640, 403); ctx.fillText('and face the Stone Warden beneath the Crown.', 640, 428); ctx.fillText('WASD / arrows move · Mouse aim · Space attack', 640, 466); ctx.fillText('Shift sprint · Q potion · F horse · M map · P pause', 640, 491);
    ctx.fillStyle = '#edcf80'; ctx.font = 'bold 21px Georgia'; ctx.fillText(s.hasSave ? '[ Enter ] Continue   ·   [ N ] New Journey' : '[ Enter ] Begin your journey', 640, 530);
  } else if (s.screen === 'win') { ctx.fillStyle = '#f4d889'; ctx.font = 'bold 48px Georgia'; ctx.fillText('THE VALE IS SAFE', 640, 290); ctx.fillStyle = '#f1e8d1'; ctx.font = '20px Georgia'; ctx.fillText('The Crown shines once more, and dawn returns to Emberfall.', 640, 343); ctx.font = '16px system-ui'; ctx.fillText('Press R to walk the Vale again', 640, 410); }
  else if (s.screen === 'lose') { ctx.fillStyle = '#f2b7a7'; ctx.font = 'bold 46px Georgia'; ctx.fillText('A QUIET MOMENT', 640, 300); ctx.fillStyle = '#eee0c8'; ctx.font = '20px Georgia'; ctx.fillText('The well is warm, and the Vale is waiting.', 640, 350); ctx.font = '16px system-ui'; ctx.fillText('Press Enter to return to Emberfall Well', 640, 410); }
  else if (s.screen === 'help') { panel(ctx, 340, 130, 600, 535, .96); ctx.fillStyle = '#f4d889'; ctx.font = 'bold 30px Georgia'; ctx.fillText('Trail Notes', 640, 185); ctx.fillStyle = '#f1e8d1'; ctx.font = '16px system-ui'; ['WASD / arrows — move · Mouse — aim', 'Space — strike · Shift — sprint / gallop', 'Q — drink a potion · F — mount Biscuit', 'E — speak to nearby folk · M — full map', 'P — pause · R — restart · H — these notes', 'Visit Elder Mira to begin the five part quest.', 'Collect glowing items and watch for wolf packs.', 'Red rings warn of the Stone Warden’s slam.'].forEach((line, i) => ctx.fillText(line, 640, 255 + i * 39)); ctx.fillText('Press H or Esc to return', 640, 615); }
  ctx.textAlign = 'left';
}
