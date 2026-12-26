// Emberfall Vale renderer: pre-rendered terrain, depth-sorted sprites drawn
// with canvas paths (no image assets), HUD, minimap and overlays.
import { WORLD, TILE, PLACES, ROADS, HOUSES, ITEMS, QUESTS, biomeAt, noise, clamp, questProgress } from "./world.js";

export const VIEW = { w: 1280, h: 800 };
const PAL = {
  meadow: ["#7ab85a", "#80bc5f", "#74b254", "#86c266"],
  forest: ["#4c8a4b", "#488347", "#518f50", "#448043"],
  village: ["#92c164", "#97c66a", "#8dbd5f", "#9dcb71"],
  shore: ["#dbc791", "#e0cb98", "#d6c189", "#e5d2a0"],
  snow: ["#edf3fa", "#e8f0f8", "#f2f7fc", "#e2ecf6"],
  desert: ["#e4bf80", "#e8c487", "#dfb978", "#ecca8e"],
  lake: ["#3d8fc4", "#3585ba", "#4799cc", "#2f7cae"],
};
let terrain = null;
export function prerenderTerrain() {
  const S = 0.5;
  terrain = document.createElement("canvas");
  terrain.width = WORLD.w * S; terrain.height = WORLD.h * S;
  const c = terrain.getContext("2d");
  const t = TILE * S;
  const step = TILE / 2;
  for (let y = 0; y < WORLD.h; y += step) {
    for (let x = 0; x < WORLD.w; x += step) {
      const b = biomeAt(x + step / 2, y + step / 2);
      const n = noise(x / 170, y / 170) * 0.66 + noise(x / 53 + 99, y / 53) * 0.34;
      c.fillStyle = PAL[b][Math.min(3, Math.floor(n * 4))];
      c.fillRect(x * S, y * S, t / 2 + 1, t / 2 + 1);
    }
  }
  // Lake sheen + sandy rim.
  const L = PLACES.lake;
  const grad = c.createRadialGradient(L.x * S, L.y * S, 40, L.x * S, L.y * S, 660 * S);
  grad.addColorStop(0, "rgba(140,210,245,.55)"); grad.addColorStop(1, "rgba(30,100,160,.15)");
  c.fillStyle = grad;
  c.beginPath(); c.ellipse(L.x * S, L.y * S, 640 * S, 400 * S, 0, 0, 7); c.fill();
  c.strokeStyle = "rgba(240,220,170,.9)"; c.lineWidth = 7;
  c.beginPath(); c.ellipse(L.x * S, L.y * S, 646 * S, 406 * S, 0, 0, 7); c.stroke();
  // Roads.
  c.lineCap = "round"; c.lineJoin = "round";
  for (const road of ROADS) {
    for (const [wdt, col] of [[30, "rgba(160,125,80,.55)"], [22, "#cdb083"], [15, "#dec49a"]]) {
      c.strokeStyle = col; c.lineWidth = wdt * S; c.beginPath();
      road.forEach(([x, y], i) => i ? c.lineTo(x * S, y * S) : c.moveTo(x * S, y * S));
      c.stroke();
    }
  }
  // Village plaza + ruin arena floor.
  c.fillStyle = "#d8c49c";
  c.beginPath(); c.ellipse(2160 * S, 2170 * S, 190 * S, 140 * S, 0, 0, 7); c.fill();
  c.strokeStyle = "rgba(150,120,75,.6)"; c.lineWidth = 3;
  c.beginPath(); c.ellipse(2160 * S, 2170 * S, 150 * S, 108 * S, 0, 0, 7); c.stroke();
  c.fillStyle = "#b8a888";
  c.beginPath(); c.ellipse(4250 * S, 3050 * S, 360 * S, 280 * S, 0, 0, 7); c.fill();
  c.strokeStyle = "rgba(90,75,55,.55)";
  for (const r of [330, 250, 165]) {
    c.beginPath(); c.ellipse(4250 * S, 3050 * S, r * S, r * 0.78 * S, 0, 0, 7); c.stroke();
  }
  // Crown sigil at the arena heart.
  c.fillStyle = "rgba(212,164,55,.8)";
  c.save(); c.translate(4250 * S, 3050 * S); c.scale(S, S);
  c.beginPath();
  c.moveTo(-46, 26); c.lineTo(-46, -18); c.lineTo(-22, 4); c.lineTo(0, -34);
  c.lineTo(22, 4); c.lineTo(46, -18); c.lineTo(46, 26); c.closePath(); c.fill();
  c.restore();
  return terrain;
}

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function shadow(c, x, y, rx) {
  c.fillStyle = "rgba(20,30,20,.28)";
  c.beginPath(); c.ellipse(x, y, rx, rx * 0.36, 0, 0, 7); c.fill();
}
function label(c, text, x, y, size = 15, color = "#fff") {
  c.font = `700 ${size}px Georgia, serif`; c.textAlign = "center";
  c.lineWidth = 4; c.strokeStyle = "rgba(24,20,14,.75)";
  c.strokeText(text, x, y); c.fillStyle = color; c.fillText(text, x, y);
}

