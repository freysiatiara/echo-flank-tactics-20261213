# echo-flank-tactics-20261213

## Echo Flank Tactics — grid moves, ranges, turn order & enemy force

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/freysiatiara/echo-flank-tactics-20261213/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/freysiatiara/echo-flank-tactics-20261213/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

Entry for the make.fun bounty: https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600

A complete, original turn-based tactics game that plays offline in desktop
Chrome from static files (`game/index.html`, keyboard + mouse, no network).

**The mechanic — Echo Flank:** every unit leaves a glowing **Echo** on the
tile it moved from. Strike a foe standing beside an ally or a friendly Echo
and the shot is a **FLANK**: +15% hit, +3 damage. Positioning is the weapon.

- 11×8 grid, two maps (Sunken Causeway, Lantern Hollow), terrain that changes
  the plan: forest/ruins cover (−25% hit), hills (+10% hit, +1 dmg), a river
  crossed by one bridge.
- 4 distinct squad classes (Vanguard, Ranger, Lantern Keeper healer,
  Skirmisher) vs a 5–6 strong Warden force with its own flanking AI.
- Individual **turn order** by speed, shown as a live bar; blue move tiles,
  red attack-range frames, damage preview naming every modifier, and a
  battle log explaining why each shot hit or missed.
- Win by defeating the enemy force, lose if the squad falls; restart and a
  second map follow victory. Synthesized WebAudio sound, no assets.

Run locally: serve `game/` with any static server and open `index.html`.
Hand in: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` writes the
dossier. MIT licensed.
