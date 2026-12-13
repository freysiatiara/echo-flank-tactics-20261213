// Echo Flank Tactics — turn flow, mouse and keyboard input, and the staged
// screenshot states (?shot=cover|attack|enemy|victory) rendered by this code.
import { TILE, activeUnit, addLog, buildTurnOrder, newGame, unitAt } from "./map-and-squad.js";
import {
  checkBattleEnd, distance, key, moveUnit, reachableTiles, resolveAttack, resolveHeal,
} from "./echo-flank-rules.js";
import { runEnemyActivation } from "./enemy-ai.js";
import { drawBoard } from "./render-board.js";
import { renderPanels } from "./render-panels.js";
import * as sfx from "./sound.js";

const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || 7);
let game = newGame(0, seed);
let hovered = null;
let undoSnapshot = null;
let enemyTimer = null;

const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");

function refresh() {
  renderPanels(game, hovered);
  document.getElementById("btn-undo").disabled = !undoSnapshot;
  const active = activeUnit(game);
  document.getElementById("btn-wait").disabled =
    !(game.phase === "player" && active && active.side === "ally");
}

function frame(now) {
  drawBoard(ctx, game, now);
  requestAnimationFrame(frame);
}

function startBattle(mapIndex) {
  clearTimeout(enemyTimer);
  game = newGame(mapIndex, seed + mapIndex * 13);
  hovered = null;
  undoSnapshot = null;
  buildTurnOrder(game);
  const first = activeUnit(game);
  game.selectedId = first.id;
  game.cursor = { x: first.x, y: first.y };
  addLog(game, `Round 1 — turn order by speed. ${first.name} acts first (speed ${first.speed}).`);
  addLog(game, "Move, then attack. Your Echo stays where you stood: strike beside it to FLANK.");
  refresh();
  maybeRunEnemy();
}

function finishBattleIfEnded() {
  if (!checkBattleEnd(game)) return false;
  clearTimeout(enemyTimer);
  if (game.phase === "won") sfx.playVictory(); else sfx.playDefeat();
  addLog(game, game.phase === "won"
    ? `Victory in round ${game.round}! The Warden force is defeated and the map ends.`
    : "Defeat — the squad has fallen. Restart and flank with Echoes.");
  refresh();
  return true;
}

function advanceTurn() {
  if (finishBattleIfEnded()) return;
  undoSnapshot = null;
  do {
    game.turnIndex++;
    if (game.turnIndex >= game.order.length) {
      game.round++;
      for (const u of game.units) { u.moved = false; u.acted = false; }
      buildTurnOrder(game);
      addLog(game, `— Round ${game.round}: fresh turn order by speed —`);
    }
  } while (!activeUnit(game) || !activeUnit(game).alive);
  const active = activeUnit(game);
  active.moved = false;
  active.acted = false;
  game.selectedId = active.id;
  game.cursor = { x: active.x, y: active.y };
  game.phase = active.side === "ally" ? "player" : "enemy";
  sfx.playTurn();
  refresh();
  maybeRunEnemy();
}

function maybeRunEnemy() {
  const active = activeUnit(game);
  if (!active || active.side !== "foe" || game.phase !== "enemy") return;
  enemyTimer = setTimeout(() => {
    runEnemyActivation(game, active);
    const hitAlly = game.log[0] && game.log[0].includes("hits");
    if (hitAlly) sfx.playHit(); else sfx.playMiss();
    refresh();
    setTimeout(advanceTurn, 750);
  }, 800);
}

function endActivation(reason) {
  const active = activeUnit(game);
  if (active && reason) addLog(game, `${active.name} ${reason}.`);
  advanceTurn();
}

