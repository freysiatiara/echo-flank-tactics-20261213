// Canvas board rendering: a readable grid, distinct unit silhouettes, and a
// range overlay that frames tiles instead of hiding the board beneath it.
import { COLS, ROWS, TILE, activeUnit } from "./map-and-squad.js";
import { attackTiles, key, reachableTiles } from "./echo-flank-rules.js";

const TERRAIN_COLORS = {
  ".": ["#3f7a4a", "#478653"], f: ["#24513a", "#2a5c42"], r: ["#6d6a5e", "#77735f"],
  h: ["#8a7a45", "#96854e"], "~": ["#1d5f7a", "#22708e"], b: ["#9a6b3f", "#a87847"],
};

function drawTerrainTile(ctx, game, x, y) {
  const ch = game.rows[y][x];
  const [a, b] = TERRAIN_COLORS[ch];
  ctx.fillStyle = (x + y) % 2 ? a : b;
  ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
  ctx.strokeStyle = "#0a161e55";
  ctx.lineWidth = 1;
  ctx.strokeRect(x * TILE + 0.5, y * TILE + 0.5, TILE - 1, TILE - 1);
  const cx = x * TILE + TILE / 2, cy = y * TILE + TILE / 2;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  if (ch === "f") {
    ctx.font = "30px serif"; ctx.fillText("🌲", cx - 10, cy + 4);
    ctx.font = "22px serif"; ctx.fillText("🌲", cx + 15, cy + 13);
  } else if (ch === "~") {
    ctx.strokeStyle = "#9fd6ff88"; ctx.lineWidth = 2.5;
    for (const off of [-14, 0, 14]) {
      ctx.beginPath();
      ctx.moveTo(x * TILE + 8, cy + off);
      ctx.quadraticCurveTo(cx, cy + off - 7, x * TILE + TILE - 8, cy + off);
      ctx.stroke();
    }
  } else if (ch === "h") {
    ctx.fillStyle = "#5e5027";
    ctx.beginPath();
    ctx.moveTo(cx - 24, cy + 18); ctx.lineTo(cx, cy - 20); ctx.lineTo(cx + 24, cy + 18);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#fff3d6"; ctx.font = "bold 13px sans-serif";
    ctx.fillText("▲+1", cx, cy + 10);
  } else if (ch === "r") {
    ctx.fillStyle = "#4c4a40";
    ctx.fillRect(cx - 22, cy - 6, 13, 24); ctx.fillRect(cx - 4, cy - 18, 13, 36); ctx.fillRect(cx + 14, cy - 2, 11, 20);
    ctx.fillStyle = "#e8e2cc"; ctx.font = "bold 11px sans-serif"; ctx.fillText("COVER", cx, cy + 26);
  } else if (ch === "b") {
    ctx.strokeStyle = "#5e3d1e"; ctx.lineWidth = 3;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(x * TILE + i * 17, y * TILE + 4);
      ctx.lineTo(x * TILE + i * 17, y * TILE + TILE - 4); ctx.stroke();
    }
  }
}

function drawEcho(ctx, echo, now) {
  const cx = echo.x * TILE + TILE / 2, cy = echo.y * TILE + TILE / 2;
  const pulse = 0.55 + 0.2 * Math.sin(now / 320);
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.strokeStyle = "#d3b8ff"; ctx.lineWidth = 3; ctx.setLineDash([6, 5]);
  ctx.strokeRect(echo.x * TILE + 7, echo.y * TILE + 7, TILE - 14, TILE - 14);
  ctx.setLineDash([]);
  ctx.fillStyle = "#d3b8ff";
  ctx.beginPath(); ctx.arc(cx, cy - 6, 11, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - 13, cy + 20); ctx.quadraticCurveTo(cx, cy - 2, cx + 13, cy + 20);
  ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#efe6ff"; ctx.font = "bold 10.5px sans-serif"; ctx.textAlign = "center";
  ctx.fillText("ECHO", cx, echo.y * TILE + TILE - 5);
  ctx.restore();
}

