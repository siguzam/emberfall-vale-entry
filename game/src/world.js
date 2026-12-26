export const WORLD = { width: 4800, height: 3600 };

export const REGIONS = [
  { id: 'village', name: 'Emberfall Village', x: 1750, y: 1350, w: 1120, h: 850, kind: 'village', color: '#6b8b50' },
  { id: 'wood', name: 'Whisperwood', x: 350, y: 650, w: 1450, h: 1250, kind: 'forest', color: '#31583c' },
  { id: 'lake', name: 'Mirrorlake', x: 2820, y: 630, w: 1320, h: 1120, kind: 'lake', color: '#3b8290' },
  { id: 'peaks', name: 'Frostmere Peaks', x: 3320, y: 1960, w: 1330, h: 1300, kind: 'snow', color: '#9fbac0' },
  { id: 'waste', name: 'Suncracked Waste', x: 300, y: 2240, w: 1430, h: 1120, kind: 'desert', color: '#c19756' },
  { id: 'ruins', name: 'Ruins of the Sunken Crown', x: 1890, y: 2640, w: 1160, h: 850, kind: 'ruins', color: '#776d62' }
];

export const QUESTS = [
  { id: 'herbs', title: 'A Remedy for the Vale', giver: 'Elder Mira', target: 'sunherb', need: 5, item: 'Sunherb', next: 'pearls', hint: 'Gather five Sunherbs in Whisperwood.' },
  { id: 'pearls', title: 'Light Beneath the Water', giver: 'Sana', target: 'moonpearl', need: 3, item: 'Moonpearl', next: 'wolves', hint: 'Find three Moonpearls along Mirrorlake.' },
  { id: 'wolves', title: 'A Blade for the Dark', giver: 'Bram', target: 'wolf', need: 6, item: 'Whisper Wolf', next: 'crystals', hint: 'Defeat six Whisper Wolves in the woods.' },
  { id: 'crystals', title: 'Key of the North', giver: 'Old Fen', target: 'crystal', need: 4, item: 'Frost Crystal', next: 'warden', hint: 'Gather four Frost Crystals in Frostmere.' },
  { id: 'warden', title: 'The Sunken Crown', giver: 'Elder Mira', target: 'warden', need: 1, item: 'Stone Warden', next: null, hint: 'Defeat the Stone Warden in the southern ruins.' }
];

export const NPCS = [
  { id: 'mira', name: 'Elder Mira', role: 'elder', x: 2250, y: 1680, color: '#e7c178', lines: ['The Vale is waking to an old danger.', 'Bring me Sunherbs from Whisperwood.'] },
  { id: 'sana', name: 'Sana', role: 'healer', x: 2440, y: 1905, color: '#8dd4c0', lines: ['Mirrorlake keeps its moonlit gifts.', 'Bring three Moonpearls to me.'] },
  { id: 'bram', name: 'Bram', role: 'guard', x: 1970, y: 1780, color: '#d58d71', lines: ['Wolves have gathered in the trees.', 'Six must fall before we can forge a blade.'] },
  { id: 'fen', name: 'Old Fen', role: 'sage', x: 2640, y: 1580, color: '#b9a5d8', lines: ['Frostmere hides the Sunkey crystals.', 'Four crystals will open the Crown.'] },
  { id: 'villager1', name: 'Talla', role: 'ambient', x: 2160, y: 1930, color: '#f1d5a5', lines: ['Biscuit knows every road in the Vale.'] },
  { id: 'villager2', name: 'Perrin', role: 'ambient', x: 2350, y: 1510, color: '#c8d68d', lines: ['The well water tastes of summer rain.'] },
  { id: 'villager3', name: 'Nim', role: 'ambient', x: 2050, y: 1550, color: '#d9a1a1', lines: ['I saw a light drift over the lake last night.'] },
  { id: 'stablehand', name: 'Stablehand Jo', role: 'stable', x: 2670, y: 1900, color: '#dca667', lines: ['Biscuit is ready when you are. Press F nearby.'] }
];

export const BUILDINGS = [
  { name: 'Mira’s Hall', x: 2160, y: 1510, w: 220, h: 150, color: '#9b6549' },
  { name: 'Vale Hearth', x: 1850, y: 1600, w: 180, h: 135, color: '#b2764f' },
  { name: 'The Lantern Rest', x: 2450, y: 1650, w: 190, h: 140, color: '#8a6246' },
  { name: 'Sana’s Remedies', x: 2350, y: 1840, w: 155, h: 115, color: '#a16b53' },
  { name: 'Stable', x: 2570, y: 1830, w: 190, h: 130, color: '#846143' },
  { name: 'Old Granary', x: 1900, y: 1840, w: 160, h: 110, color: '#93734c' }
];

export function makeRng(seed = 20261224) {
  let n = seed >>> 0;
  return () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; };
}

const inRect = (x, y, r, pad = 0) => x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;

