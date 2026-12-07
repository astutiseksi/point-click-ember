// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. One painted dusk-harbour scene: a striped lighthouse
// with a lamp room, a warm-windowed cottage, a pier, a beached boat, a tide pool,
// Miso the cat, and Ember walking the path between them. Hotspots carry a small
// pulsing gold sparkle so they read as usable at a glance; hovering one draws a
// ring and its label. Text that holds a number is rebuilt only when it changes.

import { EMBER, FIELD, FONT, HOTSPOTS, ITEMS, PALETTE, UI_FONT } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_END = 'end';

/** The inventory strip and the dialogue box sit at the bottom of the playfield. */
const INVENTORY = { x: 24, y: 648, slot: 56, gap: 10, height: 56 };
const DIALOGUE = { x: 24, y: 564, width: 1232, height: 76 };
const HUD = { top: 18 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function wrapText(context, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line === '' ? word : `${line} ${word}`;
    if (context.measureText(test).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const movesLabel = cachedLabel('Moves ');
  const timeLabel = cachedLabel('');
  const bestLabel = cachedLabel('Best ');
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function font(size, serif) {
    const key = `${size}:${serif ? 's' : 'u'}`;
    if (!fonts.has(key)) fonts.set(key, `${serif ? 'italic ' : ''}${size}px ${serif ? FONT : UI_FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align, serif) {
    context.font = font(size, serif);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.fillText(value, x, y);
  }

  function ellipse(x, y, rx, ry) {
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function sparkle(x, y, size, alpha) {
    context.save();
    context.globalAlpha = alpha;
    context.fillStyle = PALETTE.gold;
    context.beginPath();
    context.moveTo(x, y - size);
    context.quadraticCurveTo(x, y, x + size, y);
    context.quadraticCurveTo(x, y, x, y + size);
    context.quadraticCurveTo(x, y, x - size, y);
    context.quadraticCurveTo(x, y, x, y - size);
    context.fill();
    context.restore();
  }

  // ---- the painted scene ----

  function drawSky(state, t) {
    const sky = context.createLinearGradient(0, 0, 0, FIELD.horizonY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.horizonY + 2);
    // The low sun, half down behind the sea.
    context.fillStyle = PALETTE.sunCore;
    ellipse(980, 288, 46, 46);
    context.fillStyle = PALETTE.sun;
    ellipse(980, 288, 70, 70);
    context.globalAlpha = 0.25;
    ellipse(980, 288, 110, 110);
    context.globalAlpha = 1;
    // Early stars, high up.
    context.fillStyle = '#e8e4ff';
    for (let i = 0; i < 40; i += 1) {
      const sx = (i * 173 + 41) % FIELD.width;
      const sy = (i * 97 + 13) % 100;
      context.globalAlpha = 0.25 + 0.45 * Math.abs(Math.sin(t * 0.7 + i));
      context.fillRect(sx, sy, 2, 2);
    }
    context.globalAlpha = 1;
    // Slow clouds.
    context.fillStyle = '#6b4a72';
    for (let i = 0; i < 4; i += 1) {
      const cx = ((i * 340 + t * (6 + i * 2)) % (FIELD.width + 320)) - 160;
      const cy = 60 + i * 36;
      ellipse(cx, cy, 90, 18);
      ellipse(cx + 50, cy + 8, 70, 14);
    }
    // The far headland, a dark silhouette.
    context.fillStyle = '#2c2a4a';
    context.beginPath();
    context.moveTo(0, FIELD.horizonY);
    context.lineTo(0, 250);
    context.quadraticCurveTo(120, 220, 260, 256);
    context.quadraticCurveTo(360, 282, 430, FIELD.horizonY);
    context.closePath();
    context.fill();
  }

  function drawSea(state, t) {
    const sea = context.createLinearGradient(0, FIELD.horizonY, 0, FIELD.groundY);
    sea.addColorStop(0, PALETTE.seaFar);
    sea.addColorStop(1, PALETTE.seaNear);
    context.fillStyle = sea;
    context.fillRect(0, FIELD.horizonY, FIELD.width, FIELD.groundY - FIELD.horizonY);
    // The sun's path on the water.
    context.fillStyle = 'rgba(255, 190, 110, 0.35)';
    context.beginPath();
    context.moveTo(920, FIELD.horizonY);
    context.lineTo(1040, FIELD.horizonY);
    context.lineTo(1120, FIELD.groundY);
    context.lineTo(840, FIELD.groundY);
    context.closePath();
    context.fill();
    // Wave strokes, drifting with the seeded waves.
    context.strokeStyle = 'rgba(220, 225, 255, 0.35)';
    context.lineWidth = 2;
    for (const wave of state.waves) {
      const x = ((wave.x + t * wave.speed) % (FIELD.width + 120)) - 60;
      const wobble = Math.sin(t * 1.4 + wave.phase) * 3;
      context.beginPath();
      context.moveTo(x, wave.y + wobble);
      context.quadraticCurveTo(x + wave.len / 2, wave.y - 5 + wobble, x + wave.len, wave.y + wobble);
      context.stroke();
    }
  }

  function drawGround() {
    const sand = context.createLinearGradient(0, FIELD.groundY - 60, 0, FIELD.height);
    sand.addColorStop(0, PALETTE.sand);
    sand.addColorStop(1, PALETTE.sandDark);
    context.fillStyle = sand;
    context.beginPath();
    context.moveTo(0, FIELD.groundY - 40);
    context.quadraticCurveTo(320, FIELD.groundY - 78, 640, FIELD.groundY - 52);
    context.quadraticCurveTo(960, FIELD.groundY - 30, FIELD.width, FIELD.groundY - 56);
    context.lineTo(FIELD.width, FIELD.height);
    context.lineTo(0, FIELD.height);
    context.closePath();
    context.fill();
    // Grass tufts and the worn path Ember walks.
    context.fillStyle = PALETTE.grass;
    for (let i = 0; i < 14; i += 1) {
      const gx = (i * 97 + 30) % FIELD.width;
      const gy = FIELD.groundY + 6 + ((i * 53) % 70);
      context.beginPath();
      context.moveTo(gx, gy);
      context.lineTo(gx + 4, gy - 12);
      context.lineTo(gx + 8, gy);
      context.closePath();
      context.fill();
    }
    context.fillStyle = 'rgba(120, 90, 50, 0.5)';
    context.beginPath();
    context.ellipse(640, 566, 560, 14, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawLighthouse(state) {
    const lit = state.flags.lampLit;
    const x = 96;
    // The beam, sweeping when the lamp burns.
    if (lit) {
      const angle = state.beamAngle;
      const bx = x + 64;
      const by = 80;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle) * 0.45;
      const beam = context.createLinearGradient(bx, by, bx + dx * 900, by + dy * 900);
      beam.addColorStop(0, 'rgba(255, 240, 180, 0.55)');
      beam.addColorStop(1, 'rgba(255, 240, 180, 0)');
      context.fillStyle = beam;
      context.beginPath();
      context.moveTo(bx, by - 14);
      context.lineTo(bx + dx * 900, by + dy * 900 - 90);
      context.lineTo(bx + dx * 900, by + dy * 900 + 90);
      context.lineTo(bx, by + 14);
      context.closePath();
      context.fill();
    }
    // Tower: white with red bands, tapering upward.
    context.fillStyle = PALETTE.lighthouseWhite;
    context.beginPath();
    context.moveTo(x, 500);
    context.lineTo(x + 24, 112);
    context.lineTo(x + 104, 112);
    context.lineTo(x + 128, 500);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.lighthouseRed;
    context.beginPath();
    context.moveTo(x + 8, 390);
    context.lineTo(x + 120, 390);
    context.lineTo(x + 116, 330);
    context.lineTo(x + 12, 330);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(x + 18, 230);
    context.lineTo(x + 110, 230);
    context.lineTo(x + 106, 170);
    context.lineTo(x + 22, 170);
    context.closePath();
    context.fill();
    // Gallery and lamp room.
    context.fillStyle = PALETTE.lighthouseDark;
    context.fillRect(x + 16, 100, 96, 14);
    context.fillStyle = lit ? PALETTE.windowGlow : '#2a2f45';
    context.fillRect(x + 28, 60, 72, 40);
    context.fillStyle = PALETTE.lighthouseDark;
    for (let i = 0; i < 4; i += 1) context.fillRect(x + 28 + i * 19, 60, 4, 40);
    context.beginPath();
    context.moveTo(x + 20, 60);
    context.lineTo(x + 64, 28);
    context.lineTo(x + 108, 60);
    context.closePath();
    context.fill();
    if (lit) {
      context.fillStyle = 'rgba(255, 210, 122, 0.5)';
      ellipse(x + 64, 80, 66, 34);
    }
    // The door: shut, or standing open once the key has turned.
    if (state.flags.doorOpen) {
      context.fillStyle = '#241a12';
      context.fillRect(x + 26, 390, 76, 96);
      context.fillStyle = PALETTE.windowGlow;
      context.fillRect(x + 34, 404, 60, 82);
      context.fillStyle = PALETTE.woodDark;
      context.fillRect(x + 92, 390, 14, 96);
    } else {
      context.fillStyle = PALETTE.woodDark;
      context.fillRect(x + 26, 390, 76, 96);
      context.fillStyle = PALETTE.wood;
      context.fillRect(x + 32, 396, 64, 84);
      context.fillStyle = PALETTE.gold;
      ellipse(x + 86, 438, 5, 5);
    }
  }

  function drawCottage(state, t) {
    const x = 880;
    const y = 388;
    // Chimney smoke, curling up.
    context.fillStyle = 'rgba(230, 225, 215, 0.4)';
    for (let i = 0; i < 4; i += 1) {
      const sy = y - 40 - i * 22 - ((t * 14 + i * 30) % 88);
      ellipse(x + 118 + Math.sin(t + i) * 8, sy, 12 - i, 9 - i);
    }
    context.fillStyle = PALETTE.cottageWall;
    context.fillRect(x, y, 220, 112);
    context.fillStyle = PALETTE.cottageRoof;
    context.beginPath();
    context.moveTo(x - 16, y);
    context.lineTo(x + 110, y - 72);
    context.lineTo(x + 236, y);
    context.closePath();
    context.fill();
    // The warm window, with the oil can on its sill until Ember takes it.
    context.fillStyle = PALETTE.windowGlow;
    context.fillRect(x + 38, y + 22, 66, 76);
    context.fillStyle = PALETTE.woodDark;
    context.fillRect(x + 68, y + 22, 6, 76);
    context.fillRect(x + 38, y + 56, 66, 6);
    if (!state.flags.oilTaken) {
      context.fillStyle = '#3a3f55';
      context.fillRect(x + 76, y + 76, 20, 16);
      context.fillRect(x + 94, y + 70, 8, 8);
    }
    // Door and a flower box.
    context.fillStyle = PALETTE.woodDark;
    context.fillRect(x + 148, y + 34, 52, 78);
    context.fillStyle = '#c25a7a';
    ellipse(x + 30, y + 108, 14, 6);
    ellipse(x + 52, y + 108, 14, 6);
    context.fillStyle = PALETTE.grass;
    context.fillRect(x + 16, y + 108, 52, 6);
  }

  function drawPier() {
    // The pier runs from the sand out over the sea.
    context.fillStyle = PALETTE.pierWood;
    context.beginPath();
    context.moveTo(1060, 440);
    context.lineTo(1230, 360);
    context.lineTo(1230, 382);
    context.lineTo(1060, 462);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.woodDark;
    for (let i = 0; i < 5; i += 1) {
      const px = 1072 + i * 36;
      const py = 438 - i * 16;
      context.fillRect(px, py, 6, 34);
    }
    // The pier lantern, dark until the lighthouse burns again.
    context.fillStyle = PALETTE.woodDark;
    context.fillRect(1080, 336, 8, 104);
    context.fillStyle = '#2a2f45';
    context.fillRect(1066, 312, 36, 28);
    context.fillStyle = PALETTE.gold;
    ellipse(1084, 326, 4, 4);
  }

  function drawBoat(state) {
    const x = 388;
    const y = 466;
    context.fillStyle = PALETTE.boatHull;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + 190, y);
    context.lineTo(x + 168, y + 44);
    context.lineTo(x + 22, y + 44);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.boatTrim;
    context.fillRect(x + 6, y + 8, 178, 6);
    // Mast and a furled sail.
    context.fillStyle = PALETTE.woodDark;
    context.fillRect(x + 88, y - 84, 7, 88);
    context.fillStyle = '#e8ddc0';
    context.beginPath();
    context.moveTo(x + 95, y - 80);
    context.lineTo(x + 140, y - 10);
    context.lineTo(x + 95, y - 10);
    context.closePath();
    context.fill();
    // The glint under the thwart, until the key is taken.
    if (!state.flags.keyTaken) {
      context.fillStyle = PALETTE.gold;
      sparkle(x + 130, y + 18, 9, 0.9);
    }
  }

  function drawPool(state) {
    context.fillStyle = '#7a9ab8';
    ellipse(688, 528, 52, 20);
    context.fillStyle = '#5a7a9a';
    ellipse(688, 530, 44, 15);
    if (!state.flags.coinTaken) {
      context.fillStyle = PALETTE.gold;
      ellipse(688, 524, 8, 8);
      context.fillStyle = '#fff3d6';
      ellipse(686, 522, 3, 3);
    }
    context.fillStyle = PALETTE.rock;
    ellipse(646, 536, 12, 7);
    ellipse(730, 538, 10, 6);
  }

  function drawCat(state, t) {
    const x = 844;
    const y = 522;
    // The rock Miso sits on.
    context.fillStyle = PALETTE.rock;
    ellipse(x, y + 18, 46, 16);
    context.fillStyle = PALETTE.rockDark;
    ellipse(x, y + 20, 38, 11);
    // Body, head, ears, tail — a ginger cat, curled and watching.
    context.fillStyle = PALETTE.catOrange;
    ellipse(x, y, 26, 20);
    ellipse(x - 4, y - 22, 16, 15);
    context.beginPath();
    context.moveTo(x - 16, y - 30);
    context.lineTo(x - 12, y - 42);
    context.lineTo(x - 6, y - 31);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(x + 8, y - 31);
    context.lineTo(x + 14, y - 42);
    context.lineTo(x + 18, y - 30);
    context.closePath();
    context.fill();
    // Tail, swishing slowly; faster while she purrs.
    const wag = Math.sin(t * (state.catPurr > 0 ? 6 : 1.4)) * 8;
    context.strokeStyle = PALETTE.catOrange;
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(x + 24, y + 8);
    context.quadraticCurveTo(x + 44, y + 2, x + 40 + wag, y - 14);
    context.stroke();
    // Eyes, half-closed when purring.
    context.fillStyle = '#2a2018';
    if (state.catPurr > 0) {
      context.fillRect(x - 12, y - 24, 6, 2);
      context.fillRect(x + 2, y - 24, 6, 2);
    } else {
      ellipse(x - 9, y - 24, 3, 4);
      ellipse(x + 5, y - 24, 3, 4);
    }
    // A purr bubble when she has just been fed.
    if (state.catPurr > 0) {
      context.fillStyle = PALETTE.text;
      text('purr…', x + 34, y - 44, 16, PALETTE.text, 'left', true);
    }
  }

  function drawEmber(state) {
    const ember = state.ember;
    const bob = ember.walking ? Math.abs(Math.sin(ember.bob)) * 4 : 0;
    const x = ember.x;
    const y = FIELD.groundY + 30 - bob;
    // Shadow.
    context.fillStyle = 'rgba(40, 25, 15, 0.35)';
    ellipse(x, FIELD.groundY + 32, 22, 6);
    // Coat, scarf, head, hair — a small figure who reads by silhouette.
    context.fillStyle = PALETTE.emberCoat;
    roundRect(x - 13, y - 44, 26, 40, 8);
    context.fill();
    context.fillStyle = PALETTE.emberScarf;
    context.fillRect(x - 14, y - 46, 28, 9);
    context.beginPath();
    context.moveTo(x - 6 * ember.facing, y - 38);
    context.lineTo(x - 26 * ember.facing, y - 22 + Math.sin(ember.bob) * 2);
    context.lineTo(x - 20 * ember.facing, y - 16);
    context.lineTo(x - 2 * ember.facing, y - 30);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.emberSkin;
    ellipse(x, y - 54, 11, 12);
    context.fillStyle = PALETTE.emberHair;
    context.beginPath();
    context.arc(x, y - 56, 12, Math.PI, 0);
    context.fill();
    context.fillRect(x - 12, y - 58, 5, 18);
    context.fillRect(x + 7, y - 58, 5, 18);
    // Legs, stepping while she walks.
    context.fillStyle = '#2a2018';
    const stepSwing = ember.walking ? Math.sin(ember.bob) * 6 : 0;
    context.fillRect(x - 9 + stepSwing, y - 6, 7, 8);
    context.fillRect(x + 2 - stepSwing, y - 6, 7, 8);
  }

  function drawFireflies(state, t) {
    for (const fly of state.fireflies) {
      const fx = fly.x + Math.sin(t * fly.speed + fly.phase) * 14;
      const fy = fly.y + Math.cos(t * fly.speed * 0.8 + fly.phase) * 8;
      const glow = 0.35 + 0.55 * Math.abs(Math.sin(t * 1.8 + fly.phase));
      context.fillStyle = `rgba(255, 230, 130, ${glow.toFixed(2)})`;
      ellipse(fx, fy, fly.size, fly.size);
      context.fillStyle = `rgba(255, 230, 130, ${(glow * 0.25).toFixed(2)})`;
      ellipse(fx, fy, fly.size * 3, fly.size * 3);
    }
  }

  function drawHotspotMarkers(state, t, hoverId) {
    for (const spot of HOTSPOTS) {
      const cx = spot.x + spot.w / 2;
      const cy = spot.y - 14;
      const pulse = 0.55 + 0.35 * Math.sin(t * 2.4 + spot.x);
      sparkle(cx, cy, 10, pulse);
      if (hoverId === spot.id) {
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = 3;
        roundRect(spot.x - 4, spot.y - 4, spot.w + 8, spot.h + 8, 10);
        context.stroke();
      }
    }
  }

  function drawItemIcon(id, x, y, size) {
    const s = size / 40;
    context.save();
    context.translate(x, y);
    context.scale(s, s);
    if (id === 'key') {
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 4;
      context.beginPath();
      context.arc(12, 14, 8, 0, Math.PI * 2);
      context.stroke();
      context.beginPath();
      context.moveTo(19, 20);
      context.lineTo(32, 33);
      context.stroke();
      context.beginPath();
      context.moveTo(27, 28);
      context.lineTo(32, 23);
      context.moveTo(30, 31);
      context.lineTo(35, 26);
      context.stroke();
    } else if (id === 'oil') {
      context.fillStyle = '#8a93a8';
      context.fillRect(8, 14, 22, 18);
      context.fillRect(28, 10, 8, 8);
      context.beginPath();
      context.moveTo(30, 18);
      context.lineTo(38, 8);
      context.lineTo(38, 20);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.gold;
      ellipse(19, 23, 5, 5);
    } else if (id === 'coin') {
      context.fillStyle = PALETTE.gold;
      context.beginPath();
      context.arc(20, 20, 13, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#a8842a';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(20, 20, 9, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = '#a8842a';
      text('B', 20, 27, 16, '#a8842a', 'center');
    }
    context.restore();
  }

  function drawInventory(state) {
    context.fillStyle = PALETTE.inventoryBg;
    roundRect(INVENTORY.x, INVENTORY.y, 400, INVENTORY.height, 10);
    context.fill();
    context.strokeStyle = PALETTE.inventoryEdge;
    context.lineWidth = 1;
    roundRect(INVENTORY.x, INVENTORY.y, 400, INVENTORY.height, 10);
    context.stroke();
    text('Pack', INVENTORY.x + 12, INVENTORY.y + 34, 15, PALETTE.muted, 'left');
    let slotX = INVENTORY.x + 62;
    for (const id of ['key', 'oil', 'coin']) {
      const owned = state.inventory.includes(id);
      context.fillStyle = owned ? '#2a3048' : '#141828';
      roundRect(slotX, INVENTORY.y + 8, INVENTORY.slot, INVENTORY.slot - 16, 8);
      context.fill();
      if (state.selected === id) {
        context.strokeStyle = PALETTE.selected;
        context.lineWidth = 2;
        roundRect(slotX, INVENTORY.y + 8, INVENTORY.slot, INVENTORY.slot - 16, 8);
        context.stroke();
      }
      if (owned) drawItemIcon(id, slotX + 8, INVENTORY.y + 8, 40);
      slotX += INVENTORY.slot + INVENTORY.gap;
    }
    const selected = state.selected !== null ? ITEMS[state.selected] : null;
    text(
      selected ? `${selected.name} — ${selected.blurb}` : 'Click an object, then click where to use it.',
      INVENTORY.x + 430,
      INVENTORY.y + 34,
      16,
      selected ? PALETTE.text : PALETTE.muted,
      'left',
      true,
    );
  }

  function drawDialogue(state) {
    if (state.dialogue.text === '') return;
    context.fillStyle = PALETTE.panel;
    roundRect(DIALOGUE.x, DIALOGUE.y, DIALOGUE.width, DIALOGUE.height, 12);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    roundRect(DIALOGUE.x, DIALOGUE.y, DIALOGUE.width, DIALOGUE.height, 12);
    context.stroke();
    text(state.dialogue.speaker, DIALOGUE.x + 20, DIALOGUE.y + 24, 17, PALETTE.dialogueName, 'left');
    context.font = font(19, true);
    const lines = wrapText(context, state.dialogue.text, DIALOGUE.width - 40);
    for (let i = 0; i < Math.min(lines.length, 2); i += 1) {
      text(lines[i], DIALOGUE.x + 20, DIALOGUE.y + 48 + i * 22, 19, PALETTE.text, 'left', true);
    }
  }

  function drawHud(state, muted) {
    text('Relight the lighthouse before dark', 24, HUD.top + 20, 18, PALETTE.text, 'left');
    const done = (state.flags.doorOpen ? 1 : 0) + (state.flags.lampLit ? 1 : 0);
    text(`Lantern ${done}/2  ·  Key ${state.flags.keyTaken ? '✓' : '·'}  ·  Oil ${state.flags.oilTaken ? '✓' : '·'}`, 24, HUD.top + 44, 15, PALETTE.hint, 'left');
    text(movesLabel(state.moves), FIELD.width - 24, HUD.top + 20, 18, PALETTE.text, 'right');
    text(muted ? 'Sound off (M)' : 'Sound on (M)', FIELD.width - 24, HUD.top + 44, 15, PALETTE.muted, 'right');
  }

  function drawHoverLabel(hoverId, mouse) {
    if (hoverId === null || mouse === null) return;
    const spot = HOTSPOTS.find((item) => item.id === hoverId);
    if (spot === undefined) return;
    context.font = font(16, false);
    const width = context.measureText(spot.label).width + 20;
    const x = Math.min(Math.max(8, mouse.x - width / 2), FIELD.width - width - 8);
    const y = Math.max(8, mouse.y - 34);
    context.fillStyle = '#141828ee';
    roundRect(x, y, width, 26, 8);
    context.fill();
    text(spot.label, x + 10, y + 18, 16, PALETTE.text, 'left');
  }

  function drawPanel(title, lines, prompt, stats) {
    const width = 640;
    const height = 150 + lines.length * 34 + (stats !== null ? 40 : 0);
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(10, 12, 24, 0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(x, y, width, height, 16);
    context.stroke();
    text(title, FIELD.width / 2, y + 66, 44, PALETTE.text, 'center', true);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 116 + i * 34, 20, PALETTE.muted, 'center', true);
    }
    if (stats !== null) text(stats, FIELD.width / 2, y + 116 + lines.length * 34, 20, PALETTE.gold, 'center');
    text(prompt, FIELD.width / 2, y + height - 30, 20, PALETTE.gold, 'center');
  }

  /** Paint one frame: the scene, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, hoverId, mouse, muted) {
    const t = state.elapsed;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state, t);
    drawSea(state, t);
    drawGround();
    drawPier();
    drawLighthouse(state);
    drawCottage(state, t);
    drawBoat(state);
    drawPool(state);
    drawCat(state, t);
    drawEmber(state);
    drawFireflies(state, t);
    if (screen === SCREEN_TITLE) {
      drawPanel(
        'Ember & the Last Lantern',
        ['A point-and-click tale of one small keeper, one dark lighthouse,', 'and a cat who knows where everything is hidden.'],
        'Click to begin',
        null,
      );
      return;
    }
    drawHotspotMarkers(state, t, hoverId);
    drawHud(state, muted);
    drawDialogue(state);
    drawInventory(state);
    drawHoverLabel(hoverId, mouse);
    if (screen === SCREEN_END) {
      const minutes = Math.floor(state.finishedAt / 60);
      const seconds = Math.floor(state.finishedAt % 60);
      const stats = `Finished in ${state.moves} moves · ${minutes}:${String(seconds).padStart(2, '0')}${best > 0 ? `  ·  Best ${best} moves` : ''}`;
      drawPanel(
        'The light is back!',
        ['The beam sweeps out over the water, and the boats turn for home.', 'Miso purrs from her rock. Somewhere, the keeper smiles.'],
        'Click to play again',
        stats,
      );
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view };
}