// ---- scenery sprites (x,y = ground point) ----
function tree(c, x, y, s, pine, snowy, ph, t) {
  shadow(c, x, y, 30 * s);
  c.fillStyle = "#6b4a2c"; c.fillRect(x - 5 * s, y - 34 * s, 10 * s, 34 * s);
  const sway = Math.sin(t * 1.3 + ph) * 2;
  if (pine) {
    const cols = snowy ? ["#3d6b5e", "#477a6a", "#e8f2f8"] : ["#2e6b3e", "#357a47", "#3f8a52"];
    for (let i = 0; i < 3; i++) {
      const wdt = (46 - i * 11) * s, top = y - (58 + i * 30) * s;
      c.fillStyle = cols[i];
      c.beginPath(); c.moveTo(x - wdt + sway, top + 44 * s); c.lineTo(x + sway, top);
      c.lineTo(x + wdt + sway, top + 44 * s); c.closePath(); c.fill();
    }
    if (snowy) { c.fillStyle = "rgba(255,255,255,.85)"; c.beginPath(); c.ellipse(x + sway, y - 128 * s, 12 * s, 6 * s, 0, 0, 7); c.fill(); }
  } else {
    const cols = ["#3f8a3d", "#4da047", "#5cb354", "#6cc261"];
    for (let i = 0; i < 5; i++) {
      const a = ph + i * 1.256, r = (i ? 24 : 0) * s;
      c.fillStyle = cols[i % 4];
      c.beginPath(); c.arc(x + Math.cos(a) * r + sway, y - 72 * s + Math.sin(a) * r * 0.7, (30 - (i ? 6 : 0)) * s, 0, 7); c.fill();
    }
    c.fillStyle = "rgba(255,120,110,.9)";
    for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(x + Math.sin(ph * 7 + i * 2.4) * 26 * s, y - (58 + (i % 3) * 16) * s, 3.4 * s, 0, 7); c.fill(); }
  }
}
function drawDecor(c, d, x, y, t) {
  const s = d.s;
  switch (d.kind) {
    case "pine": tree(c, x, y, s, true, false, d.ph, t); break;
    case "snowpine": tree(c, x, y, s, true, true, d.ph, t); break;
    case "oak": tree(c, x, y, s, false, false, d.ph, t); break;
    case "rock": {
      shadow(c, x, y, 24 * s); c.fillStyle = "#8d9299";
      c.beginPath(); c.moveTo(x - 24 * s, y); c.lineTo(x - 12 * s, y - 26 * s); c.lineTo(x + 8 * s, y - 34 * s);
      c.lineTo(x + 24 * s, y - 10 * s); c.lineTo(x + 20 * s, y); c.closePath(); c.fill();
      c.fillStyle = "#a7adb5"; c.beginPath(); c.moveTo(x - 12 * s, y - 26 * s); c.lineTo(x + 8 * s, y - 34 * s); c.lineTo(x + 6 * s, y - 8 * s); c.lineTo(x - 8 * s, y - 6 * s); c.closePath(); c.fill();
      break;
    }
    case "cactus": {
      shadow(c, x, y, 18 * s); c.fillStyle = "#3e8a5a"; c.strokeStyle = "#3e8a5a"; c.lineCap = "round";
      c.lineWidth = 15 * s; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 62 * s); c.stroke();
      c.lineWidth = 10 * s;
      c.beginPath(); c.moveTo(x, y - 38 * s); c.lineTo(x - 20 * s, y - 38 * s); c.lineTo(x - 20 * s, y - 54 * s); c.stroke();
      c.beginPath(); c.moveTo(x, y - 28 * s); c.lineTo(x + 20 * s, y - 28 * s); c.lineTo(x + 20 * s, y - 46 * s); c.stroke();
      c.fillStyle = "#ff8fab"; c.beginPath(); c.arc(x, y - 66 * s, 5 * s, 0, 7); c.fill();
      break;
    }
    case "flowers": {
      const cols = ["#ff8fab", "#ffd94d", "#c39bd3", "#ffffff"];
      for (let i = 0; i < 7; i++) {
        const fx = x + Math.sin(d.ph * 9 + i * 2.7) * 26 * s, fy = y + Math.cos(d.ph * 5 + i * 3.1) * 10 * s;
        c.strokeStyle = "#3f7d3a"; c.lineWidth = 2;
        c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx, fy - 9 * s); c.stroke();
        c.fillStyle = cols[i % 4]; c.beginPath(); c.arc(fx, fy - 11 * s, 4 * s, 0, 7); c.fill();
      }
      break;
    }
    case "reeds": {
      c.strokeStyle = "#4e8a4a"; c.lineWidth = 3; c.lineCap = "round";
      for (let i = -2; i <= 2; i++) {
        const sway = Math.sin(t * 1.8 + d.ph + i) * 4;
        c.beginPath(); c.moveTo(x + i * 7 * s, y); c.quadraticCurveTo(x + i * 7 * s, y - 30 * s, x + i * 8 * s + sway, y - 48 * s); c.stroke();
      }
      break;
    }
    case "pillar": {
      shadow(c, x, y, 26 * s);
      c.fillStyle = "#c9bda0"; c.fillRect(x - 15 * s, y - 96 * s, 30 * s, 96 * s);
      c.fillStyle = "#b3a284"; c.fillRect(x - 20 * s, y - 108 * s, 40 * s, 14 * s); c.fillRect(x - 20 * s, y - 12 * s, 40 * s, 12 * s);
      c.strokeStyle = "rgba(110,95,70,.6)"; c.lineWidth = 2;
      for (const gx of [-7, 0, 7]) { c.beginPath(); c.moveTo(x + gx * s, y - 92 * s); c.lineTo(x + gx * s, y - 16 * s); c.stroke(); }
      c.fillStyle = "rgba(90,140,70,.8)"; c.beginPath(); c.ellipse(x - 12 * s, y - 70 * s, 7 * s, 16 * s, 0.3, 0, 7); c.fill();
      break;
    }
    case "lamp": {
      c.fillStyle = "#4a3a28"; c.fillRect(x - 3, y - 74, 6, 74);
      const glow = c.createRadialGradient(x, y - 84, 2, x, y - 84, 46);
      glow.addColorStop(0, "rgba(255,205,110,.85)"); glow.addColorStop(1, "rgba(255,205,110,0)");
      c.fillStyle = glow; c.beginPath(); c.arc(x, y - 84, 46, 0, 7); c.fill();
      c.fillStyle = "#ffcf7a"; rr(c, x - 9, y - 96, 18, 22, 4); c.fill();
      c.strokeStyle = "#4a3a28"; c.lineWidth = 2.5; rr(c, x - 9, y - 96, 18, 22, 4); c.stroke();
      break;
    }
    case "well": {
      shadow(c, x, y, 34);
      c.fillStyle = "#9aa0a6"; c.beginPath(); c.ellipse(x, y - 12, 34, 20, 0, 0, 7); c.fill();
      c.fillStyle = "#2f6d8f"; c.beginPath(); c.ellipse(x, y - 16, 26, 14, 0, 0, 7); c.fill();
      c.fillStyle = "#6b4a2c"; c.fillRect(x - 32, y - 78, 7, 62); c.fillRect(x + 25, y - 78, 7, 62);
      c.fillStyle = "#a8402f"; c.beginPath(); c.moveTo(x - 44, y - 74); c.lineTo(x, y - 104); c.lineTo(x + 44, y - 74); c.closePath(); c.fill();
      break;
    }
    case "signpost": {
      c.fillStyle = "#6b4a2c"; c.fillRect(x - 4, y - 66, 8, 66);
      c.fillStyle = "#a97c50";
      for (const [dy, dir] of [[-62, 1], [-44, -1], [-26, 1]]) {
        c.beginPath(); c.moveTo(x, y + dy); c.lineTo(x + dir * 52, y + dy + 3); c.lineTo(x + dir * 60, y + dy + 8);
        c.lineTo(x + dir * 52, y + dy + 13); c.lineTo(x, y + dy + 15); c.closePath(); c.fill();
      }
      break;
    }
    case "dock": {
      c.fillStyle = "#8a653f";
      for (let i = 0; i < 6; i++) c.fillRect(x - 70 + i * 24, y - 14, 20, 60);
      c.fillStyle = "#6b4a2c"; c.fillRect(x - 76, y - 18, 150, 8); c.fillRect(x - 76, y + 38, 150, 8);
      break;
    }
    case "boat": {
      shadow(c, x, y + 8, 44);
      c.fillStyle = "#8a4a2f"; c.beginPath();
      c.moveTo(x - 52, y); c.quadraticCurveTo(x, y + 30, x + 56, y - 4); c.lineTo(x + 40, y - 16);
      c.lineTo(x - 38, y - 14); c.closePath(); c.fill();
      c.strokeStyle = "#6b4a2c"; c.lineWidth = 5; c.beginPath(); c.moveTo(x, y - 12); c.lineTo(x, y - 86); c.stroke();
      c.fillStyle = "#f4ead2"; c.beginPath(); c.moveTo(x + 4, y - 84); c.lineTo(x + 4, y - 20); c.lineTo(x + 44, y - 20); c.closePath(); c.fill();
      break;
    }
    case "campfire": {
      shadow(c, x, y, 30);
      c.fillStyle = "#7d8590";
      for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; c.beginPath(); c.arc(x + Math.cos(a) * 26, y + Math.sin(a) * 12, 8, 0, 7); c.fill(); }
      const fl = 1 + Math.sin(t * 11) * 0.14;
      for (const [wdt, hgt, col] of [[22, 44, "#e86a2d"], [15, 34, "#f59e2d"], [8, 22, "#ffd94d"]]) {
        c.fillStyle = col; c.beginPath();
        c.moveTo(x - wdt / 2, y - 4); c.quadraticCurveTo(x, y - hgt * fl, x + wdt / 2, y - 4); c.closePath(); c.fill();
      }
      const glow = c.createRadialGradient(x, y - 16, 4, x, y - 16, 90);
      glow.addColorStop(0, "rgba(255,160,70,.4)"); glow.addColorStop(1, "rgba(255,160,70,0)");
      c.fillStyle = glow; c.beginPath(); c.arc(x, y - 16, 90, 0, 7); c.fill();
      break;
    }
    case "anvil": {
      shadow(c, x, y, 26); c.fillStyle = "#5a6068";
      c.fillRect(x - 26, y - 34, 52, 14); c.fillRect(x - 10, y - 22, 20, 22);
      c.beginPath(); c.moveTo(x + 26, y - 34); c.lineTo(x + 44, y - 27); c.lineTo(x + 26, y - 21); c.closePath(); c.fill();
      break;
    }
  }
}
function drawHouse(c, h, x, y, t, showLabel = true) {
  shadow(c, x + h.w / 2, y + h.h, h.w * 0.55);
  c.fillStyle = h.wall; c.fillRect(x, y + 44, h.w, h.h - 44);
  c.strokeStyle = "rgba(120,90,55,.5)"; c.lineWidth = 3;
  for (const fx of [0.04, 0.5, 0.96]) { c.beginPath(); c.moveTo(x + h.w * fx, y + 44); c.lineTo(x + h.w * fx, y + h.h); c.stroke(); }
  // Roof with ridge + chimney smoke.
  c.fillStyle = h.roof;
  c.beginPath(); c.moveTo(x - 18, y + 52); c.lineTo(x + h.w / 2, y - 26); c.lineTo(x + h.w + 18, y + 52); c.closePath(); c.fill();
  c.fillStyle = "rgba(255,255,255,.18)";
  c.beginPath(); c.moveTo(x - 18, y + 52); c.lineTo(x + h.w / 2, y - 26); c.lineTo(x + h.w / 2, y + 52); c.closePath(); c.fill();
  c.fillStyle = "#8d6e5a"; c.fillRect(x + h.w * 0.72, y - 8, 22, 34);
  c.fillStyle = "rgba(245,245,245,.65)";
  for (let i = 0; i < 3; i++) {
    const ph = (t * 0.35 + i / 3) % 1;
    c.beginPath(); c.arc(x + h.w * 0.72 + 11 + ph * 16, y - 14 - ph * 44, 6 + ph * 9, 0, 7); c.fill();
  }
  // Door + warm windows.
  c.fillStyle = "#6b4a2c"; rr(c, x + h.w / 2 - 17, y + h.h - 58, 34, 58, 8); c.fill();
  c.fillStyle = "#ffd94d"; c.beginPath(); c.arc(x + h.w / 2 + 9, y + h.h - 28, 3.5, 0, 7); c.fill();
  for (const fx of [0.2, 0.8]) {
    c.fillStyle = "#ffe9a8"; rr(c, x + h.w * fx - 15, y + 72, 30, 32, 4); c.fill();
    c.strokeStyle = "#6b4a2c"; c.lineWidth = 3; rr(c, x + h.w * fx - 15, y + 72, 30, 32, 4); c.stroke();
    c.beginPath(); c.moveTo(x + h.w * fx, y + 72); c.lineTo(x + h.w * fx, y + 104); c.stroke();
  }
  if (showLabel) label(c, h.label, x + h.w / 2, y - 36, 15, "#fff7e0");
}

