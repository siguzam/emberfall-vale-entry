// Emberfall Vale — game logic: quests, combat, creatures, the Warden.
// Rendering lives in render.js, world data in world.js, sound in audio.js.
import {
  WORLD, PLACES, NPCS, CREATURES, SPAWNS, QUESTS, ITEMS,
  buildScenery, blockedAt, biomeAt, isWater, mulberry, clamp,
  questProgress, xpForLevel, damageFor,
} from "./world.js";
import {
  VIEW, prerenderTerrain, drawScene, drawHUD,
  drawStart, drawPause, drawHelp, drawMap, drawWin, drawDead,
} from "./render.js";
import { initAudio, sfx, ambientTick } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
canvas.width = VIEW.w; canvas.height = VIEW.h;
const statusEl = document.getElementById("status");
const params = new URLSearchParams(location.search);
const SHOT = params.get("shot");
const rng = mulberry(Number(params.get("seed") || 20261224));

const SAVE_KEY = "emberfall-vale-save-v1";
let hasSave = false;
try { hasSave = !!localStorage.getItem(SAVE_KEY); } catch { hasSave = false; }

function freshState() {
  const { decor, pickups } = buildScenery();
  const s = {
    mode: "start", time: 0, playTime: 0, stage: 0, slayCount: 0,
    level: 1, xp: 0, xpNext: xpForLevel(1), gold: 12, potions: 2, kills: 0,
    bag: {}, swordTier: 1, hasSunkey: false, talkedSana: false, talkedFen: false,
    player: {
      x: 2160, y: 2330, hp: 100, maxHp: 100, stamina: 100, face: 1,
      walk: 0, moving: false, attackT: 0, attackCd: 0, hurtT: 0, mounted: false,
    },
    horse: { x: PLACES.stable.x, y: PLACES.stable.y },
    npcs: NPCS.map((n) => ({ ...n, walk: rng() * 6, face: 1, moving: false, tx: n.x, ty: n.y, wait: rng() * 3 })),
    enemies: [], decor, pickups, drops: [], particles: [], floaters: [], projectiles: [],
    dialogue: null, toast: "", toastT: 0, banner: "", bannerT: 0, lastBiome: "village",
    dayT: 0.32, dayness: 1, weather: "clear", weatherT: 40,
    shake: 0, camX: 0, camY: 0, questNpc: "mira", questNpcName: "Elder Mira", questReady: false,
    bossSpawned: false, hasSave,
  };
  spawnCreatures(s);
  return s;
}
function spawnCreatures(s) {
  s.enemies = [];
  for (const [kind, count, cx, cy, rad] of SPAWNS) {
    for (let i = 0; i < count; i++) {
      const a = rng() * 6.283, d = Math.sqrt(rng()) * rad;
      const x = clamp(cx + Math.cos(a) * d, 90, WORLD.w - 90);
      const y = clamp(cy + Math.sin(a) * d * 0.8, 90, WORLD.h - 90);
      if (isWater(x, y) || biomeAt(x, y) === "village") continue;
      if (Math.hypot(x - PLACES.village.x, y - PLACES.village.y) < 920) continue; // village stays safe
      s.enemies.push(makeEnemy(kind, x, y));
    }
  }
}
function makeEnemy(kind, x, y) {
  const def = CREATURES[kind];
  return {
    kind, def, x, y, homeX: x, homeY: y, hp: def.hp, maxHp: def.hp,
    face: 1, ph: rng() * 6.28, hurtT: 0, attackCd: 0, wanderT: rng() * 3,
    tx: x, ty: y, state: "idle", stateT: 0, summoned66: false, summoned33: false, respawnT: 0,
  };
}
let S = freshState();

function toast(text, dur = 3.2) { S.toast = text; S.toastT = dur; }
function floater(x, y, text, color = "#fff7e0", size = 19) {
  S.floaters.push({ x, y, text, color, size, life: 1.15 });
}
function burst(x, y, color, n = 12, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = rng() * 6.283, v = speed * (0.35 + rng() * 0.85);
    S.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      r: 2.5 + rng() * 3.5, color, life: 0.55 + rng() * 0.4, maxLife: 0.95,
    });
  }
}
function announce(text) { statusEl.textContent = text; }

