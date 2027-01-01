// Спільне для всіх листівок: імена з посилання, вітання, вікно «Підписати й надіслати».
//
// Імена живуть у частині адреси після # (…/koza/#to=Оленко&from=Валя).
// Браузер цю частину на сервер не надсилає, тож імен ніхто, крім адресата, не бачить.

const clean = (s, max = 40) => (s || '').replace(/\s+/g, ' ').trim().slice(0, max);

export function readCard() {
  const q = new URLSearchParams(location.hash.slice(1));
  return { to: clean(q.get('to')), from: clean(q.get('from')), q };
}

export const card = readCard();
// Нове посилання, вставлене в ту саму вкладку, має відкрити нову листівку.
addEventListener('hashchange', () => location.reload());

export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const lowerFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);

/** «Оленко, з Новим 2027 роком!» або просто «З Новим 2027 роком!» */
export const addressed = (phrase, to = card.to) => (to ? `${to}, ${lowerFirst(phrase)}` : phrase);

/** Підставляє ім'я в [data-greeting] і підпис у [data-sign]. */
function fillGreeting(section) {
  const head = section.querySelector('[data-greeting]');
  head.textContent = addressed(head.dataset.greeting);
  const sign = section.querySelector('[data-sign]');
  sign.textContent = card.from;
  sign.hidden = !card.from;
  return head;
}

export function showGreeting(section) {
  const head = fillGreeting(section);
  section.hidden = false;
  requestAnimationFrame(() => section.classList.add('on'));
  head.tabIndex = -1;
  head.focus({ preventScroll: true });
}

/**
 * Вільне місце над текстовою панеллю на телефоні, у частках висоти екрана.
 * Панель міряємо заздалегідь, з уже підставленим іменем: довгі імена займають більше рядків.
 */
export function roomAbove(panel, barPx = 56, least = 0.16) {
  const was = panel.hidden;
  if (panel.querySelector('[data-greeting]')) fillGreeting(panel);
  panel.hidden = false;
  const top = panel.getBoundingClientRect().top;
  panel.hidden = was;
  const h = innerHeight;
  const free = Math.max(least, (top - barPx - 8) / h);
  return { size: free, shift: barPx / h + free / 2 - 0.5 };
}

export function buildLink(base, { to, from, ...extra }) {
  const q = new URLSearchParams();
  if (clean(to)) q.set('to', clean(to));
  if (clean(from)) q.set('from', clean(from));
  for (const [k, v] of Object.entries(extra)) if (v !== undefined && v !== '') q.set(k, v);
  const hash = q.toString();
  return base.split('#')[0] + (hash ? '#' + hash : '');
}

export async function copyText(text, fallbackInput) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    fallbackInput.hidden = false;
    fallbackInput.value = text;
    fallbackInput.select();
    return false;
  }
}

/** Вікно створення іменного посилання. extra() додає параметри самої листівки. */
export function mountShare(buttons, { title = 'Підписати листівку', extra = () => ({}), onName } = {}) {
  const d = document.createElement('dialog');
  d.className = 'share';
  d.setAttribute('aria-labelledby', 'share-title');
  d.innerHTML = `
    <form method="dialog">
      <h2 id="share-title"></h2>
      <label class="field"><span>Кого вітаємо (як звертаєтесь)</span>
        <input id="share-to" maxlength="40" autocomplete="off" placeholder="Оленко, бабусю, друзі"></label>
      <label class="field"><span>Підпис</span>
        <input id="share-from" maxlength="40" autocomplete="off" placeholder="Ваше ім'я"></label>
      <div class="row">
        <button type="button" class="btn" data-copy>Скопіювати посилання</button>
        <button type="button" class="btn ghost" data-send hidden>Надіслати</button>
        <button class="link close">Закрити</button>
      </div>
      <p class="status" role="status"></p>
      <input class="manual" aria-label="Посилання на листівку" readonly hidden>
    </form>`;
  document.body.append(d);
  d.querySelector('h2').textContent = title;
  const to = d.querySelector('#share-to');
  const from = d.querySelector('#share-from');
  const status = d.querySelector('.status');
  const link = () => buildLink(location.href, { to: to.value, from: from.value, ...extra() });

  const copy = async () => {
    const ok = await copyText(link(), d.querySelector('.manual'));
    status.textContent = ok
      ? 'Посилання скопійовано. Вставте його в чат.'
      : 'Браузер не дав скопіювати. Виділіть посилання нижче вручну.';
  };
  d.querySelector('form').addEventListener('submit', (e) => {
    // Enter у полі має копіювати, а не закривати вікно
    if (!e.submitter?.classList.contains('close')) { e.preventDefault(); copy(); }
  });
  d.querySelector('[data-copy]').addEventListener('click', copy);
  to.addEventListener('input', () => { status.textContent = ''; onName?.(clean(to.value)); });
  from.addEventListener('input', () => { status.textContent = ''; });
  to.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); from.focus(); } });
  from.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); copy(); } });

  const send = d.querySelector('[data-send]');
  if (navigator.share) {
    send.hidden = false;
    send.addEventListener('click', async () => {
      try {
        await navigator.share({ title: document.title, url: link() });
      } catch (e) {
        if (e.name !== 'AbortError') status.textContent = 'Не вдалося відкрити меню надсилання. Скопіюйте посилання.';
      }
    });
  }
  for (const b of buttons) b.addEventListener('click', () => { status.textContent = ''; d.showModal(); });
  return d;
}

/** Якщо 3D недоступне, вітання все одно має дійти. */
export function no3d(section, intro) {
  document.body.classList.add('no3d');
  intro.hidden = true;
  showGreeting(section);
}
