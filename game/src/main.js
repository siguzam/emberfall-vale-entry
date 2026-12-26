import { generateWorld, makeEnemy, regionAt, QUESTS, WORLD } from './world.js';
import { drawGame } from './render.js';
import { sound, startMusic } from './audio.js';

const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
const SAVE_KEY = 'emberfall-vale-save-v1';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const rand = (min, max) => min + Math.random() * (max - min);

function newPlayer() {
  return { x: 2260, y: 1800, hp: 100, maxHp: 100, stamina: 100, maxStamina: 100, level: 1, xp: 0, nextXp: 100, gold: 12, potions: 3, herbs: 0, pearls: 0, crystals: 0, wolves: 0, blade: false, mount: false, aim: 0, swing: 0, attackCd: 0, invuln: 0, facing: 0 };
}

function createState() {
  const world = generateWorld();
  const s = {
    world, player: newPlayer(), screen: 'title', paused: false, mapOpen: false, dialogue: null, quests: QUESTS,
    questIndex: 0, questCounts: { herbs: 0, pearls: 0, wolves: 0, crystals: 0, warden: 0 }, questMarker: { x: 2250, y: 1680 },
    cam: { x: 1620, y: 1400 }, time: 0, dayTime: .28, weather: '', region: regionAt(2260, 1800), biomeBanner: 0,
    toast: { text: '', time: 0 }, fireflies: [], hasSave: !!localStorage.getItem(SAVE_KEY), lastSave: 0, bossSpawned: false, boss: null,
    keys: new Set(), mouse: { x: 640, y: 400 }, interactionLock: false, helpReturn: 'title', winPlayed: false
  };
  for (let i = 0; i < 90; i++) s.fireflies.push({ x: 400 + Math.random() * 4000, y: 400 + Math.random() * 2800, phase: Math.random() * 7 });
  return s;
}

const state = createState();

function saveGame() {
  const p = state.player;
  const data = { x: p.x, y: p.y, hp: p.hp, maxHp: p.maxHp, stamina: p.stamina, level: p.level, xp: p.xp, nextXp: p.nextXp, gold: p.gold, potions: p.potions, herbs: p.herbs, pearls: p.pearls, crystals: p.crystals, wolves: p.wolves, blade: p.blade, questIndex: state.questIndex, questCounts: state.questCounts, bossSpawned: state.bossSpawned, boss: state.boss && { hp: state.boss.hp, maxHp: state.boss.maxHp, x: state.boss.x, y: state.boss.y, enraged: state.boss.enraged } };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); state.hasSave = true; } catch (_) { /* storage may be unavailable */ }
}

function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY); if (!raw) return false;
    const d = JSON.parse(raw); Object.assign(state.player, d); state.questIndex = clamp(d.questIndex || 0, 0, QUESTS.length);
    state.questCounts = { ...state.questCounts, ...(d.questCounts || {}) }; state.bossSpawned = !!d.bossSpawned;
    if (state.bossSpawned && d.boss && d.boss.hp > 0) { state.boss = makeEnemy('warden', 'skeleton', d.boss.x, d.boss.y); Object.assign(state.boss, { type: 'warden', hp: d.boss.hp, maxHp: d.boss.maxHp || 900, color: '#827565', speed: 48, damage: 36, boss: true, alive: true, enraged: !!d.boss.enraged, telegraph: 0, slamCd: 2, volleyCd: 3, summonCd: 0 }); state.world.enemies.push(state.boss); }
    updateQuestMarker(); return true;
  } catch (_) { return false; }
}

function updateQuestMarker() {
  const q = state.quests[state.questIndex]; if (!q) { state.questMarker = null; return; }
  const targets = { herbs: [1150, 1300], pearls: [3500, 1200], wolves: [1100, 1400], crystals: [3970, 2600], warden: [2380, 2890] };
  if (q.id === 'pearls' && state.questCounts.pearls >= q.need) state.questMarker = { x: 2440, y: 1905 };
  else if (q.id === 'wolves' && state.questCounts.wolves >= q.need) state.questMarker = { x: 1970, y: 1780 };
  else if (q.id === 'crystals' && state.questCounts.crystals >= q.need) state.questMarker = { x: 2640, y: 1580 };
  else if (q.id === 'herbs' && state.questCounts.herbs >= q.need) state.questMarker = { x: 2250, y: 1680 };
  else if (q.id === 'warden' && state.questCounts.warden >= 1) state.questMarker = null;
  else if (q.id === 'herbs' && state.questCounts.herbs === 0) state.questMarker = { x: 2250, y: 1680 };
  else state.questMarker = { x: targets[q.id][0], y: targets[q.id][1] };
}

