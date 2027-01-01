// Тонка обгортка над Three.js: рендерер, розміри, цикл, зсув кадру під текст.
import * as THREE from './vendor/three.min.js';

export { THREE };

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
/** Плавне наближення, однакове за будь-якої частоти кадрів. */
export const ease = (a, b, speed, dt) => lerp(a, b, 1 - Math.exp(-speed * dt));
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };

/** Повторюваний «випадок»: сцена однакова при кожному відкритті. */
export function rng(seed = 2027) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function canvasTexture(w, h, draw, { srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function createStage(canvas, { fov = 35, near = 0.5, far = 200 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, near, far);
  const s = {
    renderer, scene, camera,
    w: 1, h: 1, portrait: false, time: 0,
    /** Зсув центру кадру в частках екрана: +x праворуч, +y вниз. */
    offset: { x: 0, y: 0 },
    onResize: null,
  };

  const size = () => {
    s.w = innerWidth;
    s.h = innerHeight;
    s.portrait = s.w / s.h < 0.9;
    renderer.setPixelRatio(Math.min(devicePixelRatio, s.portrait ? 2 : 1.75));
    renderer.setSize(s.w, s.h, false);
    camera.aspect = s.w / s.h;
    s.onResize?.();
  };

  /** Відстань, з якої прямокутник halfW × halfH влазить у частину кадру fx × fy. */
  s.fit = (halfW, halfH, fx = 1, fy = 1) => {
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    return Math.max(halfH / (tan * fy), halfW / (tan * camera.aspect * fx));
  };

  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  s.ray = (e) => {
    ndc.set((e.clientX / s.w) * 2 - 1, 1 - (e.clientY / s.h) * 2);
    ray.setFromCamera(ndc, camera);
    return ray;
  };

  s.run = (frame) => {
    size();
    addEventListener('resize', size);
    let last = performance.now();
    renderer.setAnimationLoop((now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      s.time += dt;
      frame(dt, s.time);
      camera.setViewOffset(s.w, s.h, -s.offset.x * s.w, -s.offset.y * s.h, s.w, s.h);
      renderer.render(scene, camera);
    });
  };
  return s;
}
