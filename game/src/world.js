// Emberfall Vale — world data: biomes, places, people, quests, creatures.
// Pure data + pure helpers only, so Node can import this file for logic tests
// exactly the way the browser does. No DOM, no canvas, no network.

export const WORLD = { w: 4800, h: 3600 };
export const TILE = 48;

export function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const lerp = (a, b, t) => a + (b - a) * t;

// Smooth value noise from a hashed lattice; deterministic for every visitor.
function hash2(x, y) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(
    lerp(hash2(xi, yi), hash2(xi + 1, yi), u),
    lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v);
}

export const PLACES = {
  village: { x: 2150, y: 2150, name: "Emberfall Village" },
  forest:  { x: 720,  y: 1750, name: "Whisperwood" },
  lake:    { x: 3620, y: 1180, name: "Mirrorlake" },
  snow:    { x: 2350, y: 420,  name: "Frostmere Peaks" },
  desert:  { x: 3950, y: 2680, name: "Suncracked Waste" },
  ruin:    { x: 4250, y: 3050, name: "Ruins of the Sunken Crown" },
  stable:  { x: 2470, y: 2380, name: "Village Stable" },
};

function inEllipse(x, y, cx, cy, rx, ry) {
  const dx = (x - cx) / rx, dy = (y - cy) / ry;
  return dx * dx + dy * dy < 1;
}
export function isWater(x, y) {
  return inEllipse(x, y, PLACES.lake.x, PLACES.lake.y, 640, 400);
}
export function biomeAt(x, y) {
  const n = noise(x / 420, y / 420) * 260;
  if (isWater(x, y)) return "lake";
  if (y < 640 + n) return "snow";
  if (x > 3250 - n && y > 2050) return "desert";
  if (inEllipse(x, y, PLACES.village.x, PLACES.village.y, 560, 430)) return "village";
  if (x < 1450 + n) return "forest";
  if (inEllipse(x, y, PLACES.lake.x, PLACES.lake.y, 820, 560)) return "shore";
  return "meadow";
}

// Roads the eye can follow from the village to every quest region.
export const ROADS = [
  [[2150, 2150], [1600, 2050], [1050, 1900], [720, 1750]],
  [[2150, 2150], [2750, 1900], [3200, 1550], [3450, 1350]],
  [[2150, 2150], [2250, 1500], [2320, 900], [2350, 520]],
  [[2150, 2150], [2900, 2450], [3600, 2750], [4200, 3000]],
  [[2150, 2150], [2150, 2650], [2600, 3050], [3300, 3200]],
];

export const HOUSES = [
  { x: 1880, y: 1980, w: 190, h: 140, roof: "#a8402f", wall: "#e8d3ac", label: "Elder Mira" },
  { x: 2280, y: 1920, w: 210, h: 150, roof: "#7a4a8c", wall: "#e2cfae", label: "Bram's Forge" },
  { x: 1830, y: 2320, w: 170, h: 130, roof: "#2f6d8f", wall: "#ead9b8", label: "Inn" },
  { x: 2360, y: 2300, w: 180, h: 135, roof: "#3f7d4e", wall: "#e6d2a8", label: "Stable" },
  { x: 2050, y: 1720, w: 160, h: 120, roof: "#b06a2c", wall: "#efdcba", label: "Bakery" },
  { x: 3340, y: 1420, w: 170, h: 125, roof: "#2f6d8f", wall: "#e8d3ac", label: "Sana's Hut" },
  { x: 2260, y: 330,  w: 165, h: 125, roof: "#546a8c", wall: "#dfe6ee", label: "Fen's Cabin" },
];

export const NPCS = [
  { id: "mira", name: "Elder Mira", role: "Village elder", x: 2060, y: 2180, hue: "#c95d8f", home: [2060, 2180] },
  { id: "bram", name: "Bram", role: "Blacksmith", x: 2385, y: 2120, hue: "#8c5a2b", home: [2385, 2120] },
  { id: "sana", name: "Sana", role: "Fisher of Mirrorlake", x: 3380, y: 1580, hue: "#2f8f9d", home: [3380, 1580] },
  { id: "fen",  name: "Old Fen", role: "Hermit of Frostmere", x: 2440, y: 520, hue: "#6d7fa8", home: [2440, 520] },
  { id: "pip",  name: "Pip", role: "Village kid", x: 1980, y: 2400, hue: "#d9a441", home: [1980, 2400], wander: 260 },
  { id: "rosa", name: "Rosa", role: "Baker", x: 2220, y: 1900, hue: "#b04a3a", home: [2220, 1900], wander: 120 },
  { id: "tam",  name: "Tam", role: "Stable hand", x: 2520, y: 2420, hue: "#4e7d3a", home: [2520, 2420], wander: 90 },
];

