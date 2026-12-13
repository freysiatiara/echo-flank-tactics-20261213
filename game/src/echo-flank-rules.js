// The Echo Flank rules: movement reach, attack range, damage preview with
// every modifier named, and resolving a shot so a miss always explains itself.
import { COLS, ROWS, addLog, rollPercent, terrainAt, unitAt } from "./map-and-squad.js";

export const key = (x, y) => x + "," + y;
export const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function reachableTiles(game, unit) {
  // Dijkstra over terrain costs; water and other units block the way.
  const best = new Map([[key(unit.x, unit.y), 0]]);
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
      const terrain = terrainAt(game, x, y);
      if (!terrain || terrain.blocks) continue;
      const occupant = unitAt(game, x, y);
      if (occupant && occupant.id !== unit.id) continue;
      const cost = cur.cost + terrain.cost;
      if (cost > unit.move) continue;
      if (best.has(key(x, y)) && best.get(key(x, y)) <= cost) continue;
      best.set(key(x, y), cost);
      frontier.push({ x, y, cost });
    }
  }
  best.delete(key(unit.x, unit.y));
  return best;
}

export function attackTiles(game, unit, from = unit) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const d = Math.abs(x - from.x) + Math.abs(y - from.y);
      if (d >= 1 && d <= unit.range) tiles.push({ x, y });
    }
  }
  return tiles;
}

export function flankAnchor(game, attacker, target) {
  // THE mechanic: a target beside any friendly unit or friendly Echo is flanked.
  for (const ally of game.units) {
    if (!ally.alive || ally.side !== attacker.side || ally.id === attacker.id) continue;
    if (distance(ally, target) === 1) return { kind: "ally", name: ally.name, x: ally.x, y: ally.y };
  }
  for (const echo of game.echoes) {
    if (echo.side !== attacker.side || echo.ownerId === attacker.id) continue;
    if (Math.abs(echo.x - target.x) + Math.abs(echo.y - target.y) === 1) {
      return { kind: "echo", name: echo.ownerName + "'s Echo", x: echo.x, y: echo.y };
    }
  }
  return null;
}

export function previewAttack(game, attacker, target) {
  const targetTerrain = terrainAt(game, target.x, target.y);
  const attackerTerrain = terrainAt(game, attacker.x, attacker.y);
  const flank = flankAnchor(game, attacker, target);
  const reasons = [`Base aim ${attacker.hit}%`];
  let hit = attacker.hit;
  let dmg = attacker.dmg;
  if (targetTerrain.cover) {
    hit -= targetTerrain.cover;
    reasons.push(`${targetTerrain.name} cover −${targetTerrain.cover}% hit`);
  }
  if (attackerTerrain.hill) {
    hit += 10; dmg += 1;
    reasons.push("Hill advantage +10% hit, +1 dmg");
  }
  if (flank) {
    hit += 15; dmg += 3;
    reasons.push(`ECHO FLANK via ${flank.name}: +15% hit, +3 dmg`);
  } else {
    reasons.push("No flank — move an ally or Echo beside the target for +3 dmg");
  }
  hit = Math.max(35, Math.min(95, hit));
  return {
    attacker, target, hit, dmg, flank, reasons,
    lethal: dmg >= target.hp,
    inRange: distance(attacker, target) <= attacker.range && distance(attacker, target) >= 1,
  };
}

export function moveUnit(game, unit, x, y) {
  // Moving leaves your Echo on the tile you stood on — the flank anchor.
  game.echoes = game.echoes.filter((e) => e.ownerId !== unit.id);
  game.echoes.push({ x: unit.x, y: unit.y, side: unit.side, ownerId: unit.id, ownerName: unit.name });
  unit.x = x; unit.y = y; unit.moved = true;
  const terrain = terrainAt(game, x, y);
  addLog(game, `${unit.name} moves to ${terrain.name} — an Echo stays behind as a flank anchor.`);
}

export function resolveAttack(game, attacker, target, forcedRoll = null) {
  const preview = previewAttack(game, attacker, target);
  const roll = forcedRoll === null ? rollPercent(game) : forcedRoll;
  game.flash = { x1: attacker.x, y1: attacker.y, x2: target.x, y2: target.y, at: Date.now() };
  if (roll < preview.hit) {
    target.hp -= preview.dmg;
    game.floaters.push({ x: target.x, y: target.y, text: `-${preview.dmg}`, color: "#ffd166", at: Date.now() });
    const flankText = preview.flank ? ` ECHO FLANK via ${preview.flank.name}!` : "";
    if (target.hp <= 0) {
      target.hp = 0; target.alive = false;
      game.echoes = game.echoes.filter((e) => e.ownerId !== target.id);
      if (attacker.side === "ally") game.kills++;
      addLog(game, `${attacker.name} hits ${target.name} for ${preview.dmg}.${flankText} ${target.name} falls!`);
    } else {
      addLog(game, `${attacker.name} hits ${target.name} for ${preview.dmg} (rolled ${roll} vs ${preview.hit}%).${flankText}`);
    }
    return { hit: true, dmg: preview.dmg, preview };
  }
  game.floaters.push({ x: target.x, y: target.y, text: "MISS", color: "#cfe8dc", at: Date.now() });
  const cover = terrainAt(game, target.x, target.y);
  const why = cover.cover
    ? `${cover.name} cover spoiled the shot`
    : preview.flank ? "even flanked, the blow went wide" : "no flank to steady the aim";
  addLog(game, `${attacker.name} misses ${target.name} (rolled ${roll} vs ${preview.hit}%) — ${why}.`);
  return { hit: false, dmg: 0, preview };
}

export function resolveHeal(game, healer, target) {
  const amount = Math.min(8, target.maxHp - target.hp);
  target.hp += amount;
  game.floaters.push({ x: target.x, y: target.y, text: `+${amount}`, color: "#7fe7c4", at: Date.now() });
  addLog(game, `${healer.name}'s lantern mends ${target.name} for ${amount} HP.`);
  return amount;
}

export function checkBattleEnd(game) {
  const foesAlive = game.units.some((u) => u.alive && u.side === "foe");
  const alliesAlive = game.units.some((u) => u.alive && u.side === "ally");
  if (!foesAlive) game.phase = "won";
  else if (!alliesAlive) game.phase = "lost";
  return game.phase === "won" || game.phase === "lost";
}
