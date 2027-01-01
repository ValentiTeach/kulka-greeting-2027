// Скло: профіль кулі, розпис і матеріали.
import { THREE, canvasTexture, clamp } from './shared/stage.js';

export const COLORS = [
  { name: 'Малина', hex: '#c2185b' },
  { name: 'Бурштин', hex: '#e08a00' },
  { name: 'Смарагд', hex: '#00785a' },
  { name: 'Кобальт', hex: '#2747c7' },
  { name: 'Срібло', hex: '#dfe6ea' },
];
export const PATTERNS = ['Зірки', 'Гілочки', 'Крапки'];

const NECK = 0.1;
const SEG = 110;

/** Розміри подихів → центри куль згори вниз і загальна висота. */
export function layout(breaths) {
  const balls = [];
  let y = 0.14;
  breaths.forEach((r, i) => {
    const c = y + r * (i ? 0.86 : 0.97);
    balls.push({ r, c });
    y = c + r * 0.9;
  });
  const last = balls.at(-1);
  return { balls, height: last ? last.c + last.r + 0.12 + last.r * 0.1 : 0.3 };
}

/** Плавне злиття куль: скло не знає гострих стиків. */
export function radiusAt(y, { balls, height }) {
  let s = y < 0.3 ? NECK ** 5 : 0;
  for (const b of balls) {
    const d = (y - b.c) / b.r;
    if (Math.abs(d) < 1) s += (b.r * Math.sqrt(1 - d * d)) ** 5;
  }
  const last = balls.at(-1);
  if (last && y > last.c) s += (Math.max(0, height - y) * 0.34) ** 5 * (y > last.c + last.r * 0.6 ? 1 : 0);
  return s ** 0.2;
}

const yOf = (t, h) => ((1 - Math.cos(t * Math.PI)) / 2) * h;
const tOf = (y, h) => Math.acos(clamp(1 - (2 * y) / h, -1, 1)) / Math.PI;

export function glassGeometry(breaths, around = 72) {
  const L = layout(breaths);
  const pts = [];
  for (let i = 0; i <= SEG; i++) {
    const y = yOf(i / SEG, L.height);
    pts.push(new THREE.Vector2(i === SEG ? 0 : Math.max(0.004, radiusAt(y, L)), -y));
  }
  const g = new THREE.LatheGeometry(pts.reverse(), around);
  g.userData.height = L.height;
  return g;
}

// ---------- Розпис ----------
const W = 2048, H = 1024;

/**
 * Два полотна: колір і «метал чи емаль».
 * Дзеркальне срібло лишається металом, біла й золота емаль лягає матово.
 */
export function createPaint() {
  let cx, mx;
  const map = canvasTexture(W, H, (c) => { cx = c; });
  const metal = canvasTexture(W, H, (c) => { mx = c; }, { srgb: false });

  function draw({ breaths, color, pattern, name }) {
    const L = layout(breaths);
    const base = COLORS[color].hex;
    const silver = color === 4;
    const enamel = silver ? '#c2185b' : '#ffffff';
    const gold = silver ? '#0b5f58' : '#ffd66b';

    cx.fillStyle = base;
    cx.fillRect(0, 0, W, H);
    mx.fillStyle = 'rgb(0,24,255)'; // G — шорсткість, B — метал
    mx.fillRect(0, 0, W, H);

    // Малює в «чесних» одиницях на поверхні кулі: 100 = радіус цієї кулі
    const onBall = (ball, turns, fn) => {
      const t = tOf(ball.c, L.height);
      const circ = 2 * Math.PI * ball.r;
      const sx = (W / circ) * (ball.r / 100);
      const dy = (Math.PI / 2) * Math.sin(Math.PI * t) * L.height;
      const sy = (H / dy) * (ball.r / 100);
      for (const [c, tone] of [[cx, null], [mx, 'rgb(0,120,20)']]) {
        for (let k = 0; k < turns; k++) {
          for (const wrap of [-W, 0, W]) {
            c.save();
            // u = 0 дивиться на глядача; копії по краях закривають шов
            c.translate((k / turns) * W + wrap, t * H);
            c.scale(sx, sy);
            fn(c, (col) => { c.fillStyle = c.strokeStyle = tone || col; }, k);
            c.restore();
          }
        }
      }
    };
    const band = (ball, off, width, col) => {
      for (const [c, tone] of [[cx, col], [mx, 'rgb(0,120,20)']]) {
        const a = tOf(ball.c + (off - width / 2) * ball.r, L.height) * H;
        const b = tOf(ball.c + (off + width / 2) * ball.r, L.height) * H;
        c.fillStyle = tone;
        c.fillRect(0, a, W, b - a);
      }
    };

    const main = L.balls.reduce((a, b) => (b.r > a.r ? b : a));
    for (const ball of L.balls) {
      if (ball === main) {
        for (const s of [-1, 1]) {
          band(ball, s * 0.36, 0.035, enamel);
          band(ball, s * 0.42, 0.018, gold);
        }
        const text = name || '2027';
        // довге звертання («Олександро Миколаївно») пишемо у два рядки
        const words = text.split(' ');
        const half = Math.ceil(words.length / 2);
        const lines = text.length > 11 && words.length > 1 ? [words.slice(0, half).join(' '), words.slice(half).join(' ')] : [text];
        onBall(ball, 2, (c, ink) => {
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.font = '60px "Marck Script", cursive';
          const wide = Math.max(...lines.map((l) => c.measureText(l).width));
          const k = Math.min(lines.length > 1 ? 0.56 : 1, 165 / wide);
          c.scale(k, k);
          ink(enamel);
          lines.forEach((l, i) => c.fillText(l, 0, 2 + (i - (lines.length - 1) / 2) * 52));
        });
        const n = 12;
        for (const s of [-1, 1]) motif(ball, s * 0.66, n, pattern);
      } else {
        motif(ball, 0, 9, pattern, 1.25);
        for (const s of [-1, 1]) band(ball, s * 0.45, 0.05, gold);
      }
    }

    function motif(ball, off, n, kind, size = 1) {
      // біля полюсів коло менше, тож і візерунок стискаємо по ширині
      const shrink = Math.sqrt(1 - off * off);
      onBall(ball, n, (c, ink, k) => {
        c.translate(0, off * 100);
        c.scale(size / shrink, size);
        c.lineCap = 'round';
        if (kind === 0) {
          ink(k % 2 ? gold : enamel);
          c.beginPath();
          for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2, r = i % 2 ? 3.5 : i % 4 ? 8 : 15;
            c.lineTo(Math.sin(a) * r, -Math.cos(a) * r);
          }
          c.fill();
        } else if (kind === 1) {
          ink(enamel);
          c.lineWidth = 2.6;
          c.beginPath();
          c.moveTo(0, 15); c.lineTo(0, -15);
          for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { c.moveTo(0, 11 - i * 7); c.lineTo(s * (11 - i * 1.6), 3 - i * 7); }
          c.stroke();
          ink(gold);
          c.beginPath(); c.arc(0, -17, 3, 0, 7); c.fill();
        } else {
          for (const [x, y, r, col] of [[0, 0, 7, enamel], [-11, 9, 3.5, gold], [11, -9, 3.5, gold], [11, 9, 2.4, enamel], [-11, -9, 2.4, enamel]]) {
            ink(col); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
          }
        }
      });
    }
    map.needsUpdate = metal.needsUpdate = true;
  }
  return { map, metal, draw };
}