// Quest marker bookkeeping: who wears the ! or ?, derived from the stage.
function refreshQuestMarker() {
  const q = QUESTS[S.stage];
  const prog = questProgress(S);
  S.questReady = prog.done;
  let npcId = q.npc;
  if (q.kind === "gather" && prog.done) npcId = q.npc;
  if (q.kind === "gather" && !prog.done && (S.stage === 2 && !S.talkedSana)) npcId = "sana";
  if (q.kind === "gather" && !prog.done && (S.stage === 4 && !S.talkedFen)) npcId = "fen";
  if (q.kind === "gather" && !prog.done && S.stage === 1) npcId = null;
  if (q.kind === "slay" && !prog.done) npcId = null;
  S.questNpc = npcId;
  const npc = S.npcs.find((n) => n.id === npcId);
  S.questNpcName = npc ? npc.name : "the village";
}
function save() {
  if (SHOT) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      stage: S.stage, slayCount: S.slayCount, level: S.level, xp: S.xp,
      gold: S.gold, potions: S.potions, kills: S.kills, bag: S.bag,
      swordTier: S.swordTier, hasSunkey: S.hasSunkey,
      talkedSana: S.talkedSana, talkedFen: S.talkedFen,
      px: S.player.x, py: S.player.y, hp: S.player.hp, maxHp: S.player.maxHp,
      playTime: S.playTime,
      taken: S.pickups.map((p) => p.taken),
    }));
    S.hasSave = true;
  } catch { /* private mode: play on without saving */ }
}
function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const d = JSON.parse(raw);
    Object.assign(S, {
      stage: d.stage, slayCount: d.slayCount, level: d.level, xp: d.xp,
      xpNext: xpForLevel(d.level), gold: d.gold, potions: d.potions,
      kills: d.kills, bag: d.bag || {}, swordTier: d.swordTier,
      hasSunkey: d.hasSunkey, talkedSana: d.talkedSana, talkedFen: d.talkedFen,
      playTime: d.playTime || 0,
    });
    S.player.x = d.px; S.player.y = d.py;
    S.player.hp = d.hp; S.player.maxHp = d.maxHp;
    if (Array.isArray(d.taken)) d.taken.forEach((t, i) => { if (S.pickups[i]) S.pickups[i].taken = !!t; });
    if (S.stage >= 5) spawnBoss();
    refreshQuestMarker();
    return true;
  } catch { return false; }
}
function spawnBoss() {
  if (S.bossSpawned) return;
  S.bossSpawned = true;
  S.enemies.push(makeEnemy("warden", PLACES.ruin.x, PLACES.ruin.y - 60));
}
function gainXp(amount) {
  S.xp += amount;
  while (S.xp >= S.xpNext) {
    S.xp -= S.xpNext; S.level++; S.xpNext = xpForLevel(S.level);
    S.player.maxHp += 14; S.player.hp = Math.min(S.player.maxHp, S.player.hp + 40);
    toast(`Level ${S.level}! Max health and sword damage grow.`);
    floater(S.player.x, S.player.y - 110, `LEVEL ${S.level}`, "#7ab8e8", 27);
    burst(S.player.x, S.player.y - 50, "#7ab8e8", 26, 170);
    sfx.levelup();
  }
}
function completeStage(rewardText) {
  S.stage++;
  const q = QUESTS[S.stage];
  toast(`Quest complete! ${rewardText}`, 4.2);
  sfx.quest();
  burst(S.player.x, S.player.y - 60, "#ffd94d", 30, 190);
  if (S.stage === 5) { spawnBoss(); toast("The Stone Warden wakes in the southern ruins…", 4.5); sfx.roar(); }
  announce(`Quest complete. Next: ${q.objective}`);
  refreshQuestMarker();
  save();
}