// ---- characters ----
function person(c, x, y, opts) {
  const { tunic, hair, walk = 0, face = 1, scale = 1, hat = null, hurt = 0 } = opts;
  shadow(c, x, y, 20 * scale);
  const bob = Math.abs(Math.sin(walk)) * 3 * scale;
  const legSwing = Math.sin(walk) * 9 * scale;
  c.strokeStyle = "#4a3a5a"; c.lineWidth = 8 * scale; c.lineCap = "round";
  c.beginPath(); c.moveTo(x, y - 26 * scale - bob); c.lineTo(x + legSwing, y); c.stroke();
  c.beginPath(); c.moveTo(x, y - 26 * scale - bob); c.lineTo(x - legSwing, y); c.stroke();
  c.fillStyle = hurt > 0 ? "#ffffff" : tunic;
  rr(c, x - 15 * scale, y - 58 * scale - bob, 30 * scale, 36 * scale, 10 * scale); c.fill();
  c.fillStyle = "rgba(0,0,0,.18)"; c.fillRect(x - 15 * scale, y - 32 * scale - bob, 30 * scale, 6 * scale);
  c.strokeStyle = hurt > 0 ? "#fff" : tunic; c.lineWidth = 8 * scale;
  c.beginPath(); c.moveTo(x - 14 * scale, y - 52 * scale - bob); c.lineTo(x - 22 * scale, y - 30 * scale - bob + legSwing * 0.5); c.stroke();
  c.beginPath(); c.moveTo(x + 14 * scale, y - 52 * scale - bob); c.lineTo(x + 22 * scale, y - 30 * scale - bob - legSwing * 0.5); c.stroke();
  c.fillStyle = "#f2c79b";
  c.beginPath(); c.arc(x, y - 72 * scale - bob, 14 * scale, 0, 7); c.fill();
  c.fillStyle = hair;
  c.beginPath(); c.arc(x, y - 76 * scale - bob, 14.5 * scale, Math.PI * 1.02, Math.PI * 1.98); c.fill();
  if (hat === "hood") {
    // Hood as a ring around the face, never over it.
    c.strokeStyle = tunic; c.lineWidth = 9 * scale;
    c.beginPath(); c.arc(x, y - 72 * scale - bob, 15 * scale, Math.PI * 0.82, Math.PI * 2.18); c.stroke();
    c.fillStyle = tunic;
    c.beginPath(); c.moveTo(x - 18 * scale, y - 66 * scale - bob); c.lineTo(x - 8 * scale, y - 66 * scale - bob);
    c.lineTo(x - 10 * scale, y - 52 * scale - bob); c.lineTo(x - 19 * scale, y - 52 * scale - bob); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(x + 18 * scale, y - 66 * scale - bob); c.lineTo(x + 8 * scale, y - 66 * scale - bob);
    c.lineTo(x + 10 * scale, y - 52 * scale - bob); c.lineTo(x + 19 * scale, y - 52 * scale - bob); c.closePath(); c.fill();
  } else if (hat === "cap") {
    c.fillStyle = "#a8402f";
    c.beginPath(); c.arc(x, y - 76 * scale - bob, 15 * scale, Math.PI, 0); c.fill();
    c.fillRect(x + (face > 0 ? 4 : -24) * scale, y - 78 * scale - bob, 20 * scale, 5 * scale);
  } else if (hat === "bun") {
    c.beginPath(); c.arc(x - 10 * scale, y - 86 * scale - bob, 7 * scale, 0, 7); c.fill();
  }
  c.fillStyle = "#2b2118";
  c.beginPath(); c.arc(x + face * 6 * scale, y - 71 * scale - bob, 2.2 * scale, 0, 7); c.fill();
  c.beginPath(); c.arc(x - face * 3 * scale, y - 71 * scale - bob, 2 * scale, 0, 7); c.fill();
  c.strokeStyle = "rgba(120,70,40,.8)"; c.lineWidth = 1.8 * scale;
  c.beginPath(); c.arc(x + face * 2 * scale, y - 66 * scale - bob, 4 * scale, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
}
function drawPlayer(c, s, x, y, t) {
  const p = s.player;
  if (p.mounted) {
    // Horse under the rider.
    shadow(c, x, y, 46);
    const gallop = Math.sin(p.walk * 1.6) * 10;
    c.strokeStyle = "#7a4a2c"; c.lineWidth = 9; c.lineCap = "round";
    for (const [ox, ph] of [[-30, 0], [-18, 3.1], [26, 3.1], [38, 0]]) {
      c.beginPath(); c.moveTo(x + ox, y - 34); c.lineTo(x + ox + Math.sin(p.walk * 1.6 + ph) * 14, y); c.stroke();
    }
    c.fillStyle = "#96603a";
    c.beginPath(); c.ellipse(x, y - 48, 52, 26, 0, 0, 7); c.fill();
    c.fillStyle = "#7a4a2c";
    c.beginPath(); c.ellipse(x + p.face * 56, y - 78, 24, 15, p.face * -0.5, 0, 7); c.fill();
    c.strokeStyle = "#4a2e18"; c.lineWidth = 10;
    c.beginPath(); c.moveTo(x + p.face * 38, y - 66); c.quadraticCurveTo(x + p.face * 52, y - 96, x + p.face * 66, y - 92); c.stroke();
    c.beginPath(); c.moveTo(x - p.face * 50, y - 56); c.quadraticCurveTo(x - p.face * 70, y - 30 + gallop, x - p.face * 62, y - 8); c.stroke();
    c.fillStyle = "#b04a3a"; rr(c, x - 24, y - 76, 48, 18, 6); c.fill();
    c.fillStyle = "#2b2118"; c.beginPath(); c.arc(x + p.face * 64, y - 84, 3, 0, 7); c.fill();
    person(c, x, y - 52, { tunic: "#2f7d6d", hair: "#4a2e18", walk: 0, face: p.face, hat: "hood", hurt: p.hurtT });
    return;
  }
  person(c, x, y, { tunic: "#2f7d6d", hair: "#4a2e18", walk: p.moving ? p.walk : 0, face: p.face, hat: "hood", hurt: p.hurtT });
  // Sword: idle at the side, sweeping arc while attacking.
  const bob = p.moving ? Math.abs(Math.sin(p.walk)) * 3 : 0;
  const hx = x + p.face * 22, hy = y - 34 - bob;
  if (p.attackT > 0) {
    const k = 1 - p.attackT / 0.22;
    const ang = (p.face > 0 ? -1.9 + k * 2.6 : Math.PI + 1.9 - k * 2.6);
    c.strokeStyle = "rgba(220,240,255,.55)"; c.lineWidth = 16; c.lineCap = "round";
    c.beginPath(); c.arc(x, y - 40, 58, ang - 0.7, ang + 0.2, p.face < 0); c.stroke();
    c.strokeStyle = "#e8eef4"; c.lineWidth = 5;
    c.beginPath(); c.moveTo(hx, hy); c.lineTo(x + Math.cos(ang) * 66, y - 40 + Math.sin(ang) * 66); c.stroke();
  } else {
    c.strokeStyle = "#e8eef4"; c.lineWidth = 5; c.lineCap = "round";
    c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx + p.face * 12, hy + 30); c.stroke();
    c.strokeStyle = "#c9a227"; c.lineWidth = 4;
    c.beginPath(); c.moveTo(hx - 6, hy + 2); c.lineTo(hx + 8, hy - 4); c.stroke();
  }
  if (s.swordTier >= 2) { // Ember blade glow after Bram's upgrade.
    const g = c.createRadialGradient(hx, hy + 14, 2, hx, hy + 14, 34);
    g.addColorStop(0, "rgba(255,150,60,.5)"); g.addColorStop(1, "rgba(255,150,60,0)");
    c.fillStyle = g; c.beginPath(); c.arc(hx, hy + 14, 34, 0, 7); c.fill();
  }
}
function drawEnemy(c, e, x, y, t) {
  const flash = e.hurtT > 0;
  const col = flash ? "#ffffff" : e.def.color;
  shadow(c, x, y, e.def.r + 6);
  const wob = Math.sin(t * 6 + e.ph);
  if (e.kind === "slime") {
    c.fillStyle = col;
    c.beginPath(); c.ellipse(x, y - 16 + wob * 3, 26, 20 - wob * 3, 0, 0, 7); c.fill();
    c.fillStyle = "rgba(255,255,255,.45)"; c.beginPath(); c.ellipse(x - 9, y - 28 + wob * 3, 8, 5, -0.5, 0, 7); c.fill();
    c.fillStyle = "#17351c";
    c.beginPath(); c.arc(x - 8, y - 18, 3, 0, 7); c.arc(x + 8, y - 18, 3, 0, 7); c.fill();
  } else if (e.kind === "wolf") {
    const f = e.face || 1;
    c.strokeStyle = col; c.lineWidth = 7; c.lineCap = "round";
    for (const [ox, ph] of [[-20, 0], [-10, 3.1], [16, 3.1], [26, 0]]) {
      c.beginPath(); c.moveTo(x + ox, y - 26); c.lineTo(x + ox + Math.sin(t * 13 + e.ph + ph) * 9, y); c.stroke();
    }
    c.fillStyle = col; c.beginPath(); c.ellipse(x, y - 34, 36, 19, 0, 0, 7); c.fill();
    c.beginPath(); c.ellipse(x + f * 40, y - 48, 17, 13, 0, 0, 7); c.fill();
    c.beginPath(); c.moveTo(x + f * 30, y - 58); c.lineTo(x + f * 36, y - 74); c.lineTo(x + f * 42, y - 58); c.closePath(); c.fill();
    c.strokeStyle = col; c.lineWidth = 8;
    c.beginPath(); c.moveTo(x - f * 34, y - 40); c.quadraticCurveTo(x - f * 54, y - 52, x - f * 56, y - 30); c.stroke();
    c.fillStyle = "#c0392b"; c.beginPath(); c.arc(x + f * 46, y - 50, 3, 0, 7); c.fill();
    c.fillStyle = "#fff";
    c.beginPath(); c.moveTo(x + f * 52, y - 42); c.lineTo(x + f * 56, y - 34); c.lineTo(x + f * 48, y - 36); c.closePath(); c.fill();
  } else if (e.kind === "scorpion") {
    c.strokeStyle = col; c.lineWidth = 6; c.lineCap = "round";
    for (let i = 0; i < 3; i++) for (const sd of [-1, 1]) {
      c.beginPath(); c.moveTo(x + sd * 16, y - 18 + i * 6);
      c.lineTo(x + sd * 38, y - 6 + i * 5 + Math.sin(t * 14 + i * 2) * 3); c.stroke();
    }
    c.fillStyle = col; c.beginPath(); c.ellipse(x, y - 20, 30, 17, 0, 0, 7); c.fill();
    c.beginPath(); c.arc(x - 34, y - 26, 12, 0, 7); c.arc(x + 34, y - 26, 12, 0, 7); c.fill();
    c.strokeStyle = col; c.lineWidth = 9;
    c.beginPath(); c.moveTo(x, y - 30); c.quadraticCurveTo(x + 30, y - 78, x + 8, y - 92); c.stroke();
    c.fillStyle = "#8c2b1d"; c.beginPath(); c.moveTo(x + 8, y - 92); c.lineTo(x + 20, y - 106); c.lineTo(x + 16, y - 88); c.closePath(); c.fill();
  } else if (e.kind === "wraith") {
    const hov = Math.sin(t * 3 + e.ph) * 6;
    c.fillStyle = flash ? "#fff" : "rgba(168,216,234,.88)";
    c.beginPath();
    c.arc(x, y - 56 + hov, 24, Math.PI, 0);
    c.lineTo(x + 24, y - 8 + hov);
    for (let i = 0; i < 4; i++) c.quadraticCurveTo(x + 18 - i * 12, y - 20 + hov + (i % 2) * 8, x + 12 - i * 12, y - 8 + hov);
    c.closePath(); c.fill();
    c.fillStyle = "#16324a";
    c.beginPath(); c.arc(x - 9, y - 58 + hov, 4, 0, 7); c.arc(x + 9, y - 58 + hov, 4, 0, 7); c.fill();
    c.beginPath(); c.ellipse(x, y - 44 + hov, 5, 8, 0, 0, 7); c.fill();
    const g = c.createRadialGradient(x, y - 44 + hov, 4, x, y - 44 + hov, 62);
    g.addColorStop(0, "rgba(150,220,255,.35)"); g.addColorStop(1, "rgba(150,220,255,0)");
    c.fillStyle = g; c.beginPath(); c.arc(x, y - 44 + hov, 62, 0, 7); c.fill();
  } else if (e.kind === "skeleton") {
    person(c, x, y, { tunic: flash ? "#fff" : "#cfc8ae", hair: "#e3ddc8", walk: t * 9 + e.ph, face: e.face || 1, hurt: 0 });
    c.fillStyle = "#f2ecd8"; c.beginPath(); c.arc(x, y - 74, 15, 0, 7); c.fill();
    c.fillStyle = "#241f16";
    c.beginPath(); c.arc(x - 6, y - 76, 4, 0, 7); c.arc(x + 6, y - 76, 4, 0, 7); c.fill();
    c.fillRect(x - 7, y - 64, 14, 4);
    c.strokeStyle = "#b9b096"; c.lineWidth = 4;
    c.beginPath(); c.moveTo(x + (e.face || 1) * 20, y - 36); c.lineTo(x + (e.face || 1) * 40, y - 62); c.stroke();
  } else if (e.kind === "warden") {
    const shake = e.state === "telegraph" ? Math.sin(t * 40) * 2 : 0;
    c.save(); c.translate(x + shake, y);
    c.fillStyle = flash ? "#fff" : "#7d7260";
    rr(c, -46, -118, 92, 96, 18); c.fill();
    c.fillStyle = flash ? "#fff" : "#94876c";
    rr(c, -46, -118, 92, 30, 14); c.fill();
    c.fillStyle = "#6a5f4c"; rr(c, -34, -168, 68, 56, 14); c.fill();
    // Sunken crown.
    c.fillStyle = "#d4a437";
    c.beginPath(); c.moveTo(-36, -164); c.lineTo(-36, -196); c.lineTo(-18, -174); c.lineTo(0, -206);
    c.lineTo(18, -174); c.lineTo(36, -196); c.lineTo(36, -164); c.closePath(); c.fill();
    c.fillStyle = "#e84a6f"; c.beginPath(); c.arc(0, -176, 7, 0, 7); c.fill();
    // Glowing eyes + chest core.
    const eyeCol = e.hp < e.maxHp * 0.3 ? "#ff4a3a" : "#ffb03a";
    c.fillStyle = eyeCol;
    c.beginPath(); c.arc(-15, -140, 6, 0, 7); c.arc(15, -140, 6, 0, 7); c.fill();
    const pulse = 12 + Math.sin(t * 5) * 3;
    const g = c.createRadialGradient(0, -76, 2, 0, -76, 44);
    g.addColorStop(0, "rgba(255,170,60,.9)"); g.addColorStop(1, "rgba(255,170,60,0)");
    c.fillStyle = g; c.beginPath(); c.arc(0, -76, 44, 0, 7); c.fill();
    c.fillStyle = "#ffcf7a"; c.beginPath(); c.arc(0, -76, pulse, 0, 7); c.fill();
    // Arms: raised during the slam telegraph.
    c.strokeStyle = flash ? "#fff" : "#7d7260"; c.lineWidth = 30; c.lineCap = "round";
    const raise = e.state === "telegraph" ? -70 : Math.sin(t * 2.4 + e.ph) * 10;
    c.beginPath(); c.moveTo(-48, -104); c.lineTo(-86, -52 + raise); c.stroke();
    c.beginPath(); c.moveTo(48, -104); c.lineTo(86, -52 + raise); c.stroke();
    c.fillStyle = "#6a5f4c";
    c.beginPath(); c.arc(-88, -46 + raise, 24, 0, 7); c.arc(88, -46 + raise, 24, 0, 7); c.fill();
    c.strokeStyle = "rgba(60,50,38,.7)"; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-30, -110); c.lineTo(-12, -84); c.lineTo(-24, -58); c.stroke();
    c.beginPath(); c.moveTo(28, -104); c.lineTo(14, -78); c.stroke();
    c.restore();
  }
  if (e.kind !== "warden" && e.hp < e.maxHp) {
    c.fillStyle = "rgba(20,16,12,.65)"; rr(c, x - 26, y - (e.kind === "slime" ? 52 : 96), 52, 7, 3); c.fill();
    c.fillStyle = "#e84a6f"; rr(c, x - 25, y - (e.kind === "slime" ? 51 : 95), 50 * clamp(e.hp / e.maxHp, 0, 1), 5, 2); c.fill();
  }
}

