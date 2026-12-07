// Every tuning number, colour and hotspot in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size. Ember walks on the path at GROUND_Y.

export const FIELD = { width: 1280, height: 720, groundY: 530, horizonY: 310 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Ember's walk speed in logical pixels per second, and her size. */
export const EMBER = { width: 34, height: 78, speed: 240, startX: 640 };

/** How close Ember must get to a hotspot before the interaction fires. */
export const REACH = 26;

export const PALETTE = {
  backdrop: '#0d1020',
  skyTop: '#1b2350',
  skyMid: '#5a3a6e',
  skyLow: '#e0784a',
  sun: '#ffd9a0',
  sunCore: '#fff3d6',
  seaFar: '#3d4a7a',
  seaNear: '#27335c',
  sand: '#c9a06b',
  sandDark: '#a9834f',
  grass: '#4a6b3a',
  rock: '#5c5468',
  rockDark: '#453f52',
  lighthouseWhite: '#f2ead8',
  lighthouseRed: '#b3402f',
  lighthouseDark: '#7a2a20',
  cottageWall: '#e8d5a8',
  cottageRoof: '#8a4a30',
  windowGlow: '#ffd27a',
  wood: '#6b4a2c',
  woodDark: '#4e3420',
  pierWood: '#7a5a38',
  boatHull: '#3f6b8a',
  boatTrim: '#d8c9a0',
  catOrange: '#d98a3d',
  catDark: '#8a5a24',
  emberCoat: '#2f6b8a',
  emberScarf: '#c23b2e',
  emberSkin: '#f2c9a0',
  emberHair: '#4a2f1d',
  text: '#f4ead8',
  muted: '#b8a98f',
  panel: '#141828ee',
  panelEdge: '#8a7a5a',
  gold: '#f2c94c',
  dialogueName: '#ffd27a',
  inventoryBg: '#1a1e30ee',
  inventoryEdge: '#5a5240',
  selected: '#f2c94c',
  hint: '#c9b98a',
};

export const FONT = 'Georgia, "Times New Roman", serif';
export const UI_FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best (fewest-moves) finish is kept between visits (this browser only). */
export const BEST_KEY = 'ember-lantern.best-moves';

/**
 * The hotspots, in the order the renderer draws their markers. Each one names the
 * rectangle a click must land in, where Ember stands to use it, and a short label
 * the hover tooltip shows. `walkX` is where Ember stops; `walkY` is always the path.
 */
export const HOTSPOTS = [
  { id: 'lamp', label: 'The lamp room', x: 128, y: 60, w: 64, h: 52, walkX: 160 },
  { id: 'door', label: 'Lighthouse door', x: 122, y: 390, w: 76, h: 96, walkX: 160 },
  { id: 'boat', label: 'Old fishing boat', x: 388, y: 466, w: 190, h: 76, walkX: 483 },
  { id: 'pool', label: 'Tide pool', x: 636, y: 506, w: 104, h: 44, walkX: 688 },
  { id: 'cat', label: 'Miso the cat', x: 806, y: 476, w: 76, h: 66, walkX: 844 },
  { id: 'window', label: 'Cottage window', x: 918, y: 392, w: 66, h: 76, walkX: 951 },
  { id: 'lantern', label: 'Pier lantern', x: 1062, y: 336, w: 44, h: 96, walkX: 1084 },
];

/** Inventory items, in the order they appear in the strip. */
export const ITEMS = {
  key: { id: 'key', name: 'Rusty Key', blurb: 'The keeper\u2019s key, green with age.' },
  oil: { id: 'oil', name: 'Oil Can', blurb: 'A full can of lamp oil.' },
  coin: { id: 'coin', name: 'Brass Coin', blurb: 'A shiny brass coin from the tide pool.' },
};