// ---- dialogue: the story spine, one short scene per quest beat ----
function talkTo(npc) {
  const prog = questProgress(S);
  const lines = dialogueFor(npc, prog);
  S.dialogue = { name: `${npc.name} · ${npc.role}`, hue: npc.hue, lines, idx: 0, npcId: npc.id };
  sfx.talk();
}
function dialogueFor(npc, prog) {
  const id = npc.id;
  if (id === "mira" && S.stage === 0) return [
    "Ah, a traveller with a sword and kind eyes. Emberfall needs both.",
    "Last winter the Stone Warden rose in the southern ruins and stole our Sunken Crown. The vale has dimmed ever since.",
    "Five labours will light your road. First: Sunherbs from Whisperwood, west of here. Five golden blooms — mind the wolves.",
  ];
  if (id === "mira" && S.stage === 1 && prog.done) return [
    "Sunherbs! Still warm from the wood. You have the valley's thanks, hero.",
    "Next, Sana at Mirrorlake, east along the shore road. She guards the Moonpearls — and she trusts no one quickly.",
    "Take this potion. The road is longer than it looks.",
  ];
  if (id === "sana" && S.stage === 2 && !S.talkedSana) return [
    "Stop right there. Mira sent you? Hmm. You smell of sunherbs, so maybe.",
    "Moonpearls wash up in the shallows of Mirrorlake. Gather three — the slimes like them too, so keep that sword loose.",
    "Bring them back and I will tell you what the Warden fears.",
  ];
  if (id === "sana" && S.stage === 2 && prog.done) return [
    "Three Moonpearls, and not a scratch on them. Fine. Listen well:",
    "The Warden's chest-core flares before he slams. When the red ring closes — move. And his crown is only stone; your heart is not.",
    "Bram the smith, back in the village, owes me a favour. He will want the wolves thinned before he reforges anything.",
  ];
  if (id === "bram" && S.stage === 3 && !prog.done) return [
    "Sana sent you? Then you are tougher than you look. Wolves have the tree line west and south of here.",
    "Defeat six Whisper Wolves and I will reforge your blade with ember-iron. It will bite stone, I promise you that.",
  ];
  if (id === "bram" && S.stage === 3 && prog.done) return [
    "Six wolves! The shepherds will sing about you, badly. Hold still…",
    "There. The Ember Blade. Now climb north to Old Fen in the Frostmere Peaks — he keeps the Sunkey, and he is… particular.",
  ];
  if (id === "fen" && S.stage === 4 && !S.talkedFen) return [
    "Hmph. Boots, sword, ember-glow. Bram's work. The Sunkey is not a toy, child.",
    "Bring me four Frost Crystals from these peaks — the wraiths nest among them — and I will judge your hands steady enough.",
  ];
  if (id === "fen" && S.stage === 4 && prog.done) return [
    "Four crystals, clear as bells. Steady hands indeed. Take the Sunkey.",
    "South-east, past the Suncracked Waste, the Ruins of the Sunken Crown. Ring the pillars with your courage and the Warden will come.",
    "When he falls, the vale wakes. Come back and tell an old man how the light looked.",
  ];
  const ambient = {
    mira: ["The gold marker always knows the road, dear. Follow it.", "Rest at the inn when the night feels long."],
    bram: ["A sharp sword and a full belly. That is the whole secret.", "Biscuit the horse is faster than any of us. F, at the stable."],
    sana: ["Mirrorlake keeps what the sky drops. Pearls, mostly.", "Slimes bounce. Aim where they land."],
    fen: ["Snow remembers every footprint. Walk like you mean it.", "The wraiths fear a steady hand. And fire. Mostly fire."],
    pip: ["I saw a wolf as big as a house! Well… a small house. A shed!", "When I grow up I will ride Biscuit to the ruins!"],
    rosa: ["Fresh rolls at dawn, hero. On the house, if the crown comes back.", "Mira pretends she is not worried. She is worried."],
    tam: ["Biscuit likes you. Press F and hold on — Shift to gallop.", "Mind the scorpions in the waste. Nasty tails."],
  };
  return ambient[id] || ["Safe roads, traveller."];
}
function advanceDialogue() {
  const d = S.dialogue;
  if (!d) return;
  if (d.idx < d.lines.length - 1) { d.idx++; sfx.talk(); return; }
  S.dialogue = null;
  const prog = questProgress(S);
  // Quest beats resolve when the conversation ends.
  if (d.npcId === "mira" && S.stage === 0) completeStage("Gather 5 Sunherbs in Whisperwood.");
  else if (d.npcId === "mira" && S.stage === 1 && prog.done) {
    S.bag.sunherb -= 5; S.potions++; gainXp(40);
    completeStage("Sana waits at Mirrorlake, east.");
  } else if (d.npcId === "sana" && S.stage === 2 && !S.talkedSana) {
    S.talkedSana = true; toast("Gather 3 Moonpearls in the Mirrorlake shallows."); refreshQuestMarker(); save();
  } else if (d.npcId === "sana" && S.stage === 2 && prog.done) {
    S.bag.moonpearl -= 3; gainXp(55); S.gold += 25;
    completeStage("Bram the smith needs the wolves thinned.");
  } else if (d.npcId === "bram" && S.stage === 3 && prog.done) {
    S.swordTier = 2; gainXp(70);
    completeStage("Ember Blade forged! Climb to Old Fen, north.");
  } else if (d.npcId === "fen" && S.stage === 4 && !S.talkedFen) {
    S.talkedFen = true; toast("Gather 4 Frost Crystals in Frostmere."); refreshQuestMarker(); save();
  } else if (d.npcId === "fen" && S.stage === 4 && prog.done) {
    S.bag.frostcrystal -= 4; S.hasSunkey = true; gainXp(90); S.potions += 2;
    completeStage("Sunkey in hand. The ruins lie south-east.");
  }
}

