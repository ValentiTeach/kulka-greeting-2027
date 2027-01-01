// Дзвіночки на Web Audio, без жодного аудіофайлу.
// Мелодія: остинато «Щедрика» Миколи Леонтовича (суспільне надбання).

let ctx, out, muted = false;
try { muted = localStorage.getItem('lystivky-sound') === 'off'; } catch { /* приватний режим */ }

function ready() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    out = ctx.createGain();
    out.gain.value = muted ? 0 : 0.5;
    const comp = ctx.createDynamicsCompressor();
    out.connect(comp).connect(ctx.destination);
    // легке відлуння, ніби у дворі
    const echo = ctx.createDelay(1);
    const fb = ctx.createGain();
    echo.delayTime.value = 0.23;
    fb.gain.value = 0.28;
    out.connect(echo).connect(fb).connect(echo);
    fb.connect(comp);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return true;
}
// Браузери дозволяють звук лише після дії людини
for (const t of ['pointerup', 'keydown']) addEventListener(t, ready, { once: true });

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

export function bell(midi, when = 0, gain = 0.22, len = 1.3) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + when;
  for (const [mult, g, l] of [[1, 1, 1], [2.01, 0.35, 0.6], [3.9, 0.14, 0.25]]) {
    const o = ctx.createOscillator();
    const a = ctx.createGain();
    o.frequency.value = hz(midi) * mult;
    a.gain.setValueAtTime(0.0001, t);
    a.gain.exponentialRampToValueAtTime(gain * g, t + 0.006);
    a.gain.exponentialRampToValueAtTime(0.0001, t + len * l);
    o.connect(a).connect(out);
    o.start(t);
    o.stop(t + len * l + 0.05);
  }
}

/** Шум: хрускіт снігу, подих, скло. */
export function noise({ freq = 1200, q = 0.8, len = 0.12, gain = 0.15, type = 'bandpass' } = {}) {
  if (!ctx || ctx.state !== 'running') return;
  const n = Math.floor(ctx.sampleRate * len);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = ctx.createBufferSource();
  const f = ctx.createBiquadFilter();
  const a = ctx.createGain();
  s.buffer = buf;
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  a.gain.value = gain;
  s.connect(f).connect(a).connect(out);
  s.start();
}

const MOTIF = [82, 81, 82, 79]; // сі♭ ля сі♭ соль
const BASS = [55, 53, 51, 50];  // соль фа мі♭ ре
let step = 0;

/** Наступна нота «Щедрика»: мелодію складає сам глядач. */
export function nextNote() {
  const i = step++;
  bell(MOTIF[i % 4]);
  if (i % 4 === 0) bell(BASS[(i / 4) % 4], 0, 0.16, 2);
}

/** Кілька тактів «Щедрика» для фіналу. */
export function carol(bars = 8) {
  const beat = 0.36;
  const at = [0, 1, 1.5, 2];
  for (let b = 0; b < bars; b++) {
    MOTIF.forEach((m, i) => bell(m, (b * 3 + at[i]) * beat, 0.17));
    bell(BASS[b % 4], b * 3 * beat, 0.17, 2.2);
    if (b >= 4) bell(BASS[b % 4] + 12 + (b % 2 ? 4 : 3), (b * 3 + 1) * beat, 0.08, 1.6);
  }
  bell(67, bars * 3 * beat, 0.2, 3);
  bell(79, bars * 3 * beat, 0.16, 3);
}

export function mountSound(btn) {
  const draw = () => {
    btn.textContent = muted ? 'Увімкнути звук' : 'Вимкнути звук';
  };
  btn.addEventListener('click', () => {
    ready();
    muted = !muted;
    if (out) out.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.02);
    try { localStorage.setItem('lystivky-sound', muted ? 'off' : 'on'); } catch { /* не страшно */ }
    draw();
  });
  draw();
}
