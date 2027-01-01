import { THREE, createStage, clamp, ease, lerp, smooth, rng } from './shared/stage.js';
import { card, showGreeting, roomAbove, mountShare, no3d, calm } from './shared/card.js';
import { mountSound, bell, noise, carol } from './shared/audio.js';
import { COLORS, PATTERNS, createGlass, createPaint, glassGeometry, roomEnvironment } from './glass.js';

const $ = (s) => document.querySelector(s);
const intro = $('#intro'), greet = $('#greet'), hint = $('#hint');
const blowBtn = $('#blow'), coolBtn = $('#cool'), micBtn = $('#mic');

const MAX = 1.22;        // більше скло не витримує
const MIN = 0.3;         // менший подих не рахуємо
const TREMBLE = 0.98;    // звідси починає дрижати

// ---------- Кулька з посилання: b=102-60 (подихи), c (фарба), p (розпис) ----------
const sent = (card.q.get('b') || '').split('-').map((n) => +n / 100).filter((n) => n >= MIN && n <= MAX).slice(0, 3);
const pick = (k, n) => { const v = parseInt(card.q.get(k), 10); return v >= 0 && v < n ? v : 0; };
const ball = {
  breaths: sent,
  color: pick('c', COLORS.length),
  pattern: pick('p', PATTERNS.length),
  name: card.to,
};

mountSound($('#sound'));
mountShare([$('#share')], {
  title: 'Кому ця кулька?',
  extra: () => ({ b: ball.breaths.map((r) => Math.round(r * 100)).join('-'), c: ball.color, p: ball.pattern }),
  onName: (n) => { ball.name = n; repaint(); }, // ім'я з'являється на склі, поки його друкують
});
let repaint = () => {};