function toast(text) { state.toast.text = text; state.toast.time = 2.5; }
function setScreen(screen) { state.screen = screen; state.paused = false; }

function beginNew() {
  const fresh = createState(); Object.assign(state, fresh); state.screen = 'play'; state.hasSave = true; startMusic(); toast('Welcome to Emberfall Vale'); saveGame();
}

function startContinue() {
  if (!loadGame()) { beginNew(); return; }
  state.screen = 'play'; state.paused = false; startMusic(); toast('Welcome back to the Vale');
}

function restart() {
  try { localStorage.removeItem(SAVE_KEY); } catch (_) { /* ignore */ }
  beginNew();
}

function setDialogue(npc, text) { state.dialogue = { name: npc.name, text, npcId: npc.id, page: 0 }; }

function talk() {
  if (state.dialogue) { advanceDialogue(); return; }
  const npc = state.world.npcs.find(n => dist(n, state.player) < 76); if (!npc) return;
  const q = state.quests[state.questIndex];
  if (!q) { setDialogue(npc, npc.lines[0]); return; }
  if (npc.id === 'mira' && q.id === 'herbs') setDialogue(npc, state.questCounts.herbs >= 5 ? 'Wonderful. These herbs will protect the village. Sana has heard a song beneath Mirrorlake.' : 'The woods are whispering again. Gather five glowing Sunherbs in Whisperwood and bring them to me.');
  else if (npc.id === 'sana' && q.id === 'pearls') setDialogue(npc, state.questCounts.pearls >= 3 ? 'The pearls are bright enough to guide Bram’s blade. Speak with him by the west road.' : 'Three Moonpearls lie near the waterline. They gleam pale blue, even in daylight.');
  else if (npc.id === 'bram' && q.id === 'wolves') setDialogue(npc, state.questCounts.wolves >= 6 ? 'The pack is scattered. Take this Ember Blade, and ask Fen about the north.' : 'Six Whisper Wolves must be stopped. The woods are thickest beyond the western road.');
  else if (npc.id === 'fen' && q.id === 'crystals') setDialogue(npc, state.questCounts.crystals >= 4 ? 'The Sunkey is yours. The Crown Gate waits in the southern ruins.' : 'Frost crystals grow in the high snowfields. Bring me four and I will shape the Sunkey.');
  else if (npc.id === 'stablehand') setDialogue(npc, 'Biscuit is gentle, quick, and fond of apples. Press F when you are close to mount or dismount.');
  else if (npc.id === q.giver.toLowerCase().split(' ')[0]) setDialogue(npc, npc.lines[0]);
  else setDialogue(npc, npc.lines[Math.floor(Math.random() * npc.lines.length)]);
}

function advanceDialogue() {
  if (!state.dialogue) return;
  const d = state.dialogue, q = state.quests[state.questIndex];
  if (q && d.name === q.giver && state.questCounts[q.id] >= q.need) {
    finishQuest(q); state.dialogue = null; return;
  }
  state.dialogue = null;
}

function finishQuest(q) {
  const p = state.player;
  if (q.id === 'herbs') { p.herbs = Math.max(p.herbs, 5); toast('Quest complete · Sana awaits at Mirrorlake'); }
  if (q.id === 'pearls') { p.pearls = Math.max(p.pearls, 3); toast('Quest complete · Bram needs your help'); }
  if (q.id === 'wolves') { p.blade = true; p.maxHp += 15; p.hp = Math.min(p.maxHp, p.hp + 25); toast('Ember Blade forged · Old Fen knows the way north'); }
  if (q.id === 'crystals') { p.crystals = Math.max(p.crystals, 4); toast('Sunkey shaped · seek the southern Crown Gate'); }
  if (q.id === 'warden') { state.questCounts.warden = 1; state.screen = 'win'; if (!state.winPlayed) { sound('win'); state.winPlayed = true; } }
  if (q.next) state.questIndex++;
  updateQuestMarker(); p.gold += 25; gainXp(45); sound('quest'); saveGame();
}

function gainXp(amount) {
  const p = state.player; p.xp += amount;
  while (p.xp >= p.nextXp) { p.xp -= p.nextXp; p.level++; p.nextXp = Math.floor(p.nextXp * 1.32); p.maxHp += 14; p.hp = p.maxHp; p.maxStamina += 8; p.stamina = p.maxStamina; toast(`Level up · Level ${p.level}`); }
}