/** Кімната, що відбивається в кулі: вікна, стіни, гірлянда. */
export function roomEnvironment(renderer) {
  const tex = canvasTexture(1024, 512, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#f4fffb'); sky.addColorStop(0.42, '#8fd0bd');
    sky.addColorStop(0.55, '#1c5f59'); sky.addColorStop(0.72, '#7a1e48'); sky.addColorStop(1, '#ffb7cf');
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    const win = (x, y, ww, hh) => {
      c.fillStyle = '#fff'; c.shadowColor = '#fff'; c.shadowBlur = 24;
      for (const i of [0, 1]) for (const j of [0, 1]) c.fillRect(x + i * (ww / 2 + 4), y + j * (hh / 2 + 4), ww / 2 - 4, hh / 2 - 4);
      c.shadowBlur = 0;
    };
    win(90, 90, 130, 150); win(420, 60, 90, 170); win(720, 100, 170, 130);
    c.fillStyle = '#083532';
    c.fillRect(290, 130, 46, 170); c.fillRect(610, 110, 40, 190); c.fillRect(960, 130, 50, 170);
    const bulbs = ['#ffd24a', '#ff5c8a', '#fff', '#ffb12e'];
    for (let i = 0; i < 34; i++) {
      c.fillStyle = bulbs[i % 4]; c.shadowColor = bulbs[i % 4]; c.shadowBlur = 14;
      c.beginPath(); c.arc((i / 34) * w, 285 + Math.sin(i * 0.9) * 22, 6, 0, 7); c.fill();
    }
  });
  tex.mapping = THREE.EquirectangularReflectionMapping;
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromEquirectangular(tex).texture;
  pm.dispose();
  tex.dispose();
  return env;
}

/** Одне скло на все життя кулі: розжарене → срібне → пофарбоване. */
export function createGlass(paint) {
  const U = { uHeat: { value: 1 }, uDip: { value: 0 }, uTop: { value: 1 } };
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, map: paint.map, metalness: 1, roughness: 1,
    metalnessMap: paint.metal, roughnessMap: paint.metal,
    envMapIntensity: 1.25, clearcoat: 1, clearcoatRoughness: 0.03,
    transparent: true, side: THREE.FrontSide,
  });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvY = -position.y;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vY; uniform float uHeat, uDip, uTop;')
      // фарба піднімається знизу вгору, край трохи хвилястий
      .replace('#include <map_fragment>', `#include <map_fragment>
        float line = uTop * (1.0 - uDip * 1.15) + sin(vMapUv.x * 37.0) * 0.015 * (1.0 - uDip);
        float dipped = smoothstep(line - 0.01, line + 0.01, vY);
        diffuseColor.rgb = mix(vec3(0.93, 0.96, 0.97), diffuseColor.rgb, dipped);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.06, roughnessFactor, dipped);
        roughnessFactor = mix(roughnessFactor, 0.12, uHeat);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(1.0, metalnessFactor, dipped) * (1.0 - uHeat);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float rimv = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));
        float low = clamp(vY / max(uTop, 0.01), 0.0, 1.0);
        vec3 hot = mix(vec3(0.95, 0.09, 0.01), vec3(1.0, 0.42, 0.02), low * (1.0 - rimv * 0.75));
        diffuseColor.rgb = mix(diffuseColor.rgb, hot * 0.12, uHeat);
        totalEmissiveRadiance += hot * uHeat * (0.5 + 0.35 * low);
        diffuseColor.a = mix(1.0, 0.9 + 0.1 * rimv, uHeat);`);
  };
  return { mat, U };
}
