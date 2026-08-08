/* ============================================================
   FORMA • школа дизайна — SPA-фронтенд (hash-роутер, без сборки)
   ============================================================ */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => new Intl.NumberFormat('ru-RU').format(n) + ' ₽';
const fmtDate = iso => new Date(iso.includes('T') ? iso : iso + 'T00:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' });
const fmtTime = iso => new Date(iso.includes('T') ? iso : iso + 'T00:00:00').toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

let state = { token: localStorage.getItem('forma_token'), me: null };
let pollTimer = null;
let currentRoot = '';

/* ---------- API ---------- */
async function api(path, opts = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (state.token) headers.Authorization = 'Bearer ' + state.token;
  let r;
  try {
    r = await fetch('/api' + path, { method: opts.method || 'GET', headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
  } catch {
    throw Object.assign(new Error('Сервер недоступен'), { status: 0 });
  }
  let data = {};
  try { data = await r.json(); } catch { }
  if (!r.ok) {
    const err = new Error(data.error || 'Ошибка запроса');
    err.status = r.status;
    throw err;
  }
  return data;
}

function toast(msg, type = 'ok') {
  const t = document.createElement('div');
  t.className = 'toast' + (type === 'err' ? ' err' : '');
  t.textContent = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; t.style.transition = '.4s'; setTimeout(() => t.remove(), 400); }, 3600);
}
function setPoll(fn, ms) { clearInterval(pollTimer); pollTimer = fn ? setInterval(fn, ms) : null; }
function setToken(t) { state.token = t; t ? localStorage.setItem('forma_token', t) : localStorage.removeItem('forma_token'); }
async function loadMe() { state.me = await api('/me'); return state.me; }
function logout() { setToken(null); state.me = null; location.hash = '#/'; toast('Вы вышли из аккаунта'); }
function goSection(id) {
  if (currentRoot !== '') {
    location.hash = '#/';
    setTimeout(() => scrollToId(id), 120);
  } else scrollToId(id);
}
function scrollToId(id) {
  const el = document.getElementById(id);
  if (el) window.scrollTo({ top: el.offsetTop - 84, behavior: 'smooth' });
}

/* ---------- иконки ---------- */
const ic = {
  check: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>',
  chev: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>',
  shield: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
  play: '<svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
  cursor: '<svg viewBox="0 0 24 24"><path d="M5 3l14 8-6.6 1.4L9.5 19z"/></svg>'
};

/* ---------- общие блоки ---------- */
function navHTML() {
  const u = state.me?.user;
  return `<header class="site-head"><div class="container head-in">
    <a class="logo" href="#/"><span class="logo-mark">F</span><span>FORMA<small>школа дизайна</small></span></a>
    <nav class="nav-links">
      <a data-nav="program">Программа</a>
      <a data-nav="pricing">Тарифы</a>
      <a data-nav="reviews">Отзывы</a>
      <a data-nav="faq">Вопросы</a>
    </nav>
    <div class="head-actions">
      ${u ? `<span class="head-user">Привет, <b>${esc(u.name.split(' ')[0])}</b></span>
        ${u.role === 'admin' ? '<a class="btn btn-sm btn-ghost" href="#/admin">Админ</a>' : ''}
        <a class="btn btn-sm" href="#/dashboard">Кабинет</a>
        <button class="btn btn-sm btn-ghost" data-logout>Выйти</button>`
      : `<a class="btn btn-sm btn-ghost" href="#/login">Войти</a>
         <a class="btn btn-sm btn-accent" href="#/checkout?tariff=2">Записаться</a>`}
    </div>
  </div></header>`;
}
function footerHTML() {
  return `<footer class="footer"><div class="container">
    <div class="foot-grid">
      <div><a class="logo" href="#/"><span class="logo-mark">F</span><span>FORMA<small>школа дизайна</small></span></a>
        <p class="foot-about">Онлайн-школа дизайна. Учим профессии с нуля: практика, кураторы и портфолио в каждом курсе.</p></div>
      <div><h4>Курс</h4><a data-nav="program">Программа</a><a data-nav="pricing">Тарифы</a><a data-nav="reviews">Отзывы</a></div>
      <div><h4>Кабинет</h4><a href="#/login">Вход для учеников</a><a href="#/checkout?tariff=2">Поступить</a><a href="#/dashboard">Личный кабинет</a></div>
      <div><h4>Контакты</h4><a href="mailto:hello@forma.school">hello@forma.school</a><a href="tel:+78001234567">8 800 123-45-67</a><a>Telegram: @forma_school</a></div>
    </div>
    <div class="foot-bottom"><span>© 2026 FORMA. Демо-проект образовательной платформы.</span><span>ИП «Форма» • ОГРНИП 0000000000</span></div>
  </div></footer>`;
}