function collectPickups() {
  const p = state.player, q = state.quests[state.questIndex];
  for (const item of state.world.pickups) if (item.alive && Math.hypot(item.x - p.x, item.y - p.y) < 32) {
    let accepted = false;
    if (item.type === 'sunherb' && state.questIndex === 0 && state.questCounts.herbs < 5) { state.questCounts.herbs++; p.herbs++; accepted = true; }
    if (item.type === 'moonpearl' && state.questIndex === 1 && state.questCounts.pearls < 3) { state.questCounts.pearls++; p.pearls++; accepted = true; }
    if (item.type === 'crystal' && state.questIndex === 3 && state.questCounts.crystals < 4) { state.questCounts.crystals++; p.crystals++; accepted = true; }
    if (item.type === 'heart') { p.hp = Math.min(p.maxHp, p.hp + 24); accepted = true; toast('A little warmth returns'); }
    if (item.type === 'potion') { p.potions++; accepted = true; toast('Potion collected'); }
    if (accepted) { item.alive = false; sound('pickup'); if (['sunherb', 'moonpearl', 'crystal'].includes(item.type)) toast(`${item.type === 'sunherb' ? 'Sunherb' : item.type === 'moonpearl' ? 'Moonpearl' : 'Frost Crystal'} found`); updateQuestMarker(); saveGame(); }
  }
  if (q && q.id === 'warden' && p.x > 2250 && p.x < 2510 && p.y > 2780 && p.y < 2990 && !state.bossSpawned) {
    state.bossSpawned = true; const boss = makeEnemy('warden', 'skeleton', 2380, 2890); Object.assign(boss, { type: 'warden', hp: 900, maxHp: 900, damage: 38, speed: 48, color: '#827565', boss: true, enraged: false, telegraph: 0, slamCd: 2, volleyCd: 4, summonCd: 0, slamRadius: 108, phase66: false, phase33: false }); state.boss = boss; state.world.enemies.push(boss); sound('boss'); toast('The Stone Warden awakens!'); saveGame();
  }
}

function attack() {
  const p = state.player; if (p.attackCd > 0 || state.dialogue || state.mapOpen) return;
  p.attackCd = p.blade ? .32 : .48; p.swing = .2; sound('hit');
  for (const e of state.world.enemies) if (e.alive) {
    const d = Math.hypot(e.x - p.x, e.y - p.y), a = Math.atan2(e.y - p.y, e.x - p.x), diff = Math.atan2(Math.sin(a - p.aim), Math.cos(a - p.aim));
    if (d < (e.type === 'warden' ? 75 : 58) && Math.abs(diff) < .95) {
      const damage = (p.blade ? 34 : 21) + p.level * 3 + Math.floor(rand(0, 8)); e.hp -= damage; e.hit = .18; e.flash = .12; e.x += Math.cos(a) * 12; e.y += Math.sin(a) * 12;
      if (e.hp <= 0) killEnemy(e);
    }
  }
}

function killEnemy(e) {
  e.alive = false; const p = state.player;
  if (e.type === 'warden') { state.questCounts.warden = 1; toast('The Stone Warden falls'); finishQuest(state.quests[state.questIndex]); return; }
  p.gold += Math.floor(rand(2, 9)); gainXp(e.type === 'wolf' ? 18 : 12);
  if (e.type === 'wolf' && state.questIndex === 2 && state.questCounts.wolves < 6) { state.questCounts.wolves++; p.wolves = state.questCounts.wolves; toast(`Whisper Wolf defeated · ${state.questCounts.wolves}/6`); updateQuestMarker(); }
  if (Math.random() < .16) state.world.pickups.push({ id: `drop${state.time}${e.id}`, type: 'heart', x: e.x, y: e.y, alive: true });
  else if (Math.random() < .2) state.world.pickups.push({ id: `drop${state.time}${e.id}`, type: 'potion', x: e.x, y: e.y, alive: true });
  saveGame();
}

function usePotion() {
  const p = state.player; if (p.potions <= 0 || p.hp >= p.maxHp) { toast(p.potions <= 0 ? 'No potions left' : 'Your health is already full'); return; }
  p.potions--; p.hp = Math.min(p.maxHp, p.hp + 42); sound('potion'); toast('Potion restores your strength'); saveGame();
}

function mount() {
  const p = state.player, stable = { x: 2670, y: 1900 };
  if (p.mount) { p.mount = false; toast('Biscuit waits here'); sound('mount'); return; }
  if (Math.hypot(p.x - stable.x, p.y - stable.y) < 115) { p.mount = true; toast('Biscuit is ready to ride'); sound('mount'); }
  else toast('Biscuit is at the village stable');
}