// ---- input ----
const keys = new Set();
let mouse = { x: VIEW.w / 2, y: VIEW.h / 2, down: false };
addEventListener("keydown", (ev) => {
  const k = ev.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) ev.preventDefault();
  if (ev.repeat) return;
  keys.add(k);
  initAudio();
  handleKey(k);
});
addEventListener("keyup", (ev) => keys.delete(ev.key.toLowerCase()));
canvas.addEventListener("pointermove", (ev) => {
  const r = canvas.getBoundingClientRect();
  mouse.x = (ev.clientX - r.left) / r.width * VIEW.w;
  mouse.y = (ev.clientY - r.top) / r.height * VIEW.h;
});
canvas.addEventListener("pointerdown", (ev) => {
  initAudio();
  const r = canvas.getBoundingClientRect();
  mouse.x = (ev.clientX - r.left) / r.width * VIEW.w;
  mouse.y = (ev.clientY - r.top) / r.height * VIEW.h;
  mouse.down = true;
  if (S.mode === "start") { startGame(); return; }
  if (S.dialogue) { advanceDialogue(); return; }
  if (S.mode === "play") attack();
});
addEventListener("pointerup", () => { mouse.down = false; });

function startGame() {
  if (S.mode !== "start") return;
  if (S.hasSave && load()) toast("Quest resumed. The gold marker knows the road.");
  S.mode = "play";
  announce(QUESTS[S.stage].objective);
}
function restart() {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
  hasSave = false;
  S = freshState(); S.mode = "play"; S.hasSave = false;
  refreshQuestMarker();
  toast("A new quest begins in Emberfall Village.");
}
function handleKey(k) {
  if (S.mode === "start") {
    if (k === "enter" || k === " ") startGame();
    else if (k === "n") { restart(); }
    return;
  }
  if (S.mode === "win") {
    if (k === "enter") { S.mode = "play"; toast("Free roam: the vale is yours."); }
    else if (k === "r") restart();
    return;
  }
  if (S.mode === "dead") {
    if (k === "enter" || k === " ") {
      S.player.x = 2160; S.player.y = 2330; S.player.hp = S.player.maxHp;
      S.player.mounted = false; S.mode = "play";
      toast("You wake at the village well.");
    }
    return;
  }
  if (k === "p" || k === "escape") {
    if (S.mode === "map" || S.mode === "help") S.mode = "play";
    else S.mode = S.mode === "pause" ? "play" : "pause";
    return;
  }
  if (S.mode === "pause") { if (k === "r") restart(); return; }
  if (k === "m") { S.mode = S.mode === "map" ? "play" : "map"; return; }
  if (k === "h") { S.mode = S.mode === "help" ? "play" : "help"; return; }
  if (S.mode !== "play") return;
  if (S.dialogue && (k === "e" || k === "enter" || k === " ")) { advanceDialogue(); return; }
  if (k === "r") restart();
  else if (k === " " || k === "j") attack();
  else if (k === "e") interact();
  else if (k === "f") toggleMount();
  else if (k === "q") drinkPotion();
}
function nearestNpc(maxD = 110) {
  let best = null, bd = maxD;
  for (const n of S.npcs) {
    const d = Math.hypot(n.x - S.player.x, n.y - S.player.y);
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}
function interact() {
  const npc = nearestNpc();
  if (npc) { npc.face = S.player.x < npc.x ? -1 : 1; talkTo(npc); return; }
  toast("No one to talk to here. Follow the gold marker.");
}
function toggleMount() {
  const p = S.player;
  if (p.mounted) {
    p.mounted = false;
    S.horse = { x: p.x + 60, y: p.y + 10 };
    toast("You hop down. Biscuit grazes nearby.");
    return;
  }
  if (Math.hypot(S.horse.x - p.x, S.horse.y - p.y) < 150) {
    p.mounted = true; sfx.neigh();
    toast("Riding Biscuit! Shift to gallop, F to dismount.");
  } else toast("Biscuit waits at the village stable (south-east of the plaza).");
}
function drinkPotion() {
  const p = S.player;
  if (S.potions <= 0) { toast("No potions left — creatures drop them."); return; }
  if (p.hp >= p.maxHp) { toast("Health is already full."); return; }
  S.potions--;
  p.hp = Math.min(p.maxHp, p.hp + 45);
  floater(p.x, p.y - 100, "+45 ♥", "#7ee08a", 22);
  burst(p.x, p.y - 50, "#e84a6f", 14, 110);
  sfx.pickup(); save();
}
function attack() {
  const p = S.player;
  if (S.mode !== "play" || S.dialogue || p.attackCd > 0) return;
  p.attackT = 0.22; p.attackCd = 0.34;
  sfx.swing();
  const reach = p.mounted ? 118 : 96;
  const dmg = damageFor(S.level, S.swordTier);
  let hitAny = false;
  for (const e of S.enemies) {
    if (e.hp <= 0) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d > reach + e.def.r) continue;
    const angTo = Math.atan2(e.y - p.y, e.x - p.x);
    const aim = Math.atan2((mouse.y + S.camY) - p.y, (mouse.x + S.camX) - p.x);
    let diff = Math.abs(angTo - aim);
    if (diff > Math.PI) diff = 2 * Math.PI - diff;
    if (diff > 1.85 && d > 46) continue;
    hitAny = true;
    hurtEnemy(e, dmg + Math.floor(rng() * 6), angTo);
  }
  if (hitAny) sfx.hit();
}
function hurtEnemy(e, dmg, ang) {
  e.hp -= dmg; e.hurtT = 0.16;
  floater(e.x, e.y - (e.kind === "warden" ? 230 : 92), String(dmg), "#ffd94d", e.kind === "warden" ? 26 : 20);
  burst(e.x, e.y - 44, e.def.color, 8, 120);
  if (e.kind !== "warden") {
    e.x += Math.cos(ang) * 26; e.y += Math.sin(ang) * 26;
  }
  if (e.hp > 0) return;
  S.kills++;
  gainXp(e.def.xp);
  const gold = e.def.gold[0] + Math.floor(rng() * (e.def.gold[1] - e.def.gold[0] + 1));
  S.gold += gold;
  floater(e.x, e.y - 118, `+${gold} gold`, "#ffd94d", 17);
  burst(e.x, e.y - 40, "#ffffff", 22, 180);
  if (e.kind === "wolf" && S.stage === 3) {
    S.slayCount++;
    toast(`Whisper Wolves defeated ${Math.min(S.slayCount, 6)}/6`);
    refreshQuestMarker();
  }
  const dropRoll = rng();
  if (dropRoll < 0.3) S.drops.push({ kind: "heart", x: e.x, y: e.y, ph: rng() * 6 });
  else if (dropRoll < 0.42) S.drops.push({ kind: "potion", x: e.x, y: e.y, ph: rng() * 6 });
  if (e.kind === "warden") {
    S.stage = 6; S.mode = "win"; S.shake = 16;
    burst(e.x, e.y - 90, "#ffd94d", 70, 320);
    burst(e.x, e.y - 90, "#ff9a3d", 50, 240);
    sfx.slam(); sfx.win();
    announce("The Stone Warden has fallen. The crown is yours.");
    refreshQuestMarker(); save();
    return;
  }
  e.respawnT = 26;
  save();
}
function hurtPlayer(dmg, fromX, fromY) {
  const p = S.player;
  if (p.hurtT > 0 || S.mode !== "play") return;
  p.hp -= dmg; p.hurtT = 0.55; S.shake = Math.max(S.shake, 7);
  floater(p.x, p.y - 108, `-${dmg}`, "#ff7a6a", 21);
  burst(p.x, p.y - 50, "#e84a6f", 10, 130);
  const ang = Math.atan2(p.y - fromY, p.x - fromX);
  p.x += Math.cos(ang) * 30; p.y += Math.sin(ang) * 30;
  sfx.hurt();
  if (p.hp <= 0) {
    p.hp = 0; S.mode = "dead"; S.dialogue = null;
    announce("You have fallen. Press Enter to wake at the village well.");
  }
}