// ---- main scene ----
export function drawScene(c, s) {
  const camX = clamp(s.player.x - VIEW.w / 2, 0, WORLD.w - VIEW.w);
  const camY = clamp(s.player.y - VIEW.h / 2, 0, WORLD.h - VIEW.h);
  s.camX = camX; s.camY = camY;
  const shakeX = s.shake > 0 ? (Math.random() - 0.5) * s.shake : 0;
  const shakeY = s.shake > 0 ? (Math.random() - 0.5) * s.shake : 0;
  c.save(); c.translate(shakeX, shakeY);
  if (terrain) c.drawImage(terrain, camX * 0.5, camY * 0.5, VIEW.w * 0.5, VIEW.h * 0.5, 0, 0, VIEW.w, VIEW.h);
  // Animated water sparkles.
  c.fillStyle = "rgba(255,255,255,.5)";
  for (let i = 0; i < 26; i++) {
    const wx = PLACES.lake.x + Math.sin(i * 37.7) * 540, wy = PLACES.lake.y + Math.cos(i * 53.3) * 330;
    const sx = wx - camX + Math.sin(s.time * 1.6 + i) * 14, sy = wy - camY;
    if (sx > -20 && sx < VIEW.w + 20 && sy > 0 && sy < VIEW.h) c.fillRect(sx, sy, 16, 2.5);
  }
  // Boss slam telegraph.
  const boss = s.enemies.find((e) => e.kind === "warden" && e.hp > 0);
  if (boss && boss.state === "telegraph") {
    const bx = boss.x - camX, by = boss.y - camY;
    const k = 1 - boss.stateT / 0.85;
    c.fillStyle = "rgba(232,74,60,.22)";
    c.beginPath(); c.ellipse(bx, by, 190, 130, 0, 0, 7); c.fill();
    c.strokeStyle = "rgba(232,74,60,.9)"; c.lineWidth = 4;
    c.beginPath(); c.ellipse(bx, by, 190 * k, 130 * k, 0, 0, 7); c.stroke();
    label(c, "MOVE!", bx, by - 210, 26, "#ff7a6a");
  }
  // Quest pickups glow above the ground layer.
  for (const pk of s.pickups) {
    if (pk.taken) continue;
    const x = pk.x - camX, y = pk.y - camY;
    if (x < -60 || y < -60 || x > VIEW.w + 60 || y > VIEW.h + 60) continue;
    const bobY = Math.sin(s.time * 3 + pk.ph) * 5;
    const meta = ITEMS[pk.item];
    const g = c.createRadialGradient(x, y - 18 + bobY, 2, x, y - 18 + bobY, 40);
    g.addColorStop(0, meta.color + "cc"); g.addColorStop(1, meta.color + "00");
    c.fillStyle = g; c.beginPath(); c.arc(x, y - 18 + bobY, 40, 0, 7); c.fill();
    c.font = "30px Georgia, serif"; c.textAlign = "center";
    c.fillStyle = meta.color; c.strokeStyle = "rgba(24,20,14,.8)"; c.lineWidth = 4;
    c.strokeText(meta.glyph, x, y - 8 + bobY); c.fillText(meta.glyph, x, y - 8 + bobY);
    if (Math.hypot(pk.x - s.player.x, pk.y - s.player.y) < 190) label(c, meta.name, x, y + 22, 14, "#fff7e0");
  }
  for (const d of s.drops) {
    const x = d.x - camX, y = d.y - camY;
    c.font = "24px Georgia, serif"; c.textAlign = "center";
    c.fillStyle = d.kind === "heart" ? "#ff5d73" : "#e84a6f";
    c.fillText("♥", x, y - 8 + Math.sin(s.time * 4 + d.ph) * 4);
  }
  // Depth-sorted world objects.
  const drawables = [];
  for (const d of s.decor) {
    if (d.x < camX - 140 || d.x > camX + VIEW.w + 140 || d.y < camY - 180 || d.y > camY + VIEW.h + 80) continue;
    drawables.push({ y: d.y, fn: () => drawDecor(c, d, d.x - camX, d.y - camY, s.time) });
  }
  for (const h of HOUSES) {
    if (h.x + h.w < camX - 60 || h.x > camX + VIEW.w + 60 || h.y + h.h < camY - 80 || h.y > camY + VIEW.h + 60) continue;
    drawables.push({ y: h.y + h.h, fn: () => drawHouse(c, h, h.x - camX, h.y - camY, s.time, s.mode !== "start") });
  }
  for (const n of s.npcs) {
    drawables.push({ y: n.y, fn: () => {
      person(c, n.x - camX, n.y - camY, {
        tunic: n.hue, hair: n.id === "fen" ? "#d8dde6" : n.id === "mira" ? "#8a8a92" : "#3a2a1a",
        walk: n.moving ? n.walk : 0, face: n.face || 1,
        hat: n.id === "mira" || n.id === "rosa" ? "bun" : n.id === "pip" ? "cap" : null,
        scale: n.id === "pip" ? 0.78 : 1,
      });
      const near = Math.hypot(n.x - s.player.x, n.y - s.player.y) < 300;
      if (s.mode !== "start" && (near || s.questNpc === n.id)) label(c, n.name, n.x - camX, n.y - camY - 104, 16, "#fff7e0");
      if (s.mode !== "start" && s.questNpc === n.id) {
        const bounce = Math.sin(s.time * 5) * 6;
        c.font = "900 40px Georgia, serif"; c.textAlign = "center";
        c.lineWidth = 6; c.strokeStyle = "rgba(24,20,14,.85)";
        const mark = s.questReady ? "?" : "!";
        c.strokeText(mark, n.x - camX, n.y - camY - 122 + bounce);
        c.fillStyle = s.questReady ? "#7ee08a" : "#ffd94d";
        c.fillText(mark, n.x - camX, n.y - camY - 122 + bounce);
      }
    } });
  }
  if (!s.player.mounted && s.horse) {
    const hx = s.horse.x - camX, hy = s.horse.y - camY;
    drawables.push({ y: s.horse.y, fn: () => {
      shadow(c, hx, hy, 46);
      c.strokeStyle = "#7a4a2c"; c.lineWidth = 9; c.lineCap = "round";
      for (const ox of [-30, -18, 26, 38]) { c.beginPath(); c.moveTo(hx + ox, hy - 34); c.lineTo(hx + ox, hy); c.stroke(); }
      c.fillStyle = "#96603a"; c.beginPath(); c.ellipse(hx, hy - 48, 52, 26, 0, 0, 7); c.fill();
      c.fillStyle = "#7a4a2c"; c.beginPath(); c.ellipse(hx + 56, hy - 78, 24, 15, -0.5, 0, 7); c.fill();
      c.strokeStyle = "#4a2e18"; c.lineWidth = 10;
      c.beginPath(); c.moveTo(hx + 38, hy - 66); c.quadraticCurveTo(hx + 52, hy - 96, hx + 66, hy - 92); c.stroke();
      c.beginPath(); c.moveTo(hx - 50, hy - 56); c.quadraticCurveTo(hx - 70, hy - 26 + Math.sin(s.time * 3) * 6, hx - 62, hy - 8); c.stroke();
      c.fillStyle = "#b04a3a"; rr(c, hx - 24, hy - 76, 48, 18, 6); c.fill();
      if (Math.hypot(s.horse.x - s.player.x, s.horse.y - s.player.y) < 220) label(c, "Biscuit — press F to ride", hx, hy - 118, 16, "#fff7e0");
    } });
  }
  for (const e of s.enemies) {
    if (e.hp <= 0) continue;
    if (e.x < camX - 160 || e.x > camX + VIEW.w + 160 || e.y < camY - 220 || e.y > camY + VIEW.h + 80) continue;
    drawables.push({ y: e.y, fn: () => drawEnemy(c, e, e.x - camX, e.y - camY, s.time) });
  }
  drawables.push({ y: s.player.y + 1, fn: () => drawPlayer(c, s, s.player.x - camX, s.player.y - camY, s.time) });
  drawables.sort((a, b) => a.y - b.y).forEach((d) => d.fn());
  // Projectiles + particles + floating text.
  for (const pr of s.projectiles) {
    const x = pr.x - camX, y = pr.y - camY;
    const g = c.createRadialGradient(x, y, 1, x, y, 22);
    g.addColorStop(0, "#cfe8ff"); g.addColorStop(1, "rgba(120,190,255,0)");
    c.fillStyle = g; c.beginPath(); c.arc(x, y, 22, 0, 7); c.fill();
    c.fillStyle = "#eaf6ff"; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill();
  }
  for (const pt of s.particles) {
    c.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
    c.fillStyle = pt.color;
    c.beginPath(); c.arc(pt.x - camX, pt.y - camY, pt.r, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
  for (const ft of s.floaters) {
    c.globalAlpha = clamp(ft.life, 0, 1);
    label(c, ft.text, ft.x - camX, ft.y - camY, ft.size || 19, ft.color);
  }
  c.globalAlpha = 1;
  // Night veil + weather.
  const dark = 1 - s.dayness;
  if (dark > 0.04) {
    c.fillStyle = `rgba(16,22,54,${(dark * 0.42).toFixed(3)})`;
    c.fillRect(0, 0, VIEW.w, VIEW.h);
    if (dark > 0.45) { // fireflies
      c.fillStyle = "rgba(255,240,160,.9)";
      for (let i = 0; i < 22; i++) {
        const fx = (Math.sin(i * 91.7 + s.time * 0.4) * 0.5 + 0.5) * VIEW.w;
        const fy = (Math.cos(i * 57.3 + s.time * 0.3) * 0.5 + 0.5) * VIEW.h;
        c.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(s.time * 2 + i));
        c.beginPath(); c.arc(fx, fy, 2.4, 0, 7); c.fill();
      }
      c.globalAlpha = 1;
    }
  }
  if (s.weather === "rain") {
    c.strokeStyle = "rgba(180,215,245,.55)"; c.lineWidth = 2; c.beginPath();
    for (let i = 0; i < 90; i++) {
      const rx = ((i * 173 + s.time * 420) % (VIEW.w + 80)) - 40;
      const ry = ((i * 269 + s.time * 760) % (VIEW.h + 60)) - 30;
      c.moveTo(rx, ry); c.lineTo(rx - 7, ry + 22);
    }
    c.stroke();
  } else if (s.weather === "snow") {
    c.fillStyle = "rgba(255,255,255,.9)";
    for (let i = 0; i < 110; i++) {
      const rx = ((i * 149 + Math.sin(s.time + i) * 30 + s.time * 26) % (VIEW.w + 40)) - 20;
      const ry = ((i * 211 + s.time * 95) % (VIEW.h + 30)) - 15;
      c.beginPath(); c.arc(rx, ry, 2.6, 0, 7); c.fill();
    }
  }
  c.restore();
  // Soft vignette.
  const vg = c.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.42, VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.86);
  vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(10,14,10,.32)");
  c.fillStyle = vg; c.fillRect(0, 0, VIEW.w, VIEW.h);
}