function playerUpdate(dt) {
  const p = state.player;
  const mx = state.mouse.x - 640, my = state.mouse.y - 400; p.aim = Math.atan2(my, mx);
  let dx = (state.keys.has('d') || state.keys.has('arrowright') ? 1 : 0) - (state.keys.has('a') || state.keys.has('arrowleft') ? 1 : 0);
  let dy = (state.keys.has('s') || state.keys.has('arrowdown') ? 1 : 0) - (state.keys.has('w') || state.keys.has('arrowup') ? 1 : 0);
  const len = Math.hypot(dx, dy); if (len) { dx /= len; dy /= len; p.facing = Math.atan2(dy, dx); }
  const sprint = state.keys.has('shift') && p.stamina > 1 && len > 0, speed = (p.mount ? 255 : 152) * (sprint ? 1.65 : 1);
  if (sprint) p.stamina = Math.max(0, p.stamina - dt * 22); else p.stamina = Math.min(p.maxStamina, p.stamina + dt * 14);
  p.x = clamp(p.x + dx * speed * dt, 28, WORLD.width - 28); p.y = clamp(p.y + dy * speed * dt, 28, WORLD.height - 28);
  p.attackCd = Math.max(0, p.attackCd - dt); p.swing = Math.max(0, p.swing - dt); p.invuln = Math.max(0, p.invuln - dt);
  const oldRegion = state.region; state.region = regionAt(p.x, p.y);
  if (state.region.id !== oldRegion.id) { state.biomeBanner = 2.2; toast(state.region.name); }
  state.weather = state.region.kind === 'snow' ? 'snow' : state.region.kind === 'forest' && Math.sin(state.time * .09) > .76 ? 'rain' : '';
  state.biomeBanner = Math.max(0, state.biomeBanner - dt);
  state.cam.x = clamp(p.x - 640, 0, WORLD.width - 1280); state.cam.y = clamp(p.y - 400, 0, WORLD.height - 800);
  collectPickups();
}

function enemyUpdate(dt) {
  const p = state.player;
  for (const e of state.world.enemies) if (e.alive) {
    e.hit = Math.max(0, (e.hit || 0) - dt); e.flash = Math.max(0, (e.flash || 0) - dt); e.attack = Math.max(0, (e.attack || 0) - dt);
    if (e.type === 'warden') { updateBoss(e, dt); continue; }
    const d = Math.hypot(p.x - e.x, p.y - e.y); if (d > 380) continue;
    const a = Math.atan2(p.y - e.y, p.x - e.x); let vx = Math.cos(a), vy = Math.sin(a);
    if (e.type === 'wolf') { const orbitA = a + Math.sin(state.time * 2 + e.orbit) * .7; vx = Math.cos(orbitA); vy = Math.sin(orbitA); }
    if (d > (e.type === 'scorpion' ? 140 : 40)) { e.x += vx * e.speed * dt; e.y += vy * e.speed * dt; }
    if (d < 36 && e.attack <= 0) { damagePlayer(e.damage); e.attack = e.type === 'wolf' ? 1.2 : 1.5; }
  }
}

function updateBoss(e, dt) {
  const p = state.player, d = Math.hypot(p.x - e.x, p.y - e.y), a = Math.atan2(p.y - e.y, p.x - e.x);
  e.slamCd -= dt; e.volleyCd -= dt; e.telegraph = Math.max(0, e.telegraph - dt);
  if (!e.enraged && e.hp < e.maxHp / 3) { e.enraged = true; e.speed = 76; e.damage = 46; toast('The Warden enrages!'); sound('boss'); }
  if (e.hp < e.maxHp * .66 && !e.phase66) { e.phase66 = true; summonSkeletons(e); }
  if (e.hp < e.maxHp * .33 && !e.phase33) { e.phase33 = true; summonSkeletons(e); }
  if (d > 82) { e.x += Math.cos(a) * e.speed * dt; e.y += Math.sin(a) * e.speed * dt; }
  if (e.slamCd <= 0 && d < 260 && e.telegraph <= 0) { e.telegraph = 1.05; e.slamCd = e.enraged ? 2.6 : 3.8; e.slamRadius = e.enraged ? 132 : 108; }
  if (e.telegraph > 0 && e.telegraph < dt + .02) { if (d < e.slamRadius) damagePlayer(e.damage); }
  if (e.volleyCd <= 0) { e.volleyCd = e.enraged ? 2.7 : 4.2; for (let i = -1; i <= 1; i++) { const angle = a + i * .32; state.world.enemies.push(makeEnemy(`shard${state.time}${i}`, 'shard', e.x + Math.cos(angle) * 42, e.y + Math.sin(angle) * 42)); const shard = state.world.enemies[state.world.enemies.length - 1]; shard.vx = Math.cos(angle) * 210; shard.vy = Math.sin(angle) * 210; shard.life = 2.2; } }
  for (const shard of state.world.enemies.filter(v => v.type === 'shard' && v.alive)) {
    shard.x += shard.vx * dt; shard.y += shard.vy * dt; shard.life -= dt; if (shard.life <= 0) shard.alive = false;
    if (Math.hypot(shard.x - p.x, shard.y - p.y) < 23) { damagePlayer(18); shard.alive = false; }
  }
  e.summonCd = (e.summonCd || 0) - dt; if (e.summonCd <= 0 && (e.phase66 || e.phase33)) { summonSkeletons(e); e.summonCd = e.enraged ? 7 : 11; }
  if (d < 55 && e.attack <= 0) { damagePlayer(e.damage); e.attack = 1.5; }
}