// ---- simulation ----
function update(dt) {
  S.time += dt;
  if (S.toastT > 0) S.toastT -= dt;
  if (S.bannerT > 0) S.bannerT -= dt;
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 26);
  // Day cycle: 4 minutes dawn to dawn, starting mid-morning.
  S.dayT = (S.dayT + dt / 240) % 1;
  S.dayness = clamp(Math.sin(S.dayT * Math.PI * 2 - 0.6) * 1.35 + 0.42, 0.06, 1);
  S.weatherT -= dt;
  if (S.weatherT <= 0) {
    S.weatherT = 34 + rng() * 40;
    const b = biomeAt(S.player.x, S.player.y);
    S.weather = b === "snow" ? "snow" : rng() < 0.34 ? "rain" : "clear";
  }
  if (biomeAt(S.player.x, S.player.y) === "snow") S.weather = "snow";
  else if (S.weather === "snow") S.weather = "clear";
  ambientTick(dt, S.dayness);
  updateParticles(dt);
  if (S.mode !== "play") return;
  S.playTime += dt;
  const p = S.player;
  p.attackCd = Math.max(0, p.attackCd - dt);
  p.attackT = Math.max(0, p.attackT - dt);
  p.hurtT = Math.max(0, p.hurtT - dt);
  if (mouse.down && !S.dialogue) attack();

  // Movement.
  let mx = 0, my = 0;
  if (keys.has("a") || keys.has("arrowleft")) mx -= 1;
  if (keys.has("d") || keys.has("arrowright")) mx += 1;
  if (keys.has("w") || keys.has("arrowup")) my -= 1;
  if (keys.has("s") || keys.has("arrowdown")) my += 1;
  const len = Math.hypot(mx, my) || 1;
  const sprinting = (keys.has("shift")) && p.stamina > 1 && (mx || my);
  if (sprinting) p.stamina = Math.max(0, p.stamina - dt * 30);
  else p.stamina = Math.min(100, p.stamina + dt * 20);
  let speed = p.mounted ? 430 : 252;
  if (sprinting) speed *= p.mounted ? 1.45 : 1.55;
  if (!p.mounted && isWater(p.x, p.y)) speed *= 0.52;
  p.moving = !!(mx || my) && !S.dialogue;
  if (p.moving) {
    const vx = (mx / len) * speed * dt, vy = (my / len) * speed * dt;
    if (!blockedAt(S.decor, p.x + vx, p.y, p.mounted ? 22 : 15)) p.x += vx;
    if (!blockedAt(S.decor, p.x, p.y + vy, p.mounted ? 22 : 15)) p.y += vy;
    p.x = clamp(p.x, 46, WORLD.w - 46); p.y = clamp(p.y, 60, WORLD.h - 40);
    if (mx) p.face = mx > 0 ? 1 : -1;
    p.walk += dt * (p.mounted ? 13 : 11);
    if (isWater(p.x, p.y) && rng() < dt * 3) { burst(p.x, p.y, "#bfe4f7", 4, 70); sfx.splash(); }
    if (p.mounted && rng() < dt * 9) burst(p.x - p.face * 44, p.y, "#cbb28a", 1, 40);
  }
  // Biome banner.
  const b = biomeAt(p.x, p.y);
  if (b !== S.lastBiome) {
    S.lastBiome = b;
    const names = {
      village: "✦ Emberfall Village", forest: "✦ Whisperwood", lake: "✦ Mirrorlake",
      shore: "✦ Mirrorlake Shore", snow: "✦ Frostmere Peaks", desert: "✦ Suncracked Waste",
      meadow: "✦ Emberfall Meadows",
    };
    S.banner = names[b]; S.bannerT = 2.4;
  }
  // NPC wander.
  for (const n of S.npcs) {
    n.moving = false;
    if (!n.wander) continue;
    n.wait -= dt;
    const d = Math.hypot(n.tx - n.x, n.ty - n.y);
    if (d < 8) {
      if (n.wait <= 0) {
        n.wait = 2 + rng() * 4;
        const a = rng() * 6.283, dd = rng() * n.wander;
        n.tx = n.home[0] + Math.cos(a) * dd; n.ty = n.home[1] + Math.sin(a) * dd * 0.7;
      }
    } else {
      const vx = (n.tx - n.x) / d * 62 * dt, vy = (n.ty - n.y) / d * 62 * dt;
      if (!blockedAt(S.decor, n.x + vx, n.y + vy, 13)) { n.x += vx; n.y += vy; }
      else { n.tx = n.x; n.ty = n.y; }
      n.face = vx >= 0 ? 1 : -1; n.walk += dt * 9; n.moving = true;
    }
  }
  updateEnemies(dt);
  updatePickups(dt);
  updateProjectiles(dt);
}
function updateParticles(dt) {
  for (const pt of S.particles) {
    pt.life -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 260 * dt;
  }
  S.particles = S.particles.filter((pt) => pt.life > 0);
  for (const ft of S.floaters) { ft.life -= dt; ft.y -= dt * 44; }
  S.floaters = S.floaters.filter((ft) => ft.life > 0);
}
function updatePickups() {
  const p = S.player;
  for (const pk of S.pickups) {
    if (pk.taken) continue;
    if (Math.hypot(pk.x - p.x, pk.y - p.y) > 52) continue;
    pk.taken = true;
    S.bag[pk.item] = (S.bag[pk.item] || 0) + 1;
    const prog = questProgress(S);
    floater(pk.x, pk.y - 60, `${ITEMS[pk.item].glyph} ${ITEMS[pk.item].name}`, ITEMS[pk.item].color, 20);
    burst(pk.x, pk.y - 26, ITEMS[pk.item].color, 16, 130);
    sfx.pickup();
    if (prog.text) toast(prog.done ? `${prog.text} — return to ${S.questNpcName}!` : prog.text);
    refreshQuestMarker(); save();
  }
  for (const d of S.drops) {
    if (Math.hypot(d.x - p.x, d.y - p.y) > 54) continue;
    d.gone = true;
    if (d.kind === "heart") {
      p.hp = Math.min(p.maxHp, p.hp + 26);
      floater(p.x, p.y - 104, "+26 ♥", "#7ee08a", 20);
    } else {
      S.potions++;
      floater(p.x, p.y - 104, "+1 Potion [Q]", "#ff9ab5", 18);
    }
    sfx.pickup();
  }
  S.drops = S.drops.filter((d) => !d.gone);
}
function updateProjectiles(dt) {
  const p = S.player;
  for (const pr of S.projectiles) {
    pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.life -= dt;
    if (Math.hypot(pr.x - p.x, pr.y - (p.y - 44)) < 34) {
      pr.life = 0; hurtPlayer(pr.dmg, pr.x - pr.vx, pr.y - pr.vy);
    }
  }
  S.projectiles = S.projectiles.filter((pr) => pr.life > 0);
}
function updateEnemies(dt) {
  const p = S.player;
  for (const e of S.enemies) {
    e.hurtT = Math.max(0, e.hurtT - dt);
    e.attackCd = Math.max(0, e.attackCd - dt);
    if (e.hp <= 0) {
      if (e.kind !== "warden" && e.respawnT > 0) {
        e.respawnT -= dt;
        if (e.respawnT <= 0) { e.hp = e.maxHp; e.x = e.homeX; e.y = e.homeY; }
      }
      continue;
    }
    const d = Math.hypot(p.x - e.x, p.y - e.y);
    if (e.kind === "warden") { updateBoss(e, dt, d); continue; }
    if (d > 1150) continue; // asleep until the hero is near: keeps the vale cheap
    let tx, ty, spd = e.def.speed;
    if (d < e.def.aggro && !S.dialogue) {
      // Wolves circle before lunging; everything else charges.
      if (e.kind === "wolf" && d > 120) {
        const a = Math.atan2(p.y - e.y, p.x - e.x) + Math.sin(S.time * 1.7 + e.ph) * 0.55;
        tx = e.x + Math.cos(a) * 200; ty = e.y + Math.sin(a) * 200; spd *= 1.12;
      } else { tx = p.x; ty = p.y; }
      if (d < e.def.r + 40 && e.attackCd <= 0) {
        e.attackCd = 0.95;
        hurtPlayer(e.def.dmg, e.x, e.y);
      }
    } else {
      e.wanderT -= dt;
      if (e.wanderT <= 0) {
        e.wanderT = 2.4 + rng() * 3;
        const a = rng() * 6.283;
        e.tx = e.homeX + Math.cos(a) * 190; e.ty = e.homeY + Math.sin(a) * 150;
      }
      tx = e.tx; ty = e.ty; spd *= 0.36;
    }
    const dd = Math.hypot(tx - e.x, ty - e.y);
    if (dd > 12) {
      const vx = (tx - e.x) / dd * spd * dt, vy = (ty - e.y) / dd * spd * dt;
      if (e.kind === "wraith" || !blockedAt(S.decor, e.x + vx, e.y + vy, 13)) { e.x += vx; e.y += vy; }
      e.face = vx >= 0 ? 1 : -1;
    }
  }
}
function updateBoss(e, dt, d) {
  const p = S.player;
  if (S.stage < 5 || d > 1050) { e.state = "idle"; return; }
  e.stateT -= dt;
  // Summon skeletons at two health thresholds.
  for (const [frac, flag] of [[0.66, "summoned66"], [0.33, "summoned33"]]) {
    if (!e[flag] && e.hp < e.maxHp * frac) {
      e[flag] = true; sfx.roar(); S.shake = Math.max(S.shake, 10);
      toast("The Warden calls the Crown Skeletons!");
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * 6.283 + rng();
        S.enemies.push(makeEnemy("skeleton", e.x + Math.cos(a) * 210, e.y + Math.sin(a) * 160));
        burst(e.x + Math.cos(a) * 210, e.y + Math.sin(a) * 160 - 40, "#e3ddc8", 16, 140);
      }
    }
  }
  if (e.state === "telegraph") {
    if (e.stateT <= 0) {
      e.state = "recover"; e.stateT = 1.15; S.shake = 15; sfx.slam();
      burst(e.x, e.y, "#cbb28a", 4, 60);
      burst(e.x, e.y - 10, "#b8a888", 42, 300);
      burst(e.x, e.y - 10, "#8a7f6a", 30, 210);
      if (Math.hypot(p.x - e.x, (p.y - e.y) * 1.45) < 205) hurtPlayer(26, e.x, e.y);
    }
    return;
  }
  if (e.state === "recover") {
    if (e.stateT <= 0) { e.state = "chase"; e.stateT = 1.6 + rng(); }
    return;
  }
  // Chase, then choose: slam up close, shard volley at range.
  const enraged = e.hp < e.maxHp * 0.3;
  const spd = e.def.speed * (enraged ? 1.4 : 1);
  if (d > 120) {
    e.x += (p.x - e.x) / d * spd * dt;
    e.y += (p.y - e.y) / d * spd * dt;
    e.face = p.x >= e.x ? 1 : -1;
  }
  if (e.stateT <= 0 && !S.dialogue) {
    if (d < 250) {
      e.state = "telegraph"; e.stateT = enraged ? 0.62 : 0.85;
      sfx.roar();
    } else if (d < 720) {
      e.stateT = enraged ? 1.7 : 2.5;
      const base = Math.atan2((p.y - 44) - (e.y - 90), p.x - e.x);
      for (const off of [-0.22, 0, 0.22]) {
        S.projectiles.push({
          x: e.x, y: e.y - 90,
          vx: Math.cos(base + off) * 330, vy: Math.sin(base + off) * 330,
          dmg: 13, life: 2.6,
        });
      }
      sfx.swing();
    } else e.stateT = 0.5;
  }
  if (d < 96 && e.attackCd <= 0) {
    e.attackCd = 1.1;
    hurtPlayer(e.def.dmg, e.x, e.y);
  }
}