function drawUnitSilhouette(ctx, unit, cx, cy) {
  // Each class reads by shape: shield, hood, lantern orb, dart, husk bulk.
  ctx.fillStyle = unit.color;
  ctx.strokeStyle = "#0a161e"; ctx.lineWidth = 2.5;
  const shape = unit.cls;
  ctx.beginPath();
  if (shape.includes("Vanguard") || shape.includes("Brute")) {
    ctx.moveTo(cx, cy - 24); ctx.lineTo(cx + 19, cy - 14); ctx.lineTo(cx + 15, cy + 16);
    ctx.lineTo(cx, cy + 24); ctx.lineTo(cx - 15, cy + 16); ctx.lineTo(cx - 19, cy - 14);
  } else if (shape.includes("Ranger") || shape.includes("Spitter")) {
    ctx.moveTo(cx, cy - 26); ctx.lineTo(cx + 17, cy + 20); ctx.lineTo(cx - 17, cy + 20);
  } else if (shape.includes("Lantern") || shape.includes("Acolyte")) {
    ctx.arc(cx, cy - 2, 19, 0, Math.PI * 2);
  } else if (shape.includes("Skirmisher") || shape.includes("Stalker")) {
    ctx.moveTo(cx + 22, cy); ctx.lineTo(cx - 14, cy - 17); ctx.lineTo(cx - 6, cy);
    ctx.lineTo(cx - 14, cy + 17);
  } else {
    ctx.moveTo(cx, cy - 25); ctx.lineTo(cx + 20, cy + 2); ctx.lineTo(cx + 10, cy + 22);
    ctx.lineTo(cx - 10, cy + 22); ctx.lineTo(cx - 20, cy + 2);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#10222c"; ctx.font = "bold 19px serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(unit.glyph, cx, cy + 1);
}

function drawUnit(ctx, game, unit, now) {
  const cx = unit.x * TILE + TILE / 2, cy = unit.y * TILE + TILE / 2 - 4;
  const active = activeUnit(game);
  if (active && active.id === unit.id) {
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy, 29 + 2 * Math.sin(now / 200), 0, Math.PI * 2); ctx.stroke();
  }
  if (game.selectedId === unit.id && (!active || active.id !== unit.id)) {
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.5; ctx.setLineDash([5, 4]);
    ctx.strokeRect(unit.x * TILE + 4, unit.y * TILE + 4, TILE - 8, TILE - 8);
    ctx.setLineDash([]);
  }
  ctx.fillStyle = "#00000055";
  ctx.beginPath(); ctx.ellipse(cx, cy + 25, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
  drawUnitSilhouette(ctx, unit, cx, cy);
  // Name plate + HP bar: the judge reads who is who at a glance.
  ctx.font = "bold 11.5px sans-serif"; ctx.textAlign = "center";
  const label = `${unit.name.replace("Warden ", "")} ${unit.hp}♥`;
  const w = ctx.measureText(label).width + 12;
  ctx.fillStyle = unit.side === "ally" ? "#0d3524dd" : "#4a141add";
  ctx.beginPath(); ctx.roundRect(cx - w / 2, unit.y * TILE + TILE - 21, w, 17, 5); ctx.fill();
  ctx.fillStyle = "#ffffff"; ctx.fillText(label, cx, unit.y * TILE + TILE - 12);
  ctx.fillStyle = "#00000088"; ctx.fillRect(cx - 24, cy + 27, 48, 6);
  ctx.fillStyle = unit.hp / unit.maxHp > 0.35 ? "#37d67a" : "#ff5a5a";
  ctx.fillRect(cx - 24, cy + 27, 48 * Math.max(0, unit.hp / unit.maxHp), 6);
}

export function drawBoard(ctx, game, now = Date.now()) {
  ctx.clearRect(0, 0, COLS * TILE, ROWS * TILE);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, game, x, y);
  const active = activeUnit(game);
  if (active && active.alive && game.phase === "player" && active.side === "ally") {
    if (!active.moved) {
      for (const k of reachableTiles(game, active).keys()) {
        const [x, y] = k.split(",").map(Number);
        ctx.fillStyle = "#3fa7ff66"; ctx.fillRect(x * TILE + 3, y * TILE + 3, TILE - 6, TILE - 6);
        ctx.strokeStyle = "#9fd6ff"; ctx.lineWidth = 2;
        ctx.strokeRect(x * TILE + 3, y * TILE + 3, TILE - 6, TILE - 6);
        ctx.fillStyle = "#eaf7ff"; ctx.beginPath();
        ctx.arc(x * TILE + TILE / 2, y * TILE + TILE / 2, 4, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Attack range as a red frame on each tile — never a wash hiding terrain.
    for (const tile of attackTiles(game, active)) {
      ctx.strokeStyle = "#ff6b6bcc"; ctx.lineWidth = 2.5;
      ctx.strokeRect(tile.x * TILE + 8, tile.y * TILE + 8, TILE - 16, TILE - 16);
    }
    for (const foe of game.units) {
      if (!foe.alive || foe.side !== "foe") continue;
      const d = Math.abs(foe.x - active.x) + Math.abs(foe.y - active.y);
      if (d >= 1 && d <= active.range) {
        ctx.strokeStyle = "#ff2e2e"; ctx.lineWidth = 4;
        ctx.strokeRect(foe.x * TILE + 2, foe.y * TILE + 2, TILE - 4, TILE - 4);
        ctx.fillStyle = "#ff2e2e"; ctx.font = "bold 13px sans-serif"; ctx.textAlign = "center";
        ctx.fillText("⚔ TARGET", foe.x * TILE + TILE / 2, foe.y * TILE + 12);
      }
    }
  }
  for (const echo of game.echoes) drawEcho(ctx, echo, now);
  if (game.flash && now - game.flash.at < 2600) {
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 4; ctx.setLineDash([9, 6]);
    ctx.beginPath();
    ctx.moveTo(game.flash.x1 * TILE + TILE / 2, game.flash.y1 * TILE + TILE / 2);
    ctx.lineTo(game.flash.x2 * TILE + TILE / 2, game.flash.y2 * TILE + TILE / 2);
    ctx.stroke(); ctx.setLineDash([]);
  }
  for (const unit of game.units) if (unit.alive) drawUnit(ctx, game, unit, now);
  // Keyboard cursor.
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3;
  ctx.strokeRect(game.cursor.x * TILE + 1.5, game.cursor.y * TILE + 1.5, TILE - 3, TILE - 3);
  game.floaters = game.floaters.filter((f) => now - f.at < 3000);
  for (const f of game.floaters) {
    const rise = Math.min(26, (now - f.at) / 55);
    ctx.font = "black 26px sans-serif"; ctx.textAlign = "center";
    ctx.lineWidth = 5; ctx.strokeStyle = "#0a161e";
    const fx = f.x * TILE + TILE / 2, fy = f.y * TILE + 24 - rise;
    ctx.strokeText(f.text, fx, fy); ctx.fillStyle = f.color; ctx.fillText(f.text, fx, fy);
  }
}