/* ---------- роутер ---------- */
function parseHash() {
  const h = location.hash.replace(/^#/, '') || '/';
  const [pathPart, queryStr] = h.split('?');
  return { parts: pathPart.split('/').filter(Boolean), query: new URLSearchParams(queryStr || '') };
}

async function render() {
  setPoll(null);
  const { parts, query } = parseHash();
  currentRoot = parts[0] || '';
  const app = $('#app');
  window.scrollTo(0, 0);
  try {
    switch (currentRoot) {
      case '': await pageLanding(app); break;
      case 'checkout': await pageCheckout(app, query); break;
      case 'pay': await pagePay(app, parts[1]); break;
      case 'success': pageSuccess(app); break;
      case 'login': pageLogin(app); break;
      case 'dashboard': await pageDashboard(app, parts[1] || 'overview'); break;
      case 'lesson': await pageLesson(app, parts[1]); break;
      case 'admin': await pageAdmin(app, parts[1] || 'stats'); break;
      default: location.hash = '#/';
    }
  } catch (e) {
    if (e.status === 401) { location.hash = '#/login'; return; }
    app.innerHTML = navHTML() + `<div class="err-screen"><h1>Упс…</h1><p>${esc(e.message)}</p><a class="btn btn-accent" href="#/">На главную</a></div>`;
  }
  bindGlobal();
  observeReveal();
}
window.addEventListener('hashchange', render);

function bindGlobal() {
  const head = $('.site-head');
  if (head) {
    const onScroll = () => head.classList.toggle('scrolled', window.scrollY > 10);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }
  $$('[data-logout]').forEach(b => b.onclick = logout);
  $$('[data-nav]').forEach(a => a.onclick = () => goSection(a.dataset.nav));
}
let revealObs = null;
function observeReveal() {
  revealObs?.disconnect();
  revealObs = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('on'); revealObs.unobserve(e.target); } });
  }, { threshold: .12 });
  $$('.rv').forEach((el, i) => { el.style.transitionDelay = (i % 6) * 60 + 'ms'; revealObs.observe(el); });
}
function animateCounters(root) {
  $$('[data-count]', root).forEach(el => {
    const target = +el.dataset.count;
    const dur = 1400; const start = performance.now();
    const tick = now => {
      const p = Math.min((now - start) / dur, 1);
      el.textContent = new Intl.NumberFormat('ru-RU').format(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
function bindAccordions(root, single = true) {
  $$('.acc-head', root).forEach(h => h.addEventListener('click', () => {
    const item = h.closest('.acc-item');
    const wasOpen = item.classList.contains('open');
    if (single) $$('.acc-item.open', item.closest('.acc')).forEach(o => o.classList.remove('open'));
    item.classList.toggle('open', !wasOpen);
  }));
}

/* ============================================================
   ЛЕНДИНГ
   ============================================================ */
const AUDIENCES = [
  ['01', 'Новичкам без опыта', 'Вы никогда не открывали Figma и не знаете, с чего начать. Курс ведёт за руку: от первого фрейма до готового кейса в портфолио — без воды и «поймите сами».'],
  ['02', 'Самоучкам', 'Вы смотрели ролики, пробовали сами, но знания хаотичны. Мы разложим всё по полочкам, закроем пробелы и дадим систему, которой не хватает самоучкам.'],
  ['03', 'Фрилансерам смежных профессий', 'Верстальщикам, маркетологам, SMM-специалистам, которые хотят поднять чек и брать заказы на дизайн самостоятельно.']
];
const REVIEWS = [
  ['Анна Соколова', 'была бухгалтером → junior-дизайнер', '47', 'Пришла с абсолютного нуля. Через 2 недели собрала первый лендинг, а через месяц после курса — устроилась в студию. Куратор разбирал каждую домашку до мелочей.'],
  ['Максим Литвинов', 'фрилансер, веб-дизайн', '12', 'Два года «учился по ютубу» и топтался на месте. Здесь впервые получил структуру и обратную связь. Первые 3 заказа на фрилансе закрыл ещё во время учёбы.'],
  ['Ольга Дёмина', 'студентка, 19 лет', '32', 'Самое ценное — модуль про портфолио. Преподаватель показал, как упаковать учебные работы так, что они выглядят как реальные проекты.'],
  ['Игорь Савельев', 'дизайнер на фрилансе', '59', 'Курс окупился за первые две недели фриланса. Отдельное спасибо за уроки по переговорам с клиентами — это то, о чём молчат все бесплатные материалы.'],
  ['Дарья Ким', 'ушла из офиса на фриланс', '25', 'Боялась, что онлайн — это «записался и забыл». Тут наоборот: дедлайны, разборы, чат потока. Впервые довела обучение до конца и получила сертификат.']
];
const FAQ = [
  ['Нужен ли опыт или умение рисовать?', 'Нет. Курс построен с нуля: мы не требуем никаких входных навыков. Умение рисовать для веб-дизайна не нужно — мы работаем с готовыми элементами, сетками и типографикой.'],
  ['Какие программы понадобятся?', 'Только Figma — она работает прямо в браузере, бесплатна и идёт на любом компьютере старше 2015 года. Все уроки записаны в актуальной версии.'],
  ['Сколько времени нужно уделять учёбе?', 'В среднем 1–2 часа в день. Программа рассчитана на 30 дней, но доступ остаётся надолго — можно проходить в своём темпе и пересматривать уроки.'],
  ['А если курс мне не подойдёт?', 'В течение 14 дней после старта вернём полную стоимость без вопросов и объяснений. Достаточно написать в поддержку из личного кабинета.'],
  ['Будет ли сертификат?', 'Да. На тарифах «Стандарт» и «VIP» после защиты финального проекта вы получаете именной сертификат, который можно добавить в резюме и LinkedIn.']
];

async function pageLanding(app) {
  document.title = 'FORMA — научись дизайну с нуля за 30 дней';
  const [tariffs, course] = await Promise.all([api('/tariffs'), api('/course')]);

  const tickerItems = ['Figma', 'Типографика', 'Композиция', 'Цвет', 'UI / UX', 'Портфолио', 'Фриланс', 'Насмотренность']
    .map(t => `<span>✦&nbsp;&nbsp;${t}</span>`).join('');

  app.innerHTML = navHTML() + `
  <!-- ГЕРОЙ -->
  <section class="hero"><div class="container hero-grid">
    <div class="hero-left">
      <span class="pill"><i></i> Онлайн-курс · старт потока 1 сентября</span>
      <h1 class="h1">Научись дизайну с нуля <span class="accent">за 30 дней</span></h1>
      <p class="hero-sub">Пошаговый курс, который превратит тебя в профессионального дизайнера. Практика с первого дня, кураторы и портфолио на выходе.</p>
      <div class="hero-ctas">
        <a class="btn btn-accent btn-lg" href="#/checkout?tariff=2">Записаться на курс</a>
        <a class="btn btn-ghost btn-lg" href="#/lesson/1">▶&nbsp; Первый урок — бесплатно</a>
      </div>
      <div class="hero-stats">
        <div class="stat"><b><span data-count="2400">0</span><em>+</em></b><span>выпускников</span></div>
        <div class="stat"><b>4.8<em>/5</em></b><span>оценка курса</span></div>
        <div class="stat"><b>${course.totalLessons}<em></em></b><span>уроков · 8 ч практики</span></div>
      </div>
    </div>
    <div class="hero-right">
      <span class="plus-mark" style="top:-24px;left:-10px">+</span>
      <span class="plus-mark" style="bottom:-18px;left:38%">+</span>
      <div class="course-card">
        <div class="cc-label">Интенсив · поток #14</div>
        <div class="cc-big">30 <small>дней</small></div>
        <div class="cc-desc">до новой профессии и первого кейса в портфолио</div>
        <div class="cc-progress"><span><em>Прогресс потока</em><em>68%</em></span><div class="cc-bar"><i></i></div></div>
        <div class="chips">
          <span class="chip hot">Figma</span><span class="chip">Типографика</span><span class="chip">Композиция</span>
          <span class="chip">Портфолио</span><span class="chip hot">Сертификат</span>
        </div>
      </div>
      <div class="cursor c1">${ic.cursor}<span>Аня</span></div>
      <div class="cursor c2">${ic.cursor}<span>Максим</span></div>
      <div class="cursor c3">${ic.cursor}<span>Ольга</span></div>
    </div>
  </div></section>

  <!-- БЕГУЩАЯ СТРОКА -->
  <div class="ticker"><div class="ticker-track">${tickerItems.repeat(2)}${tickerItems.repeat(2)}</div></div>

  <!-- КОМУ ПОДХОДИТ -->
  <section class="section" id="audience"><div class="container">
    <div class="s-head rv"><div><span class="kicker">Кому подходит</span><h2 class="h2">Курс создан для тех,<br>кто начинает</h2></div>
      <p>Не нужен опыт, талант или «врождённое чувство прекрасного». Нужны 1–2 часа в день.</p></div>
    <div>
      ${AUDIENCES.map(([n, t, d], i) => `<div class="aud-row rv">
        <div class="aud-num">${n}</div><h3>${t}</h3><p>${d}</p><div class="aud-arrow">→</div>
      </div>`).join('')}
    </div>
  </div></section>

  <!-- ПРОГРАММА -->
  <section class="section" id="program" style="background:rgba(255,255,255,.012);border-top:1px solid var(--line-soft);border-bottom:1px solid var(--line-soft)">
    <div class="container">
      <div class="s-head rv"><div><span class="kicker">Программа курса</span><h2 class="h2">5 модулей · ${course.totalLessons} уроков</h2></div>
        <p>От теории — к практике: каждый модуль заканчивается заданием с разбором.</p></div>
      <div class="acc">
        ${course.modules.map((m, i) => `
        <div class="acc-item rv ${i === 0 ? 'open' : ''}">
          <button class="acc-head">
            <span class="acc-num">0${i + 1}</span>
            <span class="acc-title">${esc(m.title)}<small>${m.lessons.length} урока · ${esc(m.description)}</small></span>
            <span></span><span class="chev">${ic.chev}</span>
          </button>
          <div class="acc-body"><div>
            ${m.lessons.map(l => `<div class="l-row">
              <span class="l-idx">${String(l.position).padStart(2, '0')}</span>
              <span>${esc(l.title)}</span>
              ${l.free ? '<span class="tag-free">бесплатно</span>' : '<span></span>'}
              <span class="l-dur">${esc(l.duration)}</span>
            </div>`).join('')}
          </div></div>
        </div>`).join('')}
      </div>
    </div>
  </section>

  <!-- ТАРИФЫ -->
  <section class="section" id="pricing"><div class="container">
    <div class="s-head rv"><div><span class="kicker">Тарифы</span><h2 class="h2">Выберите свой формат</h2></div>
      <p>Рассрочка 0% на 6 месяцев. Возврат в течение 14 дней.</p></div>
    <div class="price-grid">
      ${tariffs.map(t => `
      <div class="price-card rv ${t.popular ? 'pop' : ''}">
        ${t.popular ? '<span class="p-badge">Хит продаж</span>' : ''}
        <div class="p-name">${esc(t.name)}</div>
        <div class="p-price">${fmt(t.price)}</div>
        ${t.old_price ? `<div class="p-old">${fmt(t.old_price)}</div>` : '<div class="p-old">&nbsp;</div>'}
        <ul class="p-feats">${t.features.map(f => `<li>${ic.check}${esc(f)}</li>`).join('')}</ul>
        <a class="btn ${t.popular ? 'btn-accent' : 'btn-ghost'} btn-block btn-lg" href="#/checkout?tariff=${t.id}">Выбрать тариф</a>
      </div>`).join('')}
    </div>
    <p class="price-note rv">🔒 Оплата через ЮKassa: карты РФ, СБП, рассрочка. Доступ выдаётся автоматически сразу после оплаты.</p>
  </div></section>

  <!-- ОТЗЫВЫ -->
  <section class="section" id="reviews" style="background:rgba(255,255,255,.012);border-top:1px solid var(--line-soft);border-bottom:1px solid var(--line-soft)">
    <div class="container">
      <div class="s-head rv"><div><span class="kicker">Отзывы</span><h2 class="h2">Что говорят выпускники</h2></div>
        <div class="rev-nav"><button class="rev-btn rev-prev">←</button><button class="rev-btn rev-next">→</button></div></div>
      <div class="rev-track rv">
        ${REVIEWS.map(([name, role, img, text]) => `
        <div class="rev-card">
          <div class="rev-head">
            <img class="avatar" src="https://i.pravatar.cc/96?img=${img}" alt="${esc(name)}" onerror="this.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 48 48%22%3E%3Crect width=%2248%22 height=%2248%22 fill=%22%2300b4d8%22/%3E%3Ctext x=%2224%22 y=%2231%22 font-size=%2220%22 font-weight=%22800%22 text-anchor=%22middle%22 fill=%22%230a0a0a%22%3E${esc(name[0])}%3C/text%3E%3C/svg%3E'">
            <div><b>${esc(name)}</b><span>${esc(role)}</span></div>
          </div>
          <div class="stars">★★★★★</div>
          <p>«${text}»</p>
        </div>`).join('')}
      </div>
    </div>
  </section>

  <!-- FAQ -->
  <section class="section faq" id="faq"><div class="container">
    <div class="s-head rv"><div><span class="kicker">Вопрос — ответ</span><h2 class="h2">Частые вопросы</h2></div></div>
    <div class="acc">
      ${FAQ.map(([q, a], i) => `
      <div class="acc-item rv ${i === 0 ? 'open' : ''}">
        <button class="acc-head"><span class="acc-title">${q}</span><span class="chev">${ic.chev}</span></button>
        <div class="acc-body"><div><p>${a}</p></div></div>
      </div>`).join('')}
    </div>
  </div></section>

  <!-- ФИНАЛЬНЫЙ CTA -->
  <section class="section" style="padding-top:40px"><div class="container">
    <div class="cta-band rv">
      <div><h2>Поток стартует 1 сентября. Осталось 14 мест</h2>
        <p>Зафиксируйте цену со скидкой до конца недели</p></div>
      <a class="btn btn-dark btn-lg" href="#/checkout?tariff=2">Записаться →</a>
    </div>
  </div></section>
  ` + footerHTML();

  bindAccordions(app);
  animateCounters(app);
  const track = $('.rev-track', app);
  if (track) {
    $('.rev-prev', app).onclick = () => track.scrollBy({ left: -390, behavior: 'smooth' });
    $('.rev-next', app).onclick = () => track.scrollBy({ left: 390, behavior: 'smooth' });
  }
}

/* ============================================================
   СТРАНИЦА ОПЛАТЫ
   ============================================================ */
async function pageCheckout(app, query) {
  document.title = 'Оплата — FORMA';
  const tariffs = await api('/tariffs');
  const selId = Number(query.get('tariff')) || (tariffs.find(t => t.popular)?.id ?? tariffs[0].id);

  app.innerHTML = navHTML() + `
  <section class="section" style="padding-top:50px"><div class="container co-grid">
    <div>
      <span class="kicker">Оформление</span>
      <h1 class="co-title">Запись на курс</h1>
      <form id="co-form">
        <div class="field"><label>1. Выберите тариф</label>
          <div class="tariff-radios">
            ${tariffs.map(t => `
            <label class="t-radio">
              <input type="radio" name="tariff" value="${t.id}" ${t.id === selId ? 'checked' : ''}>
              <span class="t-box">
                <span><b>${esc(t.name)}</b>${t.popular ? ' <span class="t-pop">· хит</span>' : ''}<small>${esc(t.features[0])}</small></span>
                <span class="t-price">${fmt(t.price)}</span>
              </span>
            </label>`).join('')}
          </div>
        </div>
        <div class="field"><label>2. Ваше имя *</label><input name="name" required placeholder="Иван Петров"></div>
        <div class="modal-row">
          <div class="field"><label>Email *</label><input name="email" type="email" required placeholder="you@mail.ru"><div class="hint">На него придёт доступ к курсу</div></div>
          <div class="field"><label>Телефон</label><input name="phone" placeholder="+7 900 000-00-00"></div>
        </div>
        <div class="field"><label>3. Пароль для личного кабинета *</label><input name="password" type="password" minlength="6" required placeholder="Минимум 6 символов">
          <div class="hint">Кабинет создастся автоматически сразу после оплаты</div></div>
        <div class="form-err" id="co-err"></div>
        <button class="btn btn-accent btn-lg btn-block" id="co-btn">Оплатить</button>
      </form>
    </div>
    <aside class="summary" id="co-summary"></aside>
  </div></section>` + footerHTML();

  const summary = $('#co-summary');
  const refresh = () => {
    const id = Number($('input[name=tariff]:checked', app).value);
    const t = tariffs.find(x => x.id === id);
    $('#co-btn').textContent = `Оплатить ${fmt(t.price)}`;
    summary.innerHTML = `
      <h3>Ваш заказ</h3>
      <div class="sum-row"><span>Курс</span><b>«Дизайн за 30 дней»</b></div>
      <div class="sum-row"><span>Тариф</span><b>${esc(t.name)}</b></div>
      <div class="sum-row"><span>Формат</span><b>Онлайн, навсегда*</b></div>
      <div class="sum-total"><span>Итого</span><span><b>${fmt(t.price)}</b>
        ${t.old_price ? `<span class="disc">выгода ${fmt(t.old_price - t.price)}</span>` : ''}</span></div>
      <div class="pay-methods"><span class="pm">ЮKASSA</span><span class="pm">VISA / MC / МИР</span><span class="pm">СБП</span><span class="pm">РАССРОЧКА 0%</span></div>
      <div class="guarantee">${ic.shield}<span>Гарантия возврата 14 дней. Оплата защищена — данные карты не попадают на наш сервер.</span></div>`;
  };
  refresh();
  $$('input[name=tariff]', app).forEach(r => r.addEventListener('change', refresh));

  $('#co-form').addEventListener('submit', async e => {
    e.preventDefault();
    const btn = $('#co-btn');
    const fd = new FormData(e.target);
    $('#co-err').textContent = '';
    btn.disabled = true;
    btn.innerHTML = '<span class="spin"></span> Создаём платёж…';
    try {
      const r = await api('/payments/create', {
        method: 'POST',
        body: {
          name: fd.get('name'), email: fd.get('email'), phone: fd.get('phone'),
          password: fd.get('password'), tariffId: Number(fd.get('tariff'))
        }
      });
      setToken(r.token);
      await loadMe();
      if (r.mode === 'demo') location.hash = '#/pay/' + r.paymentId;
      else window.location.href = r.confirmationUrl; // редирект в ЮKassa
    } catch (err) {
      $('#co-err').textContent = err.message;
      btn.disabled = false;
      btn.textContent = 'Оплатить';
      refresh();
    }
  });
}

/* ---------- демо-оплата ---------- */
async function pagePay(app, id) {
  document.title = 'Оплата картой — FORMA';
  const info = await api(`/payments/${id}/info`);
  app.innerHTML = navHTML() + `
  <div class="paydemo">
    <span class="kicker">Шаг 2 из 2</span>
    <h1 class="co-title" style="margin:10px 0 0">Оплата заказа №${info.id}</h1>
    <p style="color:var(--muted)">Тариф «${esc(info.tariff)}» · <b style="color:#fff">${fmt(info.amount)}</b></p>
    <div class="bank-card">
      <div class="pc-top"><div class="pc-chip"></div><span style="font-weight:800;letter-spacing:.1em">FORMA PAY</span></div>
      <div class="pc-num">4276 •••• •••• 1337</div>
      <div class="pc-row"><span>ИВАН ПЕТРОВ</span><span>09/28</span></div>
    </div>
    <div class="demo-note"><b>Демо-режим.</b> Реальные деньги не списываются. При подключённой ЮKassa здесь происходит редирект на защищённую страницу оплаты.</div>
    <button class="btn btn-accent btn-lg btn-block" id="pay-btn">Подтвердить оплату ${fmt(info.amount)}</button>
  </div>`;

  $('#pay-btn').onclick = async () => {
    const btn = $('#pay-btn');
    btn.disabled = true;
    btn.innerHTML = '<span class="spin"></span> Проводим платёж…';
    setTimeout(async () => {
      try {
        await api(`/payments/${id}/demo-confirm`, { method: 'POST' });
        await loadMe();
        location.hash = '#/success';
      } catch (e) { toast(e.message, 'err'); btn.disabled = false; btn.textContent = 'Попробовать снова'; }
    }, 1500);
  };
}

function pageSuccess(app) {
  document.title = 'Оплата прошла — FORMA';
  app.innerHTML = navHTML() + `
  <div class="success">
    <svg class="big-check" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46"/><path d="M32 52l12 12 24-26"/></svg>
    <h1>Оплата прошла!</h1>
    <p>Личный кабинет создан, доступ ко всем урокам вашего тарифа уже открыт. Письмо с деталями отправили на почту.</p>
    <div class="hero-ctas">
      <a class="btn btn-accent btn-lg" href="#/dashboard">Перейти в кабинет</a>
      <a class="btn btn-ghost btn-lg" href="#/lesson/2">Начать второй урок →</a>
    </div>
  </div>`;
}

/* ---------- вход ---------- */
function pageLogin(app) {
  document.title = 'Вход — FORMA';
  app.innerHTML = navHTML() + `
  <div class="auth"><div class="auth-card">
    <h1>Вход в кабинет</h1>
    <p class="sub">Уроки, прогресс, чат с поддержкой и история платежей</p>
    <form id="login-form">
      <div class="field"><label>Email</label><input name="email" type="email" required placeholder="you@mail.ru"></div>
      <div class="field"><label>Пароль</label><input name="password" type="password" required placeholder="••••••••"></div>
      <div class="form-err" id="login-err"></div>
      <button class="btn btn-accent btn-block btn-lg">Войти</button>
    </form>
    <div class="hint-box">
      Демо-доступы:<br>Ученик — <b>student@demo.ru</b> / <b>demo123</b><br>
      Админ — <b>admin@design.pro</b> / <b>admin123</b><br>
      Нет аккаунта? <a href="#/checkout?tariff=2" style="color:var(--accent)">Запишитесь на курс</a> — кабинет создастся автоматически.
    </div>
  </div></div>`;
  $('#login-form').addEventListener('submit', async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      const r = await api('/auth/login', { method: 'POST', body: { email: fd.get('email'), password: fd.get('password') } });
      setToken(r.token);
      await loadMe();
      toast('С возвращением, ' + state.me.user.name.split(' ')[0] + '!');
      location.hash = state.me.user.role === 'admin' ? '#/admin' : '#/dashboard';
    } catch (err) { $('#login-err').textContent = err.message; }
  });
}

/* ============================================================
   ЛИЧНЫЙ КАБИНЕТ
   ============================================================ */
function dashNav(tab) {
  const items = [
    ['overview', 'Обзор'], ['lessons', 'Уроки'], ['progress', 'Прогресс'],
    ['support', 'Поддержка'], ['payments', 'Платежи']
  ];
  return `<aside class="side">
    ${items.map(([id, label]) => `<a class="side-link ${tab === id ? 'active' : ''}" href="#/dashboard/${id}"><i></i>${label}</a>`).join('')}
    ${state.me.user.role === 'admin' ? '<a class="side-link" href="#/admin"><i></i>Админ-панель</a>' : ''}
    <button class="side-link side-exit" data-logout><i></i>Выйти</button>
  </aside>`;
}
const RING_C = 2 * Math.PI * 52;
function ringHTML(pct, sub) {
  return `<div class="ring-wrap">
    <svg class="ring" viewBox="0 0 120 120">
      <circle class="ring-bg" cx="60" cy="60" r="52"/>
      <circle class="ring-fg" cx="60" cy="60" r="52" stroke-dasharray="${RING_C}" stroke-dashoffset="${RING_C * (1 - pct / 100)}"/>
    </svg>
    <div class="ring-label">${pct}%</div><div class="ring-sub">${sub}</div>
  </div>`;
}

async function pageDashboard(app, tab) {
  if (!state.me) { location.hash = '#/login'; return; }
  document.title = 'Личный кабинет — FORMA';
  const [course, history] = await Promise.all([api('/course'), api('/payments/history')]);
  const done = new Set(state.me.completed);
  const total = course.totalLessons;
  const pct = total ? Math.round(done.size / total * 100) : 0;
  const flat = course.modules.flatMap(m => m.lessons);
  const nextLesson = flat.find(l => !done.has(l.id));

  app.innerHTML = navHTML() + `<div class="container"><div class="shell">
    ${dashNav(tab)}
    <div class="main" id="dash-main"></div>
  </div></div>`;

  const main = $('#dash-main');
  const statusMap = { paid: ['Оплачен', 'b-ok'], pending: ['Ожидает оплаты', 'b-wait'], canceled: ['Отменён', 'b-mut'] };

  if (tab === 'overview') {
    main.innerHTML = `
      <div class="topbar"><div><h1>Привет, ${esc(state.me.user.name.split(' ')[0])}! 👋</h1>
        <div class="sub">${state.me.user.access ? `Тариф «${esc(state.me.tariff?.name)}» · курс доступен полностью` : 'Доступ к курсу пока не открыт'}</div></div>
      </div>
      <div class="ov-grid">
        <div class="card" style="display:grid;place-items:center">${ringHTML(pct, `пройдено ${done.size} из ${total}`)}</div>
        <div class="card continue-card">
          ${state.me.user.access && nextLesson ? `
            <div><span class="cc-tag">Продолжить обучение</span>
            <h4>${esc(nextLesson.title)}</h4><p>Модуль «${esc(course.modules.find(m => m.id === nextLesson.module_id).title)}» · ${esc(nextLesson.duration)}</p></div>
            <a class="btn btn-accent" href="#/lesson/${nextLesson.id}">Смотреть урок →</a>`
          : state.me.user.access ? `<div><span class="cc-tag">Поздравляем 🎉</span><h4>Курс пройден полностью!</h4><p>Оформите кейс и заберите сертификат в чате поддержки.</p></div><a class="btn" href="#/dashboard/progress">Мой прогресс</a>`
          : `<div><span class="cc-tag">Доступ не открыт</span><h4>Оплатите курс, чтобы открыть все 15 уроков</h4><p>Первый урок доступен бесплатно уже сейчас.</p></div><a class="btn btn-accent" href="#/checkout?tariff=2">Выбрать тариф →</a>`}
        </div>
      </div>
      <div class="card"><h3>Последние платежи</h3>
        ${history.length ? `<table class="tbl"><thead><tr><th>Дата</th><th>Тариф</th><th>Сумма</th><th>Статус</th></tr></thead><tbody>
          ${history.slice(0, 3).map(p => `<tr><td>${fmtDate(p.created_at)}</td><td>${esc(p.tariff_name)}</td><td><b>${fmt(p.amount)}</b></td><td><span class="badge ${statusMap[p.status][1]}">${statusMap[p.status][0]}</span></td></tr>`).join('')}
        </tbody></table>` : '<div class="empty">Платежей пока нет</div>'}
      </div>`;
  }

  if (tab === 'lessons') {
    main.innerHTML = `
      <div class="topbar"><div><h1>Уроки курса</h1><div class="sub">5 модулей · ${total} уроков</div></div></div>
      <div class="acc">${course.modules.map((m, i) => `
        <div class="acc-item ${i === 0 ? 'open' : ''}">
          <button class="acc-head"><span class="acc-num">0${i + 1}</span>
            <span class="acc-title">${esc(m.title)}<small>${esc(m.description)}</small></span>
            <span></span><span class="chev">${ic.chev}</span></button>
          <div class="acc-body"><div>${m.lessons.map(l => {
            const locked = !l.free && !state.me.user.access;
            const st = done.has(l.id) ? ['✓', 'done'] : locked ? ['🔒', 'lock'] : ['▶', 'play'];
            return `<div class="l-row" style="cursor:pointer" data-open="${locked ? '' : l.id}">
              <span class="l-status ${st[1]}">${st[0]}</span>
              <span>${esc(l.title)}</span>
              ${l.free ? '<span class="tag-free">бесплатно</span>' : '<span></span>'}
              <span class="l-dur">${esc(l.duration)}</span>
            </div>`;
          }).join('')}</div></div>
        </div>`).join('')}
      </div>
      ${!state.me.user.access ? `<div class="card" style="margin-top:20px;text-align:center">🔒 Полные уроки откроются после оплаты.
        &nbsp;<a href="#/checkout?tariff=2" style="color:var(--accent);font-weight:600">Выбрать тариф →</a></div>` : ''}`;
    bindAccordions(main);
    $$('[data-open]', main).forEach(r => r.onclick = () => { if (r.dataset.open) location.hash = '#/lesson/' + r.dataset.open; });
  }

  if (tab === 'progress') {
    main.innerHTML = `
      <div class="topbar"><div><h1>Прогресс обучения</h1></div></div>
      <div class="ov-grid">
        <div class="card" style="display:grid;place-items:center">${ringHTML(pct, 'весь курс')}</div>
        <div class="card">
          <h3>По модулям</h3>
          ${course.modules.map(m => {
            const d = m.lessons.filter(l => done.has(l.id)).length;
            const p = Math.round(d / m.lessons.length * 100);
            return `<div class="prog-row"><div class="pr-head"><b>${esc(m.title)}</b><span>${d}/${m.lessons.length}</span></div>
              <div class="pbar"><i style="width:${p}%"></i></div></div>`;
          }).join('')}
          ${pct === 100 ? '<p style="color:var(--ok);font-weight:600">🎓 Курс пройден! Напишите в поддержку, чтобы получить сертификат.</p>' : ''}
        </div>
      </div>`;
  }

  if (tab === 'support') {
    main.innerHTML = `
      <div class="topbar"><div><h1>Чат с поддержкой</h1><div class="sub">Отвечаем в течение часа, ежедневно 9:00–21:00</div></div></div>
      <div class="card">
        <div class="chat-box" id="chat-box"></div>
        <form class="chat-input" id="chat-form">
          <input id="chat-text" placeholder="Напишите ваш вопрос…" autocomplete="off">
          <button class="btn btn-accent">Отправить</button>
        </form>
      </div>`;
    const box = $('#chat-box');
    const draw = msgs => {
      box.innerHTML = msgs.length ? msgs.map(m => `
        <div class="msg ${m.sender === 'user' ? 'me' : 'them'}">${esc(m.text)}<time>${fmtDate(m.created_at)} · ${fmtTime(m.created_at)}</time></div>`).join('')
        : '<div class="empty">Напишите нам — поможем с любым вопросом по курсу</div>';
      box.scrollTop = box.scrollHeight;
    };
    const refresh = async () => { try { draw(await api('/chat')); } catch { } };
    await refresh();
    setPoll(refresh, 4000);
    $('#chat-form').addEventListener('submit', async e => {
      e.preventDefault();
      const text = $('#chat-text').value.trim();
      if (!text) return;
      $('#chat-text').value = '';
      await api('/chat', { method: 'POST', body: { text } });
      await refresh();
    });
  }

  if (tab === 'payments') {
    main.innerHTML = `
      <div class="topbar"><div><h1>История платежей</h1></div></div>
      <div class="card">
        ${history.length ? `<table class="tbl"><thead><tr><th>№</th><th>Дата</th><th>Тариф</th><th>Сумма</th><th>Статус</th></tr></thead><tbody>
          ${history.map(p => `<tr><td>#${String(p.id).padStart(4, '0')}</td><td>${fmtDate(p.created_at)}</td><td>${esc(p.tariff_name)}</td><td><b>${fmt(p.amount)}</b></td>
            <td><span class="badge ${statusMap[p.status][1]}">${statusMap[p.status][0]}</span></td></tr>`).join('')}
        </tbody></table>` : '<div class="empty">Платежей пока нет — <a href="#/checkout?tariff=2" style="color:var(--accent)">выбрать тариф</a></div>'}
      </div>`;
  }
}

/* ============================================================
   СТРАНИЦА УРОКА
   ============================================================ */
async function pageLesson(app, id) {
  let data;
  try { data = await api('/lessons/' + id); }
  catch (e) {
    if (e.status === 403) {
      document.title = 'Урок закрыт — FORMA';
      app.innerHTML = navHTML() + `<div class="lesson-page container">
        <div class="locked-panel">
          <div class="lock-ic">🔒</div>
          <h2>Урок доступен по тарифу</h2>
          <p>Оплатите курс, чтобы открыть все 15 уроков, практику и обратную связь куратора.</p>
          <div class="hero-ctas" style="justify-content:center">
            <a class="btn btn-accent btn-lg" href="#/checkout?tariff=2">Выбрать тариф</a>
            <a class="btn btn-ghost btn-lg" href="#/lesson/1">Смотреть бесплатный урок</a>
          </div>
        </div></div>`;
      return;
    }
    if (e.status === 404) { location.hash = '#/dashboard/lessons'; return; }
    throw e;
  }
  const { lesson, completed, prev, next } = data;
  document.title = lesson.title + ' — FORMA';
  const yt = (lesson.video_url || '').match(/(?:youtu\.be\/|v=)([\w-]{11})/);

  app.innerHTML = navHTML() + `<div class="container lesson-page">
    <div class="crumbs"><a href="#/dashboard/lessons">← Все уроки</a></div>
    <h1>${esc(lesson.title)}</h1>
    <div class="lesson-meta"><span>⏱ ${esc(lesson.duration)}</span><span>📁 Модуль ${lesson.module_id}</span>${lesson.free ? '<span class="tag-free">бесплатный урок</span>' : ''}</div>
    <div class="player">
      ${yt ? `<iframe src="https://www.youtube.com/embed/${yt[1]}" allowfullscreen></iframe>`
        : `<button class="play-btn" id="play-mock">${ic.play}</button>`}
    </div>
    <div class="lesson-content">${lesson.content.split('\n\n').map(p => `<p>${esc(p)}</p>`).join('')}</div>
    <div class="lesson-actions">
      <button class="btn ${completed ? 'btn-ghost' : 'btn-accent'}" id="complete-btn">${completed ? '✓ Урок пройден' : 'Отметить как пройденный'}</button>
      ${lesson.file_url ? `<a class="btn btn-ghost" href="${esc(lesson.file_url)}" target="_blank">⬇ Материалы урока</a>` : ''}
    </div>
    <div class="lesson-nav">
      ${prev ? `<a href="#/lesson/${prev.id}">← Предыдущий урок<b>${esc(prev.title)}</b></a>` : '<span></span>'}
      ${next ? `<a class="next" href="#/lesson/${next.id}">Следующий урок →<b>${esc(next.title)}</b></a>` : ''}
    </div>
  </div>`;

  $('#play-mock')?.addEventListener('click', () => toast('Видео появится здесь после загрузки урока администратором'));
  $('#complete-btn').addEventListener('click', async () => {
    await api(`/lessons/${lesson.id}/complete`, { method: 'POST' });
    toast('Урок засчитан! Так держать 💪');
    if (next) setTimeout(() => location.hash = '#/lesson/' + next.id, 900);
    else render();
  });
}

/* ============================================================
   АДМИН-ПАНЕЛЬ
   ============================================================ */
function adminNav(tab) {
  const items = [['stats', 'Статистика'], ['students', 'Ученики'], ['lessons', 'Уроки'], ['chats', 'Чаты']];
  return `<aside class="side">
    <a class="side-link" href="#/dashboard"><i></i>← Кабинет</a>
    ${items.map(([id, l]) => `<a class="side-link ${tab === id ? 'active' : ''}" href="#/admin/${id}"><i></i>${l}</a>`).join('')}
    <button class="side-link side-exit" data-logout><i></i>Выйти</button>
  </aside>`;
}

async function pageAdmin(app, tab) {
  if (!state.me) { location.hash = '#/login'; return; }
  if (state.me.user.role !== 'admin') {
    app.innerHTML = navHTML() + `<div class="err-screen"><h1>403</h1><p>Доступ только для администратора</p><a class="btn btn-accent" href="#/">На главную</a></div>`;
    return;
  }
  document.title = 'Админ-панель — FORMA';
  app.innerHTML = navHTML() + `<div class="container"><div class="shell">
    ${adminNav(tab)}<div class="main" id="admin-main"></div>
  </div></div>`;
  const main = $('#admin-main');
  const statusMap = { paid: ['Оплачен', 'b-ok'], pending: ['Ожидает', 'b-wait'], canceled: ['Отменён', 'b-mut'] };

  /* ---- статистика ---- */
  if (tab === 'stats') {
    const s = await api('/admin/stats');
    const maxDay = Math.max(...s.daily.map(d => d.total), 1);
    const maxTariff = Math.max(...s.perTariff.map(t => t.sum), 1);
    main.innerHTML = `
      <div class="topbar"><div><h1>Статистика продаж</h1><div class="sub">Обновлено только что</div></div></div>
      <div class="kpi-grid">
        <div class="kpi rv"><span>Выручка</span><b class="accent">${fmt(s.revenue)}</b></div>
        <div class="kpi rv"><span>Продаж</span><b>${s.sales}</b></div>
        <div class="kpi rv"><span>Учеников</span><b>${s.students}</b></div>
        <div class="kpi rv"><span>С доступом</span><b>${s.paidUsers}</b></div>
      </div>
      <div class="admin-grid">
        <div class="card"><h3>Выручка за 14 дней</h3>
          <div class="bars">${s.daily.map(d => `<div class="bar" title="${d.label}: ${fmt(d.total)}"><i style="height:${Math.max(d.total / maxDay * 100, 2)}%"></i><span>${d.label.split(' ')[0]}</span></div>`).join('')}</div>
        </div>
        <div class="card"><h3>По тарифам</h3>
          ${s.perTariff.map(t => `<div class="t-row"><span style="min-width:86px">${esc(t.name)}</span>
            <span class="t-bar"><i style="width:${t.sum / maxTariff * 100}%"></i></span>
            <b>${fmt(t.sum)}</b></div>`).join('')}
        </div>
      </div>
      <div class="card" style="margin-top:20px"><h3>Последние платежи</h3>
        <table class="tbl"><thead><tr><th>Ученик</th><th>Тариф</th><th>Сумма</th><th>Дата</th><th>Статус</th></tr></thead><tbody>
          ${s.recent.map(p => `<tr><td><b>${esc(p.user_name)}</b> <span style="color:var(--muted);font-size:12.5px">${esc(p.email)}</span></td>
            <td>${esc(p.tariff_name)}</td><td><b>${fmt(p.amount)}</b></td><td>${fmtDate(p.created_at)}</td>
            <td><span class="badge ${statusMap[p.status][1]}">${statusMap[p.status][0]}</span></td></tr>`).join('')}
        </tbody></table>
      </div>`;
  }

  /* ---- ученики ---- */
  if (tab === 'students') {
    const list = await api('/admin/students');
    main.innerHTML = `
      <div class="topbar"><div><h1>Ученики</h1><div class="sub">${list.length} человек</div></div></div>
      <div class="card"><table class="tbl"><thead><tr><th>Имя</th><th>Контакты</th><th>Тариф</th><th>Уроков пройдено</th><th>Регистрация</th><th>Доступ</th><th></th></tr></thead><tbody>
        ${list.map(u => `<tr>
          <td><b>${esc(u.name)}</b></td>
          <td style="color:var(--muted);font-size:13px">${esc(u.email)}<br>${esc(u.phone)}</td>
          <td>${u.tariff_name ? `<span class="badge b-acc">${esc(u.tariff_name)}</span>` : '<span class="badge b-mut">—</span>'}</td>
          <td>${u.lessons_done} / 15</td>
          <td>${fmtDate(u.created_at)}</td>
          <td>${u.access ? '<span class="badge b-ok">Открыт</span>' : '<span class="badge b-mut">Закрыт</span>'}</td>
          <td><button class="btn btn-sm ${u.access ? 'btn-ghost' : 'btn-accent'}" data-toggle="${u.id}">${u.access ? 'Закрыть' : 'Открыть'}</button></td>
        </tr>`).join('')}
      </tbody></table></div>`;
    $$('[data-toggle]', main).forEach(b => b.onclick = async () => {
      await api(`/admin/students/${b.dataset.toggle}/toggle-access`, { method: 'POST' });
      toast('Доступ обновлён');
      render();
    });
  }

  /* ---- уроки ---- */
  if (tab === 'lessons') {
    const [lessons, course] = await Promise.all([api('/admin/lessons'), api('/course')]);
    const openModal = (lesson = null) => {
      const m = document.createElement('div');
      m.className = 'modal';
      m.innerHTML = `<div class="modal-in">
        <h3>${lesson ? 'Редактировать урок' : 'Новый урок'}<button class="modal-close">×</button></h3>
        <form id="lesson-form">
          <div class="field"><label>Название *</label><input name="title" required value="${esc(lesson?.title || '')}"></div>
          <div class="modal-row">
            <div class="field"><label>Модуль *</label><select name="module_id">
              ${course.modules.map(mod => `<option value="${mod.id}" ${lesson?.module_id === mod.id ? 'selected' : ''}>${esc(mod.title)}</option>`).join('')}
            </select></div>
            <div class="field"><label>Длительность</label><input name="duration" placeholder="35 мин" value="${esc(lesson?.duration || '')}"></div>
          </div>
          <div class="field"><label>Видео (YouTube-ссылка)</label><input name="video_url" placeholder="https://youtu.be/…" value="${esc(lesson?.video_url || '')}"></div>
          <div class="field"><label>Текст урока</label><textarea name="content">${esc(lesson?.content || '')}</textarea></div>
          <div class="field"><label>Файл (ссылка)</label><input name="file_url" placeholder="https://…" value="${esc(lesson?.file_url || '')}"></div>
          <label class="check-row"><input type="checkbox" name="free" ${lesson?.free ? 'checked' : ''}> Урок доступен бесплатно (без оплаты)</label>
          <button class="btn btn-accent btn-block btn-lg">Сохранить</button>
        </form></div>`;
      document.body.appendChild(m);
      m.addEventListener('click', e => { if (e.target === m || e.target.classList.contains('modal-close')) m.remove(); });
      $('#lesson-form', m).addEventListener('submit', async e => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const body = {
          title: fd.get('title'), module_id: +fd.get('module_id'), duration: fd.get('duration'),
          video_url: fd.get('video_url'), content: fd.get('content'), file_url: fd.get('file_url'), free: !!fd.get('free')
        };
        try {
          if (lesson) await api('/admin/lessons/' + lesson.id, { method: 'PUT', body });
          else await api('/admin/lessons', { method: 'POST', body });
          m.remove(); toast('Урок сохранён'); render();
        } catch (err) { toast(err.message, 'err'); }
      });
    };
    const openModuleModal = () => {
      const m = document.createElement('div');
      m.className = 'modal';
      m.innerHTML = `<div class="modal-in" style="max-width:440px">
        <h3>Новый модуль<button class="modal-close">×</button></h3>
        <form id="module-form">
          <div class="field"><label>Название *</label><input name="title" required></div>
          <div class="field"><label>Описание</label><input name="description"></div>
          <button class="btn btn-accent btn-block">Создать модуль</button>
        </form></div>`;
      document.body.appendChild(m);
      m.addEventListener('click', e => { if (e.target === m || e.target.classList.contains('modal-close')) m.remove(); });
      $('#module-form', m).addEventListener('submit', async e => {
        e.preventDefault();
        const fd = new FormData(e.target);
        try {
          await api('/admin/modules', { method: 'POST', body: { title: fd.get('title'), description: fd.get('description') } });
          m.remove(); toast('Модуль создан'); render();
        } catch (err) { toast(err.message, 'err'); }
      });
    };

    main.innerHTML = `
      <div class="topbar"><div><h1>Уроки курса</h1><div class="sub">${lessons.length} уроков</div></div></div>
      <div class="toolbar">
        <button class="btn btn-accent" id="add-lesson">+ Добавить урок</button>
        <button class="btn btn-ghost" id="add-module">+ Новый модуль</button>
      </div>
      <div class="card"><table class="tbl"><thead><tr><th>Модуль</th><th>Урок</th><th>Длит.</th><th>Бесплатный</th><th></th></tr></thead><tbody>
        ${lessons.map(l => `<tr>
          <td style="color:var(--muted)">${esc(l.module_title)}</td>
          <td><b>${esc(l.title)}</b></td>
          <td>${esc(l.duration)}</td>
          <td>${l.free ? '<span class="badge b-acc">Да</span>' : '<span class="badge b-mut">Нет</span>'}</td>
          <td style="white-space:nowrap">
            <button class="btn btn-sm btn-ghost" data-edit="${l.id}">Изменить</button>
            <button class="btn btn-sm btn-ghost" data-del="${l.id}" style="color:var(--danger)">Удалить</button>
          </td></tr>`).join('')}
      </tbody></table></div>`;
    $('#add-lesson').onclick = () => openModal();
    $('#add-module').onclick = openModuleModal;
    $$('[data-edit]', main).forEach(b => b.onclick = () => openModal(lessons.find(l => l.id === +b.dataset.edit)));
    $$('[data-del]', main).forEach(b => b.onclick = async () => {
      if (!confirm('Удалить урок? Прогресс по нему также будет удалён.')) return;
      await api('/admin/lessons/' + b.dataset.del, { method: 'DELETE' });
      toast('Урок удалён'); render();
    });
  }

  /* ---- чаты ---- */
  if (tab === 'chats') {
    let selected = null;
    main.innerHTML = `
      <div class="topbar"><div><h1>Чаты учеников</h1></div></div>
      <div class="chat-layout">
        <div class="dialog-list" id="dlg-list"></div>
        <div class="card">
          <div class="chat-box" id="adm-chat-box"><div class="empty">Выберите диалог слева</div></div>
          <form class="chat-input" id="adm-chat-form" style="display:none">
            <input id="adm-chat-text" placeholder="Ответить ученику…" autocomplete="off">
            <button class="btn btn-accent">Отправить</button>
          </form>
        </div>
      </div>`;
    const listEl = $('#dlg-list');
    const box = $('#adm-chat-box');
    const drawList = async dialogs => {
      listEl.innerHTML = dialogs.length ? dialogs.map(d => `
        <button class="dialog-item ${selected === d.id ? 'active' : ''}" data-dlg="${d.id}">
          <b>${esc(d.name)}</b><p>${esc(d.last_text || '')}</p>
        </button>`).join('') : '<div class="empty">Диалогов пока нет</div>';
      $$('[data-dlg]', listEl).forEach(b => b.onclick = () => { selected = +b.dataset.dlg; refresh(); });
    };
    const refresh = async () => {
      const dialogs = await api('/admin/chats');
      if (!selected && dialogs.length) selected = dialogs[0].id;
      drawList(dialogs);
      if (selected) {
        const msgs = await api('/admin/chat/' + selected);
        box.innerHTML = msgs.map(m => `<div class="msg ${m.sender === 'admin' ? 'me' : 'them'}">${esc(m.text)}<time>${fmtDate(m.created_at)} · ${fmtTime(m.created_at)}</time></div>`).join('') || '<div class="empty">Нет сообщений</div>';
        box.scrollTop = box.scrollHeight;
        $('#adm-chat-form').style.display = 'flex';
      }
    };
    await refresh();
    setPoll(refresh, 5000);
    $('#adm-chat-form').addEventListener('submit', async e => {
      e.preventDefault();
      const text = $('#adm-chat-text').value.trim();
      if (!text || !selected) return;
      $('#adm-chat-text').value = '';
      await api('/admin/chat/' + selected, { method: 'POST', body: { text } });
      await refresh();
    });
  }
}

/* ============================================================
   ЗАПУСК
   ============================================================ */
(async function boot() {
  if (state.token) {
    try { await loadMe(); } catch { setToken(null); }
  }
  render();
})();