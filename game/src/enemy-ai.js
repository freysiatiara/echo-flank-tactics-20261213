// Enemy AI: the Warden force hunts isolated units, uses cover and its own
// Echoes to flank, and finishes wounded prey — so positioning truly matters.
import { distance, moveUnit, previewAttack, reachableTiles, resolveAttack } from "./echo-flank-rules.js";
import { addLog, terrainAt } from "./map-and-squad.js";

function bestTargetFrom(game, foe, from) {
  let best = null;
  for (const prey of game.units) {
    if (!prey.alive || prey.side !== "ally") continue;
    if (Math.abs(prey.x - from.x) + Math.abs(prey.y - from.y) > foe.range) continue;
    const ghost = { ...foe, x: from.x, y: from.y };
    const preview = previewAttack(game, ghost, prey);
    const score = preview.hit * preview.dmg + (preview.lethal ? 500 : 0) + (prey.maxHp - prey.hp) * 4;
    if (!best || score > best.score) best = { prey, preview, score };
  }
  return best;
}

export function planEnemyActivation(game, foe) {
  // Score every reachable tile: a shot now beats a walk, cover and a flank
  // anchor beside the prey beat standing in the open.
  const options = [{ x: foe.x, y: foe.y }, ...[...reachableTiles(game, foe).keys()].map((k) => {
    const [x, y] = k.split(",").map(Number);
    return { x, y };
  })];
  let best = null;
  for (const tile of options) {
    const shot = bestTargetFrom(game, foe, tile);
    const terrain = terrainAt(game, tile.x, tile.y);
    const nearestPrey = Math.min(...game.units
      .filter((u) => u.alive && u.side === "ally")
      .map((u) => Math.abs(u.x - tile.x) + Math.abs(u.y - tile.y)));
    let score = -nearestPrey * 6 + (terrain.cover ? 18 : 0) + (terrain.hill ? 10 : 0);
    if (shot) score += 200 + shot.score;
    if (!best || score > best.score) best = { tile, shot, score };
  }
  return best;
}

export function runEnemyActivation(game, foe) {
  const plan = planEnemyActivation(game, foe);
  if (plan.tile.x !== foe.x || plan.tile.y !== foe.y) {
    moveUnit(game, foe, plan.tile.x, plan.tile.y);
  }
  const shot = bestTargetFrom(game, foe, foe);
  if (shot) {
    resolveAttack(game, foe, shot.prey);
  } else {
    addLog(game, `${foe.name} advances — no ally in range ${foe.range} yet. Its Echo waits behind it.`);
  }
  foe.acted = true;
  return plan;
}

export function describeThreat(game) {
  const foes = game.units.filter((u) => u.alive && u.side === "foe");
  const allies = game.units.filter((u) => u.alive && u.side === "ally");
  if (!foes.length || !allies.length) return "";
  const closest = Math.min(...foes.flatMap((f) => allies.map((a) => distance(f, a))));
  return closest <= 3 ? "The Warden force is in striking distance!" : "The Warden force is closing in.";
}