export const CREATURES = {
  slime:    { name: "Meadow Slime", hp: 26, dmg: 6,  speed: 62,  xp: 12, gold: [2, 6],  r: 20, color: "#58b368", aggro: 260 },
  wolf:     { name: "Whisper Wolf", hp: 44, dmg: 11, speed: 138, xp: 24, gold: [4, 10], r: 22, color: "#7d8590", aggro: 340 },
  scorpion: { name: "Dune Scorpion", hp: 52, dmg: 13, speed: 96, xp: 30, gold: [6, 14], r: 24, color: "#c98a2d", aggro: 320 },
  wraith:   { name: "Frost Wraith", hp: 58, dmg: 14, speed: 104, xp: 38, gold: [8, 18], r: 22, color: "#a8d8ea", aggro: 380 },
  skeleton: { name: "Crown Skeleton", hp: 66, dmg: 15, speed: 92, xp: 42, gold: [9, 20], r: 22, color: "#e3ddc8", aggro: 360 },
  warden:   { name: "The Stone Warden", hp: 780, dmg: 22, speed: 84, xp: 300, gold: [180, 180], r: 54, color: "#8a7f6a", aggro: 9999 },
};

// Where each creature kind lives; counts keep the whole map alive.
export const SPAWNS = [
  ["slime", 10, 2150, 2750, 700], ["slime", 6, 3200, 1750, 420],
  ["wolf", 12, 720, 1750, 620], ["wolf", 5, 1300, 2600, 480],
  ["scorpion", 9, 3950, 2620, 560],
  ["wraith", 9, 2350, 430, 700], ["wraith", 4, 1200, 380, 500],
  ["skeleton", 10, 4250, 3050, 480], ["skeleton", 5, 3600, 3250, 420],
];

// The one road through the game: five linked quests, village to ruin.
// stage: talk -> gather/fight -> return, repeated across the whole map,
// then the Warden. `target` feeds the quest marker and the map.
export const QUESTS = [
  { stage: 0, title: "A Village in Shadow", npc: "mira", kind: "talk",
    objective: "Speak with Elder Mira in Emberfall Village", target: [2060, 2180] },
  { stage: 1, title: "Sunherbs of Whisperwood", npc: "mira", kind: "gather", item: "sunherb", need: 5,
    objective: "Gather Sunherbs in Whisperwood (west)", target: [720, 1750] },
  { stage: 2, title: "Moonpearls of Mirrorlake", npc: "sana", kind: "gather", item: "moonpearl", need: 3,
    objective: "Ask Sana at Mirrorlake, then gather Moonpearls", target: [3380, 1580] },
  { stage: 3, title: "Wolves at the Tree Line", npc: "bram", kind: "slay", creature: "wolf", need: 6,
    objective: "Bram needs the wolves thinned: defeat Whisper Wolves", target: [2385, 2120] },
  { stage: 4, title: "Frost Crystals", npc: "fen", kind: "gather", item: "frostcrystal", need: 4,
    objective: "Climb to Old Fen in Frostmere and gather Frost Crystals", target: [2440, 520] },
  { stage: 5, title: "The Stone Warden", npc: null, kind: "boss",
    objective: "Enter the Ruins of the Sunken Crown and break the Stone Warden", target: [4250, 3050] },
  { stage: 6, title: "Emberfall Restored", npc: null, kind: "done",
    objective: "The vale is safe. Roam free, hero.", target: [2150, 2150] },
];

export const ITEMS = {
  sunherb:      { name: "Sunherb", color: "#ffd94d", glyph: "✿" },
  moonpearl:    { name: "Moonpearl", color: "#cfe8ff", glyph: "●" },
  frostcrystal: { name: "Frost Crystal", color: "#9fe8ff", glyph: "◆" },
  potion:       { name: "Berry Potion", color: "#e84a6f", glyph: "♥" },
  heart:        { name: "Heart", color: "#ff5d73", glyph: "♥" },
};