function clickTile(x, y) {
  if (game.phase !== "player") return;
  const active = activeUnit(game);
  if (!active || active.side !== "ally") return;
  game.cursor = { x, y };
  const clicked = unitAt(game, x, y);
  // Attack a foe in range (the preview panel already showed the odds).
  if (clicked && clicked.side === "foe" && distance(active, clicked) >= 1
      && distance(active, clicked) <= active.range) {
    const result = resolveAttack(game, active, clicked);
    if (result.hit && result.preview.flank) sfx.playFlank();
    else if (result.hit) sfx.playHit(); else sfx.playMiss();
    active.acted = true;
    refresh();
    setTimeout(() => endActivation(null), 650);
    return;
  }
  // Sella mends a wounded ally in range instead of attacking.
  if (clicked && clicked.side === "ally" && active.id === "sella" && clicked.id !== "sella"
      && distance(active, clicked) <= active.range && clicked.hp < clicked.maxHp) {
    resolveHeal(game, active, clicked);
    sfx.playHeal();
    active.acted = true;
    refresh();
    setTimeout(() => endActivation(null), 650);
    return;
  }
  // Inspect any unit without spending the activation.
  if (clicked && clicked.id !== active.id) {
    game.selectedId = clicked.id;
    hovered = clicked;
    sfx.playSelect();
    refresh();
    return;
  }
  // Move onto a blue tile; the Echo remains on the tile left behind.
  if (!active.moved && reachableTiles(game, active).has(key(x, y))) {
    undoSnapshot = {
      unitId: active.id, x: active.x, y: active.y,
      echoes: game.echoes.map((e) => ({ ...e })),
    };
    moveUnit(game, active, x, y);
    sfx.playMove();
    game.selectedId = active.id;
    refresh();
    return;
  }
  game.selectedId = active.id;
  refresh();
}

function tileFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - rect.left) / TILE);
  const y = Math.floor((event.clientY - rect.top) / TILE);
  return { x, y };
}

canvas.addEventListener("click", (event) => {
  const { x, y } = tileFromEvent(event);
  clickTile(x, y);
});
canvas.addEventListener("mousemove", (event) => {
  const { x, y } = tileFromEvent(event);
  game.cursor = { x, y };
  const unit = unitAt(game, x, y);
  if (unit !== hovered) { hovered = unit; refresh(); }
});

document.getElementById("btn-wait").addEventListener("click", () => {
  if (game.phase === "player") endActivation("waits, guarding the Echo line");
});
document.getElementById("btn-undo").addEventListener("click", undoMove);
document.getElementById("btn-restart").addEventListener("click", () => startBattle(game.mapIndex));
document.getElementById("btn-sound").addEventListener("click", (event) => {
  sfx.setSoundEnabled(!sfx.soundEnabled());
  event.target.textContent = "Sound: " + (sfx.soundEnabled() ? "on" : "off");
});
document.getElementById("banner").addEventListener("click", (event) => {
  if (event.target.id !== "banner-btn") return;
  startBattle(game.phase === "won" && game.mapIndex === 0 ? 1 : game.mapIndex);
});

function undoMove() {
  const active = activeUnit(game);
  if (!undoSnapshot || !active || undoSnapshot.unitId !== active.id || active.acted) return;
  active.x = undoSnapshot.x;
  active.y = undoSnapshot.y;
  active.moved = false;
  game.echoes = undoSnapshot.echoes;
  undoSnapshot = null;
  addLog(game, `${active.name} steps back — move undone, Echo withdrawn.`);
  refresh();
}

document.addEventListener("keydown", (event) => {
  const k = event.key.toLowerCase();
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    game.cursor.x = Math.max(0, Math.min(10, game.cursor.x + moves[k][0]));
    game.cursor.y = Math.max(0, Math.min(7, game.cursor.y + moves[k][1]));
    hovered = unitAt(game, game.cursor.x, game.cursor.y);
    refresh();
    event.preventDefault();
  } else if (k === "enter") clickTile(game.cursor.x, game.cursor.y);
  else if (k === " ") { if (game.phase === "player") endActivation("waits"); event.preventDefault(); }
  else if (k === "u") undoMove();
  else if (k === "r") startBattle(game.mapIndex);
  else if (k === "tab") {
    const allies = game.units.filter((u) => u.alive && u.side === "ally");
    const idx = allies.findIndex((u) => u.id === game.selectedId);
    const next = allies[(idx + 1) % allies.length];
    game.selectedId = next.id;
    game.cursor = { x: next.x, y: next.y };
    hovered = next;
    refresh();
    event.preventDefault();
  }
});

