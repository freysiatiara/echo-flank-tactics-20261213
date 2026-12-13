// Side panels and the turn-order bar: who acts next, what a shot will do
// before you commit, and a log that explains every hit and miss.
import { MAPS, activeUnit, terrainAt } from "./map-and-squad.js";
import { previewAttack } from "./echo-flank-rules.js";

const $ = (id) => document.getElementById(id);

export function renderTurnOrder(game) {
  const bar = $("turn-order");
  bar.innerHTML = "";
  game.order.forEach((id, index) => {
    const unit = game.units.find((u) => u.id === id);
    if (!unit) return;
    const chip = document.createElement("span");
    chip.className = "turn-chip " + unit.side
      + (index === game.turnIndex && unit.alive ? " active" : "")
      + (index < game.turnIndex ? " done" : "")
      + (!unit.alive ? " dead" : "");
    chip.innerHTML = `<span class="dot" style="background:${unit.color}">${unit.glyph}</span>`
      + `${unit.name} <small>spd ${unit.speed}</small>`;
    bar.appendChild(chip);
  });
}

export function renderActiveCard(game) {
  const unit = game.units.find((u) => u.id === game.selectedId) || activeUnit(game);
  const card = $("active-card");
  if (!unit) { card.innerHTML = "<h2>No unit</h2>"; return; }
  const active = activeUnit(game);
  const terrain = terrainAt(game, unit.x, unit.y);
  const role = active && active.id === unit.id
    ? (unit.side === "ally" ? "▶ YOUR ACTIVATION — move, then attack" : "▶ ENEMY ACTIVATION")
    : "Inspecting (Tab cycles your squad)";
  card.innerHTML = `
    <h2>${role}</h2>
    <div class="who">
      <div class="portrait" style="background:${unit.color}">${unit.glyph}</div>
      <div><div class="name">${unit.name}</div><div class="cls">${unit.cls} · on ${terrain.name}</div></div>
    </div>
    <div class="hpbar"><div style="width:${Math.max(0, unit.hp / unit.maxHp * 100)}%"></div></div>
    <div class="stat-row">
      <span class="stat">HP <b>${unit.hp}/${unit.maxHp}</b></span>
      <span class="stat">Move <b>${unit.move}</b></span>
      <span class="stat">Range <b>${unit.range}</b></span>
      <span class="stat">Damage <b>${unit.dmg}</b></span>
      <span class="stat">Aim <b>${unit.hit}%</b></span>
      <span class="stat">Speed <b>${unit.speed}</b></span>
    </div>
    <p class="ability-line">${unit.ability}</p>`;
}

export function renderPreview(game, hovered) {
  const card = $("preview-card");
  const active = activeUnit(game);
  if (game.phase === "won" || game.phase === "lost") {
    card.innerHTML = `<h2>Battle over</h2><p class="vs">${game.phase === "won" ? "The causeway is yours." : "The squad has fallen."}</p>
      <ul><li>Rounds fought: ${game.round} · Foes felled: ${game.kills}</li></ul>`;
    return;
  }
  if (!active || active.side !== "ally") {
    card.innerHTML = `<h2>Damage preview</h2><p class="vs">Enemy is acting…</p>
      <ul><li>Watch the log: cover, hills and Echo flanks decide every roll.</li></ul>`;
    return;
  }
  if (hovered && hovered.alive && hovered.side === "foe") {
    const p = previewAttack(game, active, hovered);
    if (!p.inRange) {
      card.innerHTML = `<h2>Damage preview</h2><p class="vs">${active.name} → ${hovered.name}: out of range</p>
        <ul><li>Range ${active.range} — step onto a blue tile first; your Echo stays behind you.</li></ul>`;
      return;
    }
    card.innerHTML = `
      <h2>Damage preview — click the foe to strike</h2>
      <p class="vs">${active.name} ⚔ ${hovered.name} (HP ${hovered.hp}/${hovered.maxHp})${p.lethal ? " · LETHAL" : ""}</p>
      <div class="big-numbers">
        <div class="big"><b>${p.hit}%</b><span>CHANCE TO HIT</span></div>
        <div class="big"><b>${p.dmg}</b><span>DAMAGE</span></div>
        <div class="big"><b>${p.flank ? "FLANK!" : "—"}</b><span>${p.flank ? "VIA " + p.flank.name.toUpperCase() : "NO FLANK"}</span></div>
      </div>
      <ul>${p.reasons.map((r) => `<li class="${r.includes("FLANK") ? "flank-on" : ""}">• ${r}</li>`).join("")}</ul>`;
    return;
  }
  if (hovered && hovered.alive && hovered.side === "ally" && active.id === "sella" && hovered.id !== "sella") {
    card.innerHTML = `<h2>Lantern preview</h2><p class="vs">Sella ✦ ${hovered.name}</p>
      <div class="big-numbers"><div class="big"><b>+${Math.min(8, hovered.maxHp - hovered.hp)}</b><span>HP HEALED</span></div></div>
      <ul><li>Click ${hovered.name} to mend them instead of attacking.</li></ul>`;
    return;
  }
  card.innerHTML = `
    <h2>Damage preview</h2>
    <p class="vs">${active.name}: ${active.moved ? "now attack or Wait" : "click a blue tile to move"}</p>
    <ul>
      <li>• Blue tiles = move ${active.move} · red frames = range ${active.range}</li>
      <li>• Hover a foe to preview hit %, damage, cover and flank</li>
      <li class="flank-on">• Strike a foe beside an ally or Echo: FLANK +15% hit, +3 dmg</li>
    </ul>`;
}

export function renderPanels(game, hovered) {
  $("map-name").textContent = MAPS[game.mapIndex].name;
  $("objective").textContent = MAPS[game.mapIndex].objective;
  $("round-label").textContent = "ROUND " + game.round;
  const active = activeUnit(game);
  $("phase-label").textContent = game.phase === "won" ? "VICTORY"
    : game.phase === "lost" ? "DEFEAT"
    : active && active.side === "foe" ? "ENEMY TURN" : "YOUR MOVE";
  renderTurnOrder(game);
  renderActiveCard(game);
  renderPreview(game, hovered);
  $("battle-log").innerHTML = game.log.map((line) => `<li>${line}</li>`).join("");
  const allies = game.units.filter((u) => u.alive && u.side === "ally").length;
  const foes = game.units.filter((u) => u.alive && u.side === "foe").length;
  $("squad-status").textContent = `Squad ${allies}/4 alive · Warden force ${foes} left · Echoes on field: ${game.echoes.length}`;
  const banner = $("banner");
  if (game.phase === "won" || game.phase === "lost") {
    banner.hidden = false;
    const next = game.phase === "won" && game.mapIndex === 0;
    banner.innerHTML = `<h2>${game.phase === "won" ? "🏆 VICTORY" : "💀 DEFEAT"}</h2>
      <p>${game.phase === "won"
        ? `The Warden force is broken in ${game.round} rounds — Echo flanks felled ${game.kills} foes. The map ends; the causeway is yours.`
        : "Your squad has fallen on the causeway. Split the foes, use cover, and flank with Echoes."}</p>
      <button id="banner-btn" type="button">${next ? "▶ Next map: Lantern Hollow" : "↻ Play again"}</button>`;
  } else {
    banner.hidden = true;
    banner.innerHTML = "";
  }
}