// Deterministic scatter of scenery + quest pickups for one seed.
export function buildScenery(seed = 20261224) {
  const rng = mulberry(seed);
  const decor = [], pickups = [];
  const put = (kind, x, y, s) => decor.push({ kind, x, y, s: s || (0.8 + rng() * 0.5), ph: rng() * 6.28 });
  for (let i = 0; i < 2600; i++) {
    const x = 60 + rng() * (WORLD.w - 120), y = 60 + rng() * (WORLD.h - 120);
    if (inEllipse(x, y, PLACES.ruin.x, PLACES.ruin.y, 400, 310)) continue; // arena floor stays clear
    const b = biomeAt(x, y), r = rng();
    if (b === "forest" && r < 0.62) put(rng() < 0.5 ? "pine" : "oak", x, y);
    else if (b === "snow" && r < 0.4) put(rng() < 0.75 ? "snowpine" : "rock", x, y);
    else if (b === "desert" && r < 0.3) put(rng() < 0.55 ? "cactus" : "rock", x, y);
    else if (b === "meadow" && r < 0.16) put(rng() < 0.4 ? "oak" : "flowers", x, y);
    else if (b === "shore" && r < 0.2) put(rng() < 0.5 ? "reeds" : "flowers", x, y);
    else if (b === "village" && r < 0.1) put("flowers", x, y);
  }
  // Hand-placed landmarks so every screenshot reads as a place, not noise.
  for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; put("pillar", 4250 + Math.cos(a) * 330, 3050 + Math.sin(a) * 250, 1.15); }
  for (const [x, y] of [[2060, 2060], [2260, 2060], [2060, 2280], [2260, 2280], [2160, 2170]]) put("lamp", x, y, 1);
  put("well", 2160, 2210, 1); put("signpost", 2260, 2220, 1);
  put("dock", 3380, 1620, 1); put("boat", 3520, 1520, 1);
  put("campfire", 2470, 590, 1); put("anvil", 2385, 2180, 1);
  // Quest pickups: more than needed, spread through their home biome.
  const scatterItem = (item, n, cx, cy, rad, test) => {
    let placed = 0, guard = 0;
    while (placed < n && guard++ < 4000) {
      const a = rng() * 6.283, d = Math.sqrt(rng()) * rad;
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.8;
      if (x < 80 || y < 80 || x > WORLD.w - 80 || y > WORLD.h - 80) continue;
      if (test && !test(x, y)) continue;
      pickups.push({ item, x, y, taken: false, ph: rng() * 6.28 });
      placed++;
    }
  };
  scatterItem("sunherb", 9, 720, 1750, 560, (x, y) => biomeAt(x, y) === "forest");
  scatterItem("moonpearl", 6, 3620, 1180, 620, (x, y) => {
    const d = Math.hypot((x - 3620) / 640, (y - 1180) / 400);
    return d > 0.72 && d < 1.12;
  });
  scatterItem("frostcrystal", 7, 2350, 420, 640, (x, y) => biomeAt(x, y) === "snow");
  return { decor, pickups };
}

export const COLLIDERS = new Set(["pine", "oak", "snowpine", "rock", "cactus", "pillar", "well", "lamp"]);
export function blockedAt(decor, x, y, r = 16) {
  if (x < 40 || y < 40 || x > WORLD.w - 40 || y > WORLD.h - 40) return true;
  for (const h of HOUSES) {
    if (x > h.x - r && x < h.x + h.w + r && y > h.y + 30 && y < h.y + h.h + r) return true;
  }
  for (const d of decor) {
    if (!COLLIDERS.has(d.kind)) continue;
    const dx = d.x - x, dy = d.y - y;
    if (dx * dx + dy * dy < (r + 13 * d.s) ** 2) return true;
  }
  return false;
}

// Pure quest bookkeeping, shared by the game and the Node logic test.
export function questProgress(state) {
  const q = QUESTS[state.stage];
  if (!q) return { done: true, text: "" };
  if (q.kind === "gather") {
    const have = Math.min(state.bag[q.item] || 0, q.need);
    return { done: have >= q.need, have, need: q.need, text: `${ITEMS[q.item].name} ${have}/${q.need}` };
  }
  if (q.kind === "slay") {
    const have = Math.min(state.slayCount || 0, q.need);
    return { done: have >= q.need, have, need: q.need, text: `Wolves defeated ${have}/${q.need}` };
  }
  return { done: false, text: "" };
}
export function xpForLevel(level) { return 60 + (level - 1) * 55; }
export function damageFor(level, swordTier) { return 13 + (level - 1) * 3 + swordTier * 7; }