// ---- HUD ----
function bar(c, x, y, w, h, frac, color, back = "rgba(18,16,12,.72)") {
  c.fillStyle = back; rr(c, x - 2, y - 2, w + 4, h + 4, 7); c.fill();
  c.fillStyle = "rgba(255,255,255,.16)"; rr(c, x, y, w, h, 5); c.fill();
  if (frac > 0) { c.fillStyle = color; rr(c, x, y, Math.max(10, w * clamp(frac, 0, 1)), h, 5); c.fill(); }
}
export function drawHUD(c, s) {
  const p = s.player;
  // Portrait + vitals.
  c.fillStyle = "rgba(24,20,14,.78)"; rr(c, 18, 16, 330, 104, 16); c.fill();
  c.strokeStyle = "rgba(255,217,125,.55)"; c.lineWidth = 2; rr(c, 18, 16, 330, 104, 16); c.stroke();
  c.fillStyle = "#2f7d6d"; c.beginPath(); c.arc(62, 62, 34, 0, 7); c.fill();
  c.fillStyle = "#f2c79b"; c.beginPath(); c.arc(62, 60, 18, 0, 7); c.fill();
  c.strokeStyle = "#256657"; c.lineWidth = 8;
  c.beginPath(); c.arc(62, 60, 19, Math.PI * 0.85, Math.PI * 2.15); c.stroke();
  c.fillStyle = "#2b2118";
  c.beginPath(); c.arc(55, 60, 2.6, 0, 7); c.arc(69, 60, 2.6, 0, 7); c.fill();
  c.strokeStyle = "rgba(120,70,40,.9)"; c.lineWidth = 2.4;
  c.beginPath(); c.arc(62, 66, 6, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
  c.fillStyle = "#d4a437"; c.beginPath(); c.arc(92, 92, 17, 0, 7); c.fill();
  label(c, String(s.level), 92, 99, 19, "#2b2118");
  bar(c, 112, 30, 214, 19, p.hp / p.maxHp, p.hp / p.maxHp < 0.3 ? "#e84a3a" : "#58c96b");
  label(c, `${Math.ceil(p.hp)} / ${p.maxHp}`, 219, 46, 15);
  bar(c, 112, 58, 214, 12, p.stamina / 100, "#f2c14e");
  bar(c, 112, 79, 214, 10, s.xp / s.xpNext, "#7ab8e8");
  c.font = "700 13px Georgia, serif"; c.textAlign = "left"; c.fillStyle = "#ffe9b8";
  c.fillText(`XP ${s.xp}/${s.xpNext}`, 112, 108);
  const clock = s.dayness > 0.55 ? "☀ Day" : s.dayness > 0.25 ? "◐ Dusk" : "☾ Night";
  c.fillText(clock + (s.weather !== "clear" ? ` · ${s.weather}` : ""), 238, 108);
  // Quest card.
  const q = QUESTS[s.stage];
  c.fillStyle = "rgba(24,20,14,.78)"; rr(c, 372, 16, 536, 86, 16); c.fill();
  c.strokeStyle = "rgba(255,217,125,.55)"; rr(c, 372, 16, 536, 86, 16); c.stroke();
  label(c, `✦ ${q.title}`, 640, 46, 23, "#ffd97d");
  label(c, q.objective, 640, 74, 16.5, "#fff7e0");
  const prog = questProgress(s);
  if (prog.text) label(c, prog.text + (prog.done ? " — return to " + (s.questNpcName || "the village") : ""), 640, 96, 15, prog.done ? "#7ee08a" : "#cfe8ff");
  // Minimap.
  const mx = VIEW.w - 228, my = 16, mw = 210, mh = 158;
  c.fillStyle = "rgba(24,20,14,.85)"; rr(c, mx - 6, my - 6, mw + 12, mh + 30, 14); c.fill();
  c.strokeStyle = "rgba(255,217,125,.55)"; rr(c, mx - 6, my - 6, mw + 12, mh + 30, 14); c.stroke();
  if (terrain) c.drawImage(terrain, mx, my, mw, mh);
  const toMap = (x, y) => [mx + (x / WORLD.w) * mw, my + (y / WORLD.h) * mh];
  for (const key of ["village", "forest", "lake", "snow", "desert", "ruin"]) {
    const [dx, dy] = toMap(PLACES[key].x, PLACES[key].y);
    c.fillStyle = "#fff7e0"; c.beginPath(); c.arc(dx, dy, 3, 0, 7); c.fill();
  }
  const [qx, qy] = toMap(q.target[0], q.target[1]);
  const pulse = 6 + Math.sin(s.time * 5) * 2;
  c.strokeStyle = "#ffd94d"; c.lineWidth = 2.5;
  c.beginPath(); c.arc(qx, qy, pulse, 0, 7); c.stroke();
  c.fillStyle = "#ffd94d"; c.beginPath(); c.arc(qx, qy, 3.5, 0, 7); c.fill();
  const [px, py] = toMap(p.x, p.y);
  c.fillStyle = "#ff5d73"; c.strokeStyle = "#fff"; c.lineWidth = 2;
  c.beginPath(); c.arc(px, py, 5.5, 0, 7); c.fill(); c.stroke();
  label(c, "Emberfall Vale · M = map", mx + mw / 2, my + mh + 20, 13.5, "#ffe9b8");
  // Quest direction arrow when the target is off-screen.
  const tx = q.target[0] - s.camX, ty = q.target[1] - s.camY;
  if (tx < 40 || tx > VIEW.w - 40 || ty < 130 || ty > VIEW.h - 40) {
    const cx = clamp(tx, 56, VIEW.w - 56), cy = clamp(ty, 150, VIEW.h - 70);
    const ang = Math.atan2(ty - VIEW.h / 2, tx - VIEW.w / 2);
    c.save(); c.translate(cx, cy); c.rotate(ang);
    c.fillStyle = "#ffd94d"; c.strokeStyle = "rgba(24,20,14,.8)"; c.lineWidth = 2;
    c.beginPath(); c.moveTo(20, 0); c.lineTo(-12, -12); c.lineTo(-6, 0); c.lineTo(-12, 12); c.closePath();
    c.fill(); c.stroke(); c.restore();
    const metres = Math.round(Math.hypot(q.target[0] - p.x, q.target[1] - p.y) / 12);
    label(c, `${metres}m`, cx, cy + 34, 15, "#ffd94d");
  }
  // Inventory chips.
  const chips = [
    [`♥ Potion ×${s.potions}  [Q]`, "#e84a6f"],
    [`◉ ${s.gold} gold`, "#ffd94d"],
    [`⚔ ${s.swordTier >= 2 ? "Ember Blade" : "Vale Sword"}`, "#cfe8ff"],
  ];
  for (const item of ["sunherb", "moonpearl", "frostcrystal"]) {
    if (s.bag[item]) chips.push([`${ITEMS[item].glyph} ${ITEMS[item].name} ×${s.bag[item]}`, ITEMS[item].color]);
  }
  if (s.hasSunkey) chips.push(["🗝 Sunkey", "#ffd97d"]);
  let chipX = 18;
  c.font = "700 15px Georgia, serif";
  for (const [text, color] of chips) {
    const wdt = c.measureText(text).width + 26;
    if (chipX + wdt > VIEW.w - 18) break;
    c.fillStyle = "rgba(24,20,14,.78)"; rr(c, chipX, VIEW.h - 52, wdt, 36, 12); c.fill();
    c.strokeStyle = "rgba(255,217,125,.4)"; c.lineWidth = 1.5; rr(c, chipX, VIEW.h - 52, wdt, 36, 12); c.stroke();
    c.fillStyle = color; c.textAlign = "left"; c.fillText(text, chipX + 13, VIEW.h - 28);
    chipX += wdt + 10;
  }
  c.font = "700 13.5px Georgia, serif"; c.textAlign = "right";
  c.lineWidth = 4; c.strokeStyle = "rgba(24,20,14,.75)";
  const hint = "WASD move · Click/Space attack · E talk · F ride · Shift sprint · M map · P pause";
  c.strokeText(hint, VIEW.w - 18, VIEW.h - 64);
  c.fillStyle = "rgba(255,247,224,.9)"; c.fillText(hint, VIEW.w - 18, VIEW.h - 64);
  // Biome banner.
  if (s.bannerT > 0) {
    c.globalAlpha = clamp(s.bannerT, 0, 1);
    label(c, s.banner, VIEW.w / 2, 168, 40, "#fff7e0");
    c.globalAlpha = 1;
  }
  // Toast.
  if (s.toastT > 0) {
    c.globalAlpha = clamp(s.toastT, 0, 1);
    c.font = "700 19px Georgia, serif";
    const wdt = c.measureText(s.toast).width + 44;
    c.fillStyle = "rgba(24,20,14,.85)"; rr(c, VIEW.w / 2 - wdt / 2, 196, wdt, 42, 14); c.fill();
    c.strokeStyle = "rgba(255,217,125,.6)"; rr(c, VIEW.w / 2 - wdt / 2, 196, wdt, 42, 14); c.stroke();
    label(c, s.toast, VIEW.w / 2, 224, 19, "#ffe9b8");
    c.globalAlpha = 1;
  }
  // Boss bar.
  const boss = s.enemies.find((e) => e.kind === "warden" && e.hp > 0);
  if (boss && Math.hypot(boss.x - p.x, boss.y - p.y) < 900) {
    label(c, "⚔ THE STONE WARDEN ⚔", VIEW.w / 2, VIEW.h - 118, 24, "#ffb03a");
    bar(c, VIEW.w / 2 - 300, VIEW.h - 106, 600, 20, boss.hp / boss.maxHp, "#e86a2d");
    label(c, `${Math.ceil(boss.hp)} / ${boss.maxHp}`, VIEW.w / 2, VIEW.h - 90, 15);
  }
  // Dialogue box.
  if (s.dialogue) {
    const d = s.dialogue;
    c.fillStyle = "rgba(24,20,14,.92)"; rr(c, 190, VIEW.h - 208, 900, 132, 18); c.fill();
    c.strokeStyle = "#ffd97d"; c.lineWidth = 2.5; rr(c, 190, VIEW.h - 208, 900, 132, 18); c.stroke();
    c.fillStyle = d.hue; c.beginPath(); c.arc(258, VIEW.h - 142, 42, 0, 7); c.fill();
    c.fillStyle = "#f2c79b"; c.beginPath(); c.arc(258, VIEW.h - 148, 23, 0, 7); c.fill();
    c.fillStyle = d.hue; c.beginPath(); c.arc(258, VIEW.h - 154, 26, Math.PI, 0); c.fill();
    c.textAlign = "left"; c.fillStyle = "#ffd97d"; c.font = "900 24px Georgia, serif";
    c.fillText(d.name, 330, VIEW.h - 168);
    c.fillStyle = "#fff7e0"; c.font = "20px Georgia, serif";
    wrapText(c, d.lines[d.idx], 330, VIEW.h - 134, 720, 27);
    c.fillStyle = "#cfe8ff"; c.font = "700 15px Georgia, serif"; c.textAlign = "right";
    c.fillText(d.idx < d.lines.length - 1 ? "E / Click ▸" : "E / Click — close", 1058, VIEW.h - 92);
  }
}
function wrapText(c, text, x, y, maxW, lineH) {
  const words = text.split(" ");
  let line = "", yy = y;
  for (const w of words) {
    if (c.measureText(line + w).width > maxW && line) { c.fillText(line, x, yy); line = ""; yy += lineH; }
    line += w + " ";
  }
  c.fillText(line.trim(), x, yy);
}

// ---- overlays ----
function dim(c, alpha = 0.45) { c.fillStyle = `rgba(12,16,22,${alpha})`; c.fillRect(0, 0, VIEW.w, VIEW.h); }
export function drawStart(c, s) {
  dim(c, 0.28);
  const grad = c.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, "rgba(20,30,60,.35)"); grad.addColorStop(0.55, "rgba(0,0,0,0)"); grad.addColorStop(1, "rgba(16,20,14,.72)");
  c.fillStyle = grad; c.fillRect(0, 0, VIEW.w, VIEW.h);
  label(c, "✦  E M B E R F A L L   V A L E  ✦", VIEW.w / 2, 148, 72, "#fff3d6");
  label(c, "Five quests. One stolen crown. A whole valley to cross.", VIEW.w / 2, 196, 25, "#ffe9b8");
  const lines = [
    "Cross Whisperwood, Mirrorlake and the Frostmere Peaks,",
    "gather what the valley has lost, and break the Stone Warden",
    "in the Ruins of the Sunken Crown.",
  ];
  lines.forEach((ln, i) => label(c, ln, VIEW.w / 2, 244 + i * 30, 20, "#ffffff"));
  // Start button.
  const pulse = 1 + Math.sin(s.time * 3.4) * 0.02;
  c.save(); c.translate(VIEW.w / 2, 452); c.scale(pulse, pulse);
  c.fillStyle = "#b04a2f"; rr(c, -190, -40, 380, 80, 20); c.fill();
  c.strokeStyle = "#ffd97d"; c.lineWidth = 3; rr(c, -190, -40, 380, 80, 20); c.stroke();
  label(c, s.hasSave ? "▶  CONTINUE THE QUEST" : "▶  BEGIN THE QUEST", 0, 11, 29, "#fff7e0");
  c.restore();
  if (s.hasSave) label(c, "Press N for a new game", VIEW.w / 2, 522, 17, "#cfe8ff");
  c.fillStyle = "rgba(24,20,14,.82)"; rr(c, 240, 556, 800, 196, 18); c.fill();
  c.strokeStyle = "rgba(255,217,125,.5)"; c.lineWidth = 2; rr(c, 240, 556, 800, 196, 18); c.stroke();
  const controls = [
    ["WASD / Arrows", "walk the vale"], ["Mouse + Click / Space", "aim and swing your sword"],
    ["E", "talk, gather, open"], ["F", "ride Biscuit the horse"],
    ["Shift", "sprint (stamina)"], ["Q", "drink a berry potion"],
    ["M", "full map"], ["P / Esc", "pause"], ["H", "help"], ["R", "restart quest"],
  ];
  c.font = "17px Georgia, serif";
  controls.forEach(([k, v], i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 282 + col * 392, y = 594 + row * 32;
    c.textAlign = "left"; c.fillStyle = "#ffd97d"; c.font = "900 17px Georgia, serif"; c.fillText(k, x, y);
    c.fillStyle = "#fff7e0"; c.font = "16px Georgia, serif"; c.fillText(v, x + 172, y);
  });
  label(c, "An original open-world adventure · plays offline · about 10 minutes to the crown",
    VIEW.w / 2, 782, 15.5, "rgba(255,247,224,.9)");
}
export function drawPause(c, s) {
  dim(c, 0.55);
  label(c, "❚❚  PAUSED", VIEW.w / 2, 300, 54, "#fff3d6");
  label(c, QUESTS[s.stage].objective, VIEW.w / 2, 352, 21, "#ffe9b8");
  label(c, "P / Esc — resume      R — restart quest      M — map", VIEW.w / 2, 420, 20, "#ffffff");
  label(c, `Level ${s.level} · ${s.gold} gold · ${s.kills} creatures defeated · ${fmtTime(s.playTime)} played`,
    VIEW.w / 2, 466, 19, "#cfe8ff");
}
export function drawHelp(c) {
  dim(c, 0.62);
  c.fillStyle = "rgba(24,20,14,.94)"; rr(c, 300, 120, 680, 560, 20); c.fill();
  c.strokeStyle = "#ffd97d"; c.lineWidth = 2.5; rr(c, 300, 120, 680, 560, 20); c.stroke();
  label(c, "How to play Emberfall Vale", VIEW.w / 2, 182, 34, "#ffd97d");
  const rows = [
    "Follow the gold marker — it always points at your quest.",
    "Talk to people with E. A gold ! starts a quest, a green ? ends one.",
    "Gather glowing quest items by walking over them.",
    "Swing with Click or Space. Wolves circle, wraiths drift,",
    "the Warden's red ring means MOVE before he slams.",
    "Ride Biscuit (F at the stable) to cross the vale fast.",
    "Hearts and potions drop from creatures. Q drinks a potion.",
    "Night falls and weather turns — lamps and fireflies guide you.",
    "Your quest saves itself in this browser. H closes this help.",
  ];
  rows.forEach((r, i) => label(c, r, VIEW.w / 2, 240 + i * 40, 20, "#fff7e0"));
  label(c, "WASD move · Shift sprint · M map · P pause · R restart", VIEW.w / 2, 640, 18, "#cfe8ff");
}
export function drawMap(c, s) {
  dim(c, 0.6);
  const mw = 980, mh = 660, mx = (VIEW.w - mw) / 2, my = 56;
  c.fillStyle = "#e8dcc0"; rr(c, mx - 14, my - 14, mw + 28, mh + 74, 18); c.fill();
  c.strokeStyle = "#8a6a3f"; c.lineWidth = 4; rr(c, mx - 14, my - 14, mw + 28, mh + 74, 18); c.stroke();
  if (terrain) c.drawImage(terrain, mx, my, mw, mh);
  const toMap = (x, y) => [mx + (x / WORLD.w) * mw, my + (y / WORLD.h) * mh];
  for (const key of ["village", "forest", "lake", "snow", "desert", "ruin"]) {
    const [x, y] = toMap(PLACES[key].x, PLACES[key].y);
    c.fillStyle = "#b04a2f"; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill();
    c.strokeStyle = "#fff"; c.lineWidth = 2; c.stroke();
    label(c, PLACES[key].name, x, y - 16, 19, "#3a2a18");
  }
  const q = QUESTS[s.stage];
  const [qx, qy] = toMap(q.target[0], q.target[1]);
  c.strokeStyle = "#d4a437"; c.lineWidth = 4;
  c.beginPath(); c.arc(qx, qy, 16 + Math.sin(s.time * 5) * 4, 0, 7); c.stroke();
  label(c, "✦ quest", qx, qy + 38, 18, "#8a5a10");
  const [px, py] = toMap(s.player.x, s.player.y);
  c.fillStyle = "#ff5d73"; c.strokeStyle = "#fff"; c.lineWidth = 3;
  c.beginPath(); c.arc(px, py, 9, 0, 7); c.fill(); c.stroke();
  label(c, "you", px, py - 18, 17, "#8c2436");
  label(c, "Emberfall Vale — M or Esc to close", VIEW.w / 2, my + mh + 44, 21, "#5a4020");
}
export function fmtTime(sec) {
  const m = Math.floor(sec / 60), ss = Math.floor(sec % 60);
  return `${m}:${String(ss).padStart(2, "0")}`;
}
export function drawWin(c, s) {
  dim(c, 0.42);
  const grad = c.createRadialGradient(VIEW.w / 2, 330, 60, VIEW.w / 2, 330, 620);
  grad.addColorStop(0, "rgba(255,205,110,.5)"); grad.addColorStop(1, "rgba(255,205,110,0)");
  c.fillStyle = grad; c.fillRect(0, 0, VIEW.w, VIEW.h);
  label(c, "👑", VIEW.w / 2, 210, 92, "#ffd94d");
  label(c, "THE CROWN IS YOURS", VIEW.w / 2, 292, 62, "#fff3d6");
  label(c, "The Stone Warden crumbles. Emberfall Vale breathes again.", VIEW.w / 2, 340, 24, "#ffe9b8");
  c.fillStyle = "rgba(24,20,14,.88)"; rr(c, 390, 386, 500, 196, 18); c.fill();
  c.strokeStyle = "#ffd97d"; c.lineWidth = 2.5; rr(c, 390, 386, 500, 196, 18); c.stroke();
  const rows = [
    ["Time to the crown", fmtTime(s.playTime)],
    ["Hero level", String(s.level)],
    ["Creatures defeated", String(s.kills)],
    ["Gold gathered", String(s.gold)],
  ];
  rows.forEach(([k, v], i) => {
    c.textAlign = "left"; c.fillStyle = "#cfe8ff"; c.font = "20px Georgia, serif";
    c.fillText(k, 440, 436 + i * 40);
    c.textAlign = "right"; c.fillStyle = "#ffd97d"; c.font = "900 22px Georgia, serif";
    c.fillText(v, 840, 436 + i * 40);
  });
  label(c, "Enter — keep roaming the vale      R — new quest", VIEW.w / 2, 646, 21, "#ffffff");
}
export function drawDead(c, s) {
  dim(c, 0.62);
  label(c, "The vale dims…", VIEW.w / 2, 330, 56, "#e8ecf4");
  label(c, "You wake at the village well, quest and gold intact.", VIEW.w / 2, 384, 22, "#cfe8ff");
  label(c, "Enter — get up", VIEW.w / 2, 452, 22, "#ffd97d");
}