export function regionAt(x, y) {
  for (let i = REGIONS.length - 1; i >= 0; i--) if (inRect(x, y, REGIONS[i])) return REGIONS[i];
  return { id: 'vale', name: 'The Green Vale', kind: 'grass', color: '#557c49' };
}

export function generateWorld(seed = 20261224) {
  const rand = makeRng(seed), scenery = [], pickups = [], enemies = [];
  const roads = [
    { x1: 2260, y1: 1770, x2: 1600, y2: 1300, width: 84 },
    { x1: 2260, y1: 1770, x2: 3100, y2: 1390, width: 76 },
    { x1: 2310, y1: 1840, x2: 3620, y2: 2180, width: 76 },
    { x1: 2220, y1: 1910, x2: 2200, y2: 2750, width: 80 },
    { x1: 2020, y1: 1760, x2: 1150, y2: 2570, width: 64 }
  ];
  for (let i = 0; i < 1250; i++) {
    const x = 50 + rand() * 4700, y = 50 + rand() * 3500, reg = regionAt(x, y);
    if (reg.kind === 'lake' || reg.kind === 'village' && rand() < .76) continue;
    const roadNear = roads.some(r => distanceSegment(x, y, r.x1, r.y1, r.x2, r.y2) < r.width * .65);
    if (roadNear && rand() < .88) continue;
    let type = reg.kind === 'forest' ? (rand() < .76 ? 'tree' : 'fern') : reg.kind === 'snow' ? (rand() < .48 ? 'pine' : 'rock') : reg.kind === 'desert' ? (rand() < .4 ? 'cactus' : 'rock') : reg.kind === 'ruins' ? 'ruin' : rand() < .5 ? 'tree' : 'grass';
    scenery.push({ x, y, type, size: 12 + rand() * 30, tone: rand() });
  }
  for (let i = 0; i < 30; i++) {
    const x = 510 + rand() * 1180, y = 760 + rand() * 1080;
    if (regionAt(x, y).kind === 'forest') pickups.push({ id: `herb${i}`, type: 'sunherb', x, y, alive: true });
  }
  for (let i = 0; i < 20; i++) pickups.push({ id: `pearl${i}`, type: 'moonpearl', x: 2870 + rand() * 1120, y: 700 + rand() * 950, alive: true });
  for (let i = 0; i < 20; i++) pickups.push({ id: `crystal${i}`, type: 'crystal', x: 3400 + rand() * 950, y: 2050 + rand() * 1050, alive: true });
  const types = ['slime', 'wolf', 'scorpion', 'wraith', 'skeleton'];
  for (let i = 0; i < 70; i++) {
    const x = 150 + rand() * 4500, y = 180 + rand() * 3250, reg = regionAt(x, y);
    let type = reg.kind === 'forest' ? (rand() < .58 ? 'wolf' : 'slime') : reg.kind === 'lake' ? (rand() < .5 ? 'wraith' : 'slime') : reg.kind === 'desert' ? 'scorpion' : reg.kind === 'ruins' ? 'skeleton' : reg.kind === 'snow' ? (rand() < .55 ? 'wraith' : 'wolf') : types[Math.floor(rand() * types.length)];
    if (reg.kind === 'village') continue;
    enemies.push(makeEnemy(`${type}${i}`, type, x, y));
  }
  const structures = [
    { type: 'well', x: 2260, y: 1800, label: 'Village Well' },
    { type: 'sign', x: 2145, y: 2050, label: 'Vale Signpost' },
    { type: 'boat', x: 3000, y: 1350, label: 'Moonwake Skiff' },
    { type: 'dock', x: 2990, y: 1390, label: 'Mirrorlake Dock' },
    { type: 'wardenGate', x: 2380, y: 2890, label: 'Crown Gate' }
  ];
  for (let i = 0; i < 12; i++) structures.push({ type: 'lamp', x: 1830 + (i % 4) * 250, y: 1470 + Math.floor(i / 4) * 180, label: 'Lantern' });
  return { roads, scenery, pickups, enemies, structures, npcs: NPCS.map(n => ({ ...n })), buildings: BUILDINGS.map(b => ({ ...b })) };
}

export function makeEnemy(id, type, x, y) {
  const spec = { slime: [32, 26, 24, '#a9d45d'], wolf: [44, 40, 34, '#9b7862'], scorpion: [38, 34, 30, '#d69a45'], wraith: [35, 32, 28, '#8fcbd0'], skeleton: [50, 42, 34, '#ddd0aa'], shard: [20, 18, 1, '#b8d9e6'] }[type] || [30, 22, 22, '#d66'];
  let hash = 2166136261;
  for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  const phase = ((hash >>> 0) % 6283) / 1000;
  return { id, type, x, y, hp: spec[0], maxHp: spec[0], damage: spec[1], speed: spec[2], color: spec[3], alive: true, hit: 0, attack: 0, phase, orbit: phase * .73, boss: false, flash: 0 };
}

export function distanceSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}