function summonSkeletons(boss) {
  for (let i = 0; i < 2; i++) { const a = Math.random() * Math.PI * 2; state.world.enemies.push(makeEnemy(`summon${state.time}${i}`, 'skeleton', boss.x + Math.cos(a) * 95, boss.y + Math.sin(a) * 95)); }
  toast('The Warden calls the fallen');
}

function damagePlayer(amount) {
  const p = state.player; if (p.invuln > 0 || state.screen !== 'play') return;
  p.hp -= amount; p.invuln = .7; sound('hurt'); if (p.hp <= 0) { p.hp = 0; state.screen = 'lose'; state.dialogue = null; }
}

function respawn() {
  const p = state.player; p.x = 2260; p.y = 1800; p.hp = p.maxHp; p.stamina = p.maxStamina; p.invuln = 1; state.screen = 'play'; state.bossSpawned = false; state.boss = null; state.world.enemies = state.world.enemies.filter(e => e.type !== 'warden' && e.type !== 'shard'); toast('You wake beside Emberfall Well'); saveGame();
}

function updateQuestMarkerIfNeeded() { if (!state.questMarker && state.questIndex < QUESTS.length) updateQuestMarker(); }

function update(dt) {
  state.time += dt; state.dayTime = (state.dayTime + dt / 210) % 1;
  if (state.toast.time > 0) state.toast.time -= dt;
  if (state.screen !== 'play' || state.paused) return;
  playerUpdate(dt); enemyUpdate(dt); updateQuestMarkerIfNeeded();
  if (state.time - state.lastSave > 12) { state.lastSave = state.time; saveGame(); }
}

function keyDown(event) {
  const key = event.key.toLowerCase(); if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
  state.keys.add(key); startMusic();
  if (state.screen === 'title') { if (key === 'enter') state.hasSave ? startContinue() : beginNew(); else if (key === 'n') restart(); else if (key === 'h') { state.helpReturn = 'title'; state.screen = 'help'; } return; }
  if (state.screen === 'help') { if (key === 'h' || key === 'escape' || key === 'enter') state.screen = state.helpReturn; return; }
  if (state.screen === 'win') { if (key === 'r') restart(); return; }
  if (state.screen === 'lose') { if (key === 'enter') respawn(); if (key === 'r') restart(); return; }
  if (key === 'r') { restart(); return; }
  if (key === 'h') { state.helpReturn = 'play'; state.screen = 'help'; return; }
  if (key === 'p') { state.paused = !state.paused; return; }
  if (key === 'm') { state.mapOpen = !state.mapOpen; return; }
  if (key === 'escape') { if (state.dialogue) state.dialogue = null; else if (state.mapOpen) state.mapOpen = false; else state.paused = !state.paused; return; }
  if (state.paused || state.mapOpen) return;
  if (key === ' ' && !event.repeat) attack();
  if (key === 'q' && !event.repeat) usePotion();
  if (key === 'f' && !event.repeat) mount();
  if ((key === 'e' || key === 'enter') && !event.repeat) talk();
}

window.addEventListener('keydown', keyDown);
window.addEventListener('keyup', event => state.keys.delete(event.key.toLowerCase()));
canvas.addEventListener('mousemove', event => { const rect = canvas.getBoundingClientRect(); state.mouse.x = (event.clientX - rect.left) / rect.width * 1280; state.mouse.y = (event.clientY - rect.top) / rect.height * 800; });
canvas.addEventListener('mousedown', () => { if (state.screen === 'title') { state.hasSave ? startContinue() : beginNew(); } else if (state.screen === 'play') attack(); });
window.addEventListener('blur', () => { state.keys.clear(); if (state.screen === 'play') state.paused = true; });

let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; update(dt); drawGame(ctx, state); requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