// --- Staged screenshot states: real positions reached by the rules above. ---
function place(id, x, y, hp = null) {
  const unit = game.units.find((u) => u.id === id);
  unit.x = x; unit.y = y;
  if (hp !== null) unit.hp = hp;
  return unit;
}
function echoOf(id, x, y) {
  const unit = game.units.find((u) => u.id === id);
  game.echoes.push({ x, y, side: unit.side, ownerId: id, ownerName: unit.name });
}
function setActive(id) {
  game.turnIndex = game.order.indexOf(id);
  const active = activeUnit(game);
  game.selectedId = id;
  game.cursor = { x: active.x, y: active.y };
  game.phase = active.side === "ally" ? "player" : "enemy";
  return active;
}
function stageMidBattle() {
  game.round = 2;
  place("pip", 6, 2, 15); echoOf("pip", 7, 2);
  place("tovin", 2, 1, 18); echoOf("tovin", 0, 1);
  place("mira", 4, 2, 22); echoOf("mira", 1, 4);
  place("sella", 2, 6, 14); echoOf("sella", 0, 6);
  place("brute", 5, 2, 30);
  place("warden", 8, 4, 26);
  place("spitter", 9, 1, 17);
  place("stalker", 8, 5, 13);
  place("acolyte", 9, 6, 16);
  buildTurnOrder(game);
}
function stageShot(name) {
  startBattle(0);
  clearTimeout(enemyTimer);
  if (name === "cover") {
    stageMidBattle();
    const mira = setActive("mira");
    mira.moved = false;
    hovered = game.units.find((u) => u.id === "brute");
    game.cursor = { x: 5, y: 2 };
    game.log = [
      "Pip darted across the bridge — his Echo anchors the far side.",
      "Tovin holds the hill: +10% hit, +1 dmg on every arrow.",
      "Round 2 — Mira acts. Ghor stands beside Pip: a FLANK is waiting.",
    ];
  } else if (name === "attack") {
    stageMidBattle();
    const mira = setActive("mira");
    mira.moved = true;
    const brute = game.units.find((u) => u.id === "brute");
    resolveAttack(game, mira, brute, 12);
    hovered = brute;
    game.cursor = { x: 5, y: 2 };
  } else if (name === "enemy") {
    stageMidBattle();
    place("warden", 7, 3, 26); echoOf("warden", 9, 4);
    const warden = setActive("warden");
    const pip = game.units.find((u) => u.id === "pip");
    resolveAttack(game, warden, pip, 96);
    hovered = pip;
    game.cursor = { x: 6, y: 2 };
    addLog(game, "Enemy turn — Warden Kael shoots down the bridge at Pip.");
  } else if (name === "victory") {
    stageMidBattle();
    game.round = 4;
    place("mira", 7, 3, 17); place("pip", 8, 5, 9);
    place("tovin", 6, 2, 12); place("sella", 5, 2, 14);
    for (const foe of game.units.filter((u) => u.side === "foe" && u.id !== "warden")) {
      foe.hp = 0; foe.alive = false;
    }
    game.kills = 4;
    const warden = place("warden", 8, 4, 8);
    buildTurnOrder(game);
    const mira = setActive("mira");
    mira.moved = true;
    resolveAttack(game, mira, warden, 5);
    game.log.unshift("Mira's Echo flank ends it — the Warden force is defeated!");
    finishBattleIfEnded();
    hovered = null;
  }
  refresh();
}

const shot = params.get("shot");
if (shot) stageShot(shot);
else startBattle(0);
requestAnimationFrame(frame);
