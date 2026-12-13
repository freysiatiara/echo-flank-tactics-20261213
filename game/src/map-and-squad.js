// Map, terrain and squad definitions for Echo Flank Tactics.
// Terrain changes the plan: forest and ruins are cover, hills shoot farther,
// water splits the causeway so the bridge and the shallows decide the fight.

export const COLS = 11;
export const ROWS = 8;
export const TILE = 62;

export const TERRAIN = {
  ".": { name: "Meadow", cover: 0, blocks: false, cost: 1 },
  f: { name: "Pine forest", cover: 25, blocks: false, cost: 2 },
  r: { name: "Old ruins", cover: 25, blocks: false, cost: 1 },
  h: { name: "Hill", cover: 0, blocks: false, cost: 2, hill: true },
  "~": { name: "River", cover: 0, blocks: true, cost: 99 },
  b: { name: "Bridge", cover: 0, blocks: false, cost: 1 },
};

export const MAPS = [
  {
    name: "Map 1 · Sunken Causeway",
    objective: "OBJECTIVE: Defeat the Warden force (5) · your squad of 4 must survive",
    rows: [
      "....f~~.f..",
      ".hh..~~..r.",
      "....fbb.f..",
      ".r...~~..h.",
      "....f~~.ff.",
      ".ff..~~....",
      "....h~~.r..",
      "..f..~~..f.",
    ],
  },
  {
    name: "Map 2 · Lantern Hollow",
    objective: "OBJECTIVE: Break the Hollow guard (6) among the pines",
    rows: [
      ".ff....ff..",
      "...rr..h.f.",
      ".h..ff.....",
      "....~~.rr..",
      ".ff.~~...h.",
      ".....bb.f..",
      ".r..ff.....",
      "..h....ffr.",
    ],
  },
];

function unit(id, name, cls, side, x, y, hp, move, range, dmg, hit, speed, glyph, color, ability) {
  return {
    id, name, cls, side, x, y, hp, maxHp: hp, move, range, dmg, hit, speed,
    glyph, color, ability, alive: true, moved: false, acted: false,
  };
}

export function startingSquad(mapIndex) {
  const shift = mapIndex === 1 ? 1 : 0;
  return [
    unit("mira", "Mira", "Vanguard · blade", "ally", 1, 3, 26, 4, 1, 9, 88, 7, "⚔", "#ffd166",
      "Blade: range 1, heavy 9 dmg. Her Echo makes the perfect flank anchor."),
    unit("tovin", "Tovin", "Ranger · longbow", "ally", 0, 1, 18, 3, 3, 7, 82, 9, "➹", "#7fe7c4",
      "Longbow: range 3. From a hill he hits +10% for +1 dmg."),
    unit("sella", "Sella", "Lantern Keeper · heal", "ally", 0, 6, 17, 3, 2, 5, 84, 6, "✦", "#ffb3d9",
      "Lantern: click a wounded ally in range 2 to heal 8, or zap a foe for 5."),
    unit("pip", "Pip", "Skirmisher · darts", "ally", 1, 5, 19, 5, 2, 6, 86, 11, "◆", "#9fd6ff",
      "Darts: move 5, range 2. Fastest on the field — drop an Echo, then flank."),
    unit("brute", "Ghor", "Husk Brute", "foe", 9, 3, 30, 3, 1, 10, 80, 5, "♜", "#ff8a8a",
      "A wall of husk and iron. Flank him or he will not fall."),
    unit("spitter", "Vess", "Spitter", "foe", 10, 1, 17, 3, 3, 6, 80, 8, "☣", "#c3f26d",
      "Spits acid at range 3. Forest cover blunts her aim."),
    unit("stalker", "Nyx", "Stalker", "foe", 8, 6, 19, 5, 1, 8, 88, 10, "☾", "#d3b8ff",
      "Fast and cruel. She hunts whoever stands alone, without an Echo."),
    unit("warden", "Warden Kael", "Warden Captain", "foe", 9, 4 + shift, 26, 3, 2, 8, 86, 7, "♞", "#ffb26d",
      "The captain. His crossbow punishes units caught on the bridge."),
    unit("acolyte", "Rook", "Husk Acolyte", "foe", 10, 6, 16, 3, 2, 6, 82, 6, "♟", "#f2e38a",
      "A lesser husk with a sling. Easy prey for an Echo flank."),
    ...(mapIndex === 1
      ? [unit("second", "Moth", "Hollow Stalker", "foe", 8, 0, 19, 5, 1, 8, 88, 10, "☾", "#d3b8ff",
          "A second stalker haunts the hollow pines.")]
      : []),
  ];
}

export function newGame(mapIndex = 0, seed = 7) {
  const units = startingSquad(mapIndex);
  return {
    mapIndex,
    rows: MAPS[mapIndex].rows,
    units,
    echoes: [], // {x, y, side, ownerId, ownerName} — where a unit last stood
    round: 1,
    order: [],
    turnIndex: 0,
    phase: "player", // player | enemy | won | lost
    selectedId: null,
    cursor: { x: 1, y: 3 },
    hover: null,
    log: [],
    floaters: [],
    flash: null,
    rngState: seed * 2654435761 % 4294967296,
    kills: 0,
    startedAt: Date.now(),
  };
}

export function activeUnit(game) {
  return game.units.find((u) => u.id === game.order[game.turnIndex]) || null;
}

export function unitAt(game, x, y) {
  return game.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function terrainAt(game, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return TERRAIN[game.rows[y][x]];
}

export function rollPercent(game) {
  // Small deterministic LCG so a seeded screenshot always tells the same story.
  game.rngState = (game.rngState * 1664525 + 1013904223) % 4294967296;
  return Math.floor((game.rngState / 4294967296) * 100);
}

export function addLog(game, text) {
  game.log.unshift(text);
  game.log = game.log.slice(0, 9);
}

export function buildTurnOrder(game) {
  game.order = game.units
    .filter((u) => u.alive)
    .sort((a, b) => b.speed - a.speed || a.name.localeCompare(b.name))
    .map((u) => u.id);
  game.turnIndex = 0;
}