// ---- screenshot staging: real state, posed for the dossier ----
function stageShot(name) {
  S.mode = "play";
  if (name === "cover") {
    S.mode = "start"; S.player.x = 2160; S.player.y = 2280; S.dayT = 0.3;
  } else if (name === "quest") {
    S.stage = 1; S.bag.sunherb = 3; S.level = 3; S.xp = 42; S.xpNext = xpForLevel(3);
    S.player.x = 830; S.player.y = 1890; S.player.face = -1; S.player.attackT = 0.12;
    S.dayT = 0.34; S.gold = 86; S.potions = 3;
    const wolves = S.enemies.filter((e) => e.kind === "wolf").slice(0, 3);
    wolves.forEach((w, i) => { w.x = 660 + i * 110; w.y = 1780 + (i % 2) * 170; w.face = 1; });
    const slime = S.enemies.find((e) => e.kind === "slime");
    if (slime) { slime.x = 900; slime.y = 1900; }
    S.pickups.filter((pk) => pk.item === "sunherb").slice(0, 3)
      .forEach((pk, i) => { pk.x = 600 + i * 150; pk.y = 1960 - i * 60; pk.taken = false; });
    toast("Sunherb 3/5 — Whisperwood glows gold");
  } else if (name === "snow") {
    S.stage = 4; S.talkedFen = true; S.bag.frostcrystal = 2; S.level = 5;
    S.xp = 70; S.xpNext = xpForLevel(5); S.swordTier = 2; S.gold = 214; S.potions = 4;
    S.player.x = 2310; S.player.y = 700; S.player.face = 1; S.weather = "snow"; S.dayT = 0.4;
    const wraiths = S.enemies.filter((e) => e.kind === "wraith").slice(0, 3);
    wraiths.forEach((w, i) => { w.x = 2050 + i * 300; w.y = 500 + (i % 2) * 190; });
    S.pickups.filter((pk) => pk.item === "frostcrystal").slice(0, 3)
      .forEach((pk, i) => { pk.x = 2260 + i * 170; pk.y = 760 - i * 40; pk.taken = false; });
    S.banner = ""; S.bannerT = 0;
  } else if (name === "boss") {
    S.stage = 5; S.hasSunkey = true; S.level = 7; S.xp = 120; S.xpNext = xpForLevel(7);
    S.swordTier = 2; S.gold = 342; S.potions = 5; S.player.maxHp = 184; S.player.hp = 151;
    spawnBoss();
    const boss = S.enemies.find((e) => e.kind === "warden");
    boss.x = PLACES.ruin.x + 40; boss.y = PLACES.ruin.y + 135; boss.hp = 472;
    boss.state = "telegraph"; boss.stateT = 0.55;
    S.player.x = PLACES.ruin.x - 170; S.player.y = PLACES.ruin.y + 300; S.player.face = 1;
    S.player.attackT = 0.14;
    const skels = S.enemies.filter((e) => e.kind === "skeleton").slice(0, 3);
    skels.forEach((sk, i) => { sk.x = PLACES.ruin.x - 470 + i * 450; sk.y = PLACES.ruin.y + 235 + (i % 2) * 85; });
    S.dayT = 0.52; // dusk over the ruins
    toast("The Warden's core flares — MOVE!");
  } else if (name === "win") {
    S.stage = 6; S.level = 8; S.gold = 522; S.kills = 47; S.playTime = 612;
    S.player.x = PLACES.ruin.x; S.player.y = PLACES.ruin.y + 60; S.mode = "win"; S.dayT = 0.36;
  }
  S.dayness = clamp(Math.sin(S.dayT * Math.PI * 2 - 0.6) * 1.35 + 0.42, 0.06, 1);
  refreshQuestMarker();
}

prerenderTerrain();
refreshQuestMarker();
if (SHOT) stageShot(SHOT);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (SHOT) S.time += dt; // posed dossier state: animate, never simulate
  else update(dt);
  drawScene(ctx, S);
  if (S.mode === "start") drawStart(ctx, S);
  else {
    drawHUD(ctx, S);
    if (S.mode === "pause") drawPause(ctx, S);
    else if (S.mode === "help") drawHelp(ctx);
    else if (S.mode === "map") drawMap(ctx, S);
    else if (S.mode === "win") drawWin(ctx, S);
    else if (S.mode === "dead") drawDead(ctx, S);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