// ---------- Вибір фарби й розпису ----------
const ICONS = [
  '<path d="M12 3v18M4 7l16 10M4 17 20 7"/>',
  '<path d="M12 21V4M12 18l-6-5M12 18l6-5M12 12 7 8M12 12l5-4"/>',
  '<path d="M12 12h.01M5 6h.01M19 6h.01M5 18h.01M19 18h.01" stroke-width="5"/>',
];
const radios = (box, list, key, inner) => {
  list.forEach((item, i) => {
    const l = document.createElement('label');
    l.innerHTML = `<input type="radio" name="${key}" value="${i}"><i>${inner(i)}</i>`;
    l.firstChild.setAttribute('aria-label', item.name || item);
    l.title = item.name || item;
    if (item.hex) l.lastChild.style.setProperty('--c', item.hex);
    l.firstChild.checked = ball[key] === i;
    l.firstChild.addEventListener('change', () => { ball[key] = i; repaint(true); });
    box.append(l);
  });
};
radios($('#colors'), COLORS, 'color', () => '');
radios($('#patterns'), PATTERNS, 'pattern', (i) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[i]}</svg>`);

await document.fonts.load('60px "Marck Script"', 'Оленко 2027').catch(() => {});

let stage;
try { stage = createStage($('#stage'), { fov: 30 }); } catch (e) { console.warn(e); no3d(greet, intro); }
if (stage) start(stage);

function start(stage) {
  const { scene, camera, renderer } = stage;
  const rand = rng(7);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  scene.environment = roomEnvironment(renderer);

  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(-3, 5, 6);
  scene.add(key, new THREE.AmbientLight(0xdff5ee, 0.5));
  const ember = new THREE.PointLight(0xff6a1a, 0, 9);
  ember.position.set(0, -1, 1.5);
  scene.add(ember);

  // ---------- Іграшка ----------
  const paint = createPaint();
  const { mat, U } = createGlass(paint);
  const hang = new THREE.Group();       // гойдається навколо гілки
  const toy = new THREE.Group();        // крутиться навколо осі
  hang.position.y = 2.0;
  hang.add(toy);
  scene.add(hang);
  const glass = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  toy.add(glass);

  const shape = (breaths, around) => {
    glass.geometry.dispose();
    glass.geometry = glassGeometry(breaths, around);
    U.uTop.value = glass.geometry.userData.height;
  };

  const gold = new THREE.MeshStandardMaterial({ color: 0xe0a526, metalness: 1, roughness: 0.25 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x9fb3b5, metalness: 1, roughness: 0.3 });

  // Ковпачок із дужкою
  const cap = new THREE.Group();
  const teeth = new THREE.CylinderGeometry(0.15, 0.175, 0.2, 24, 1);
  cap.add(new THREE.Mesh(teeth, gold));
  for (let i = 0; i < 12; i++) {
    const rib = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.14, 4, 6), gold);
    rib.position.set(Math.cos((i / 12) * 6.283) * 0.165, 0, Math.sin((i / 12) * 6.283) * 0.165);
    cap.add(rib);
  }
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.016, 8, 24), gold);
  loop.position.y = 0.17;
  cap.add(loop);
  cap.position.y = -0.07;
  toy.add(cap);
  const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), new THREE.MeshBasicMaterial({ color: 0xc2185b }));
  thread.geometry.translate(0, 0.5, 0);
  thread.position.y = 0.16;
  toy.add(thread);

  // Склодувна трубка
  const pipe = new THREE.Group();
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 5, 24), steel);
  tube.position.y = 2.42;
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.9, 24), new THREE.MeshStandardMaterial({ color: 0xc2185b, roughness: 0.5 }));
  grip.position.y = 1.2;
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.035, 10, 28), steel);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = -0.06;
  pipe.add(tube, grip, lip);
  hang.add(pipe);

  // ---------- Ялинова гілка ----------
  const branch = new THREE.Group();
  scene.add(branch);
  {
    const needles = [];
    const twig = (a, b, c, n, len) => {
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a), new THREE.Vector3(...b), new THREE.Vector3(...c));
      branch.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.035, 7), new THREE.MeshStandardMaterial({ color: 0x5b3a24, roughness: 0.9 })));
      for (let i = 0; i < n; i++) {
        const t = rand();
        needles.push([curve.getPointAt(t), curve.getTangentAt(t), rand() * 6.283, len * (1 - t * 0.35) * (0.8 + rand() * 0.4)]);
      }
    };
    twig([-4.6, 1.2, 0], [-1.4, 0.55, 0], [1.15, -0.08, 0.1], 900, 0.52);
    twig([-2.4, 0.72, 0], [-1.3, 0.95, 0.5], [-0.35, 0.72, 0.9], 420, 0.42);
    twig([-1.7, 0.55, 0], [-0.9, 0.1, 0.2], [-0.55, -0.42, 0.5], 380, 0.4);
    twig([-3.3, 0.9, 0], [-2.7, 0.4, 0.5], [-2.35, -0.15, 0.8], 380, 0.42);
    const geo = new THREE.ConeGeometry(0.02, 1, 4).translate(0, 0.5, 0);
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 }), needles.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
    needles.forEach(([p, tan, a, len], i) => {
      d.set(0, Math.cos(a), Math.sin(a)).addScaledVector(tan, 1.05).normalize();
      m.compose(p, q.setFromUnitVectors(up, d), s.set(1, len, 1));
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, col.set(['#0b5a44', '#127a55', '#0a4a42', '#1c8f5e'][i % 4]));
    });
    mesh.frustumCulled = false;
    branch.add(mesh);
  }

  // ---------- Скалки ----------
  const shards = new THREE.InstancedMesh(
    new THREE.TetrahedronGeometry(0.11), new THREE.MeshStandardMaterial({ color: 0xffa040, emissive: 0xff5a10, emissiveIntensity: 0.7, metalness: 0.3, roughness: 0.15, side: THREE.DoubleSide }), 90);
  shards.visible = false;
  shards.frustumCulled = false;
  scene.add(shards);
  let bits = null;

  // ---------- Стан ----------
  // blow: видуваємо, cool: остигає й фарбується, done: висить на гілці
  let state = 'blow', blowing = false, size = 0, breath = 0;
  let dip = null, spin = 0, spinV = 0, sway = 0, swayV = 0, done = 0, grab = null, greeted = false;

  const say = (t) => { if (hint.textContent !== t) hint.textContent = t; };
  const current = () => [...ball.breaths, ...(size > 0 ? [Math.max(0.12, size)] : [])];
  repaint = (wash) => {
    if (!ball.breaths.length) return;
    paint.draw(ball);
    if (wash && state === 'done') { dip = 0; bell(79 + ball.color * 2, 0, 0.14); }
  };

  const startBlow = () => {
    if (state !== 'blow' || blowing || ball.breaths.length >= 3) return;
    blowing = true;
    size = Math.max(size, 0.12);
    blowBtn.setAttribute('aria-pressed', 'true');
  };
  const endBlow = () => {
    if (!blowing) return;
    blowing = false;
    blowBtn.setAttribute('aria-pressed', 'false');
    if (size < MIN) { say('Закоротко. Тримайте кнопку довше.'); return; }
    ball.breaths.push(Math.round(size * 100) / 100);
    size = 0;
    bell(74 + ball.breaths.length * 3, 0, 0.14);
    coolBtn.hidden = false;
    if (ball.breaths.length === 3) { cool(); return; }
    say('Гарно. Можна остудити, а можна дмухнути ще: знизу виросте наступна кулька.');
  };
  const burst = () => {
    blowing = false;
    size = 0;
    ball.breaths = [];
    blowBtn.setAttribute('aria-pressed', 'false');
    coolBtn.hidden = true;
    say('Луснула. На щастя! Спробуйте ще раз.');
    noise({ freq: 5200, len: 0.35, gain: 0.5, q: 0.5 });
    for (let i = 0; i < 6; i++) bell(92 + Math.floor(Math.random() * 14), i * 0.035, 0.07, 0.5);
    bits = Array.from({ length: 90 }, () => {
      const d = new THREE.Vector3().randomDirection();
      return { p: d.clone().multiplyScalar(0.9).add(new THREE.Vector3(0, 0.8, 0)), v: d.multiplyScalar(2 + Math.random() * 3.5), r: new THREE.Euler(Math.random() * 6, Math.random() * 6, 0), t: 0 };
    });
  };
  const cool = () => {
    if (state !== 'blow' || !ball.breaths.length) return;
    blowing = false;
    size = 0;
    state = 'cool';
    stopMic();
    intro.hidden = true;
    shape(ball.breaths, 128);
    paint.draw(ball);
    noise({ freq: 3500, len: 0.9, gain: 0.25, q: 0.4 });
  };
  const arrive = () => {
    state = 'done';
    swayV = 1.5;
    carol(greeted ? 2 : 6);
    greeted = true;
    showGreeting(greet);
  };

  // Кнопка, пробіл, мікрофон
  blowBtn.addEventListener('pointerdown', (e) => { blowBtn.setPointerCapture(e.pointerId); startBlow(); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) blowBtn.addEventListener(t, endBlow);
  blowBtn.addEventListener('contextmenu', (e) => e.preventDefault());
  blowBtn.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); startBlow(); } });
  blowBtn.addEventListener('keyup', endBlow);
  blowBtn.addEventListener('blur', endBlow);
  coolBtn.addEventListener('click', cool);
  $('#skip').addEventListener('click', () => { if (!ball.breaths.length) ball.breaths = [1.02]; cool(); });
  $('#again').addEventListener('click', () => {
    $('#paint').hidden = $('#share').hidden = false;
    $('#again').textContent = 'Видути іншу';
    $('#again').classList.add('ghost');
    ball.breaths = []; ball.name = ''; size = 0; state = 'blow'; dip = null;
    U.uHeat.value = 1; U.uDip.value = 0;
    greet.hidden = true; greet.classList.remove('on');
    intro.hidden = false; coolBtn.hidden = true;
    $('#skip').hidden = true;
    stage.onResize();
    say('Тримайте кнопку, поки скло росте. Відпустіть, коли досить.');
    blowBtn.focus();
  });

  let mic = null;
  const stopMic = () => { mic?.stream.getTracks().forEach((t) => t.stop()); mic?.ctx.close(); mic = null; micBtn.textContent = 'Дути в мікрофон'; };
  // У вбудованих рамках мікрофон зазвичай закритий: не показуємо кнопку, що не спрацює
  if (!navigator.mediaDevices?.getUserMedia || window.top !== window) micBtn.hidden = true;
  micBtn.addEventListener('click', async () => {
    if (mic) { endBlow(); stopMic(); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } });
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const an = ctx.createAnalyser();
      an.fftSize = 1024;
      ctx.createMediaStreamSource(stream).connect(an);
      mic = { stream, ctx, an, buf: new Uint8Array(an.fftSize), quiet: 0 };
      micBtn.textContent = 'Вимкнути мікрофон';
      say('Дмухайте просто в телефон або ноутбук.');
    } catch {
      say('Мікрофон недоступний. Тримайте кнопку «Дути».');
      micBtn.hidden = true;
    }
  });
  const listen = (dt) => {
    mic.an.getByteTimeDomainData(mic.buf);
    let s = 0;
    for (const v of mic.buf) s += ((v - 128) / 128) ** 2;
    const loud = Math.sqrt(s / mic.buf.length);
    if (loud > 0.11) { mic.quiet = 0; startBlow(); } else if (blowing && (mic.quiet += dt) > 0.28) endBlow();
  };

  // Крутити готову кульку
  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', (e) => { grab = e.clientX; canvas.setPointerCapture(e.pointerId); if (state === 'done') bell(86, 0, 0.1); });
  canvas.addEventListener('pointermove', (e) => {
    if (grab === null) return;
    const dx = e.clientX - grab;
    grab = e.clientX;
    spin += dx * 0.011;
    spinV = dx * 0.5;
    swayV += dx * 0.004;
  });
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { grab = null; });

  // ---------- Камера ----------
  const views = [{}, {}]; // поки дмемо; коли вже висить
  stage.onResize = () => {
    views.forEach((v, i) => {
      if (stage.portrait) {
        const free = roomAbove(i ? greet : intro, i ? 40 : 0);
        Object.assign(v, { d: stage.fit(1.9, 2.5, 1, free.size), x: 0, y: free.shift });
      } else Object.assign(v, { d: stage.fit(2.3, 2.75, 0.5, 0.97), x: 0.2, y: 0 });
    });
  };

  // Кулька з посилання вже готова
  if (sent.length) {
    intro.hidden = true;
    shape(ball.breaths, 128);
    paint.draw(ball);
    U.uHeat.value = 0; U.uDip.value = 1;
    // це подарунок: його не перефарбовують, натомість можна видути свій
    $('#paint').hidden = $('#share').hidden = true;
    $('#again').textContent = 'Видути свою';
    $('#again').classList.remove('ghost');
    done = 1; sway = 0.5;
    state = 'done'; greeted = true;
    setTimeout(() => showGreeting(greet), calm ? 0 : 700);
  } else {
    shape([0.12]);
  }

  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), one = new THREE.Vector3();
  let scale = 1;
  stage.run((dt, time) => {
    if (mic && state === 'blow') listen(dt);

    let shake = 0;
    if (state === 'blow') {
      if (blowing) {
        size += dt * (0.5 - size * 0.24);
        breath -= dt;
        if (breath < 0) { noise({ freq: 380 + size * 500, len: 0.3, gain: 0.12, q: 0.6 }); breath = 0.13; }
        if (size > TREMBLE) { shake = (size - TREMBLE) * 0.16; say('Ой, обережно!'); }
        if (size > MAX) burst();
      }
      const list = current();
      shape(list.length ? list : [0.13 + Math.sin(time * 2) * 0.008], 64);
      U.uHeat.value = 1;
      spin += dt * 0.9;
    } else if (state === 'cool') {
      // остигає → дзеркало → фарба
      U.uHeat.value = Math.max(0, U.uHeat.value - dt / 1.1);
      if (U.uHeat.value === 0) U.uDip.value = Math.min(1, U.uDip.value + dt / 1.3);
      done = Math.min(1, done + dt / 2);
      spin = ease(spin, Math.round(spin / Math.PI) * Math.PI, 3, dt);
      if (U.uDip.value === 1) arrive();
    } else {
      if (dip !== null) { dip += dt / 0.8; U.uDip.value = Math.min(1, dip); if (dip >= 1) dip = null; }
      if (grab === null) {
        spin += spinV * dt;
        spinV *= Math.exp(-1.6 * dt);
        // заспокоюється іменем до глядача
        if (Math.abs(spinV) < 0.3) spin = ease(spin, Math.round(spin / Math.PI) * Math.PI + (calm ? 0 : Math.sin(time * 0.5) * 0.3), 1.2, dt);
      }
    }
    if (state === 'blow') done = Math.max(0, done - dt * 1.5);

    // Маятник
    swayV += (-sway * 7 - swayV * 0.55) * dt;
    sway += swayV * dt;
    hang.rotation.z = calm ? 0 : sway * 0.22 + (state === 'done' ? Math.sin(time * 0.9) * 0.018 : 0);
    hang.position.x = (Math.random() - 0.5) * shake;
    toy.rotation.y = spin;

    // Щоб велика іграшка з трьох куль лишалася в кадрі
    const h = U.uTop.value;
    scale = ease(scale, Math.min(1.45, 3.5 / Math.max(h, 2.35)), 4, dt);
    toy.scale.setScalar(scale);

    const k = smooth(done);
    camera.position.set(0, 0.45, lerp(views[0].d, views[1].d, k));
    camera.lookAt(0, 0.45, 0);
    stage.offset.x = views[0].x;
    stage.offset.y = lerp(views[0].y, views[1].y, k);
    pipe.position.y = k * 6;
    pipe.visible = k < 0.99;
    cap.visible = thread.visible = k > 0.35;
    cap.position.y = -0.07 + (1 - smooth((done - 0.35) / 0.4)) * 1.6;
    thread.position.y = cap.position.y + 0.24;
    branch.position.set(0.05, lerp(4.4, 2.78, k), -0.15);
    thread.scale.y = Math.max(0.01, (branch.position.y - 2.0 - thread.position.y * scale) / scale);

    ember.intensity = U.uHeat.value * 9;

    if (bits) {
      shards.visible = true;
      let alive = false;
      bits.forEach((b, i) => {
        b.t += dt;
        b.v.y -= 9 * dt;
        b.p.addScaledVector(b.v, dt);
        b.r.x += dt * 6;
        if (b.p.y > -6) alive = true;
        shards.setMatrixAt(i, m4.compose(b.p, q4.setFromEuler(b.r), one.setScalar(1 - clamp(b.t / 2) * 0.5)));
      });
      shards.instanceMatrix.needsUpdate = true;
      if (!alive) { bits = null; shards.visible = false; }
    }
  });
}
