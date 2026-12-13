// Tiny WebAudio sound kit: every noise is synthesized, no audio files,
// no network. Sounds start after the first click, as browsers require.

let ctx = null;
let enabled = true;

export function setSoundEnabled(value) { enabled = value; }
export function soundEnabled() { return enabled; }

function tone(freq, seconds, type = "sine", gain = 0.08, slideTo = null) {
  if (!enabled) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(amp).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  } catch { /* sound is decoration; never break the game for it */ }
}

export const playSelect = () => tone(660, 0.07, "triangle", 0.05);
export const playMove = () => tone(330, 0.14, "sine", 0.06, 520);
export const playHit = () => { tone(180, 0.16, "square", 0.07, 90); tone(880, 0.1, "triangle", 0.05); };
export const playMiss = () => tone(520, 0.18, "sine", 0.05, 240);
export const playHeal = () => { tone(523, 0.14, "sine", 0.06); setTimeout(() => tone(784, 0.18, "sine", 0.06), 90); };
export const playFlank = () => { tone(740, 0.1, "triangle", 0.07); setTimeout(() => tone(1108, 0.16, "triangle", 0.07), 80); };
export const playTurn = () => tone(440, 0.09, "triangle", 0.045);
export const playVictory = () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, "triangle", 0.08), i * 130));
export const playDefeat = () => [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, 0.26, "sine", 0.08), i * 170));
