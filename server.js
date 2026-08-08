const path = require('path');
const crypto = require('crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const { db, hashPassword, verifyPassword } = require('./db');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'forma-dev-secret-change-me';

/* ЮKassa: если ключи не заданы — работает демо-режим оплаты */
const YK_SHOP_ID = process.env.YOOKASSA_SHOP_ID || '';
const YK_SECRET = process.env.YOOKASSA_SECRET_KEY || '';
const DEMO_PAY = !YK_SHOP_ID || !YK_SECRET;

/* ================= helpers ================= */
const signToken = u => jwt.sign({ id: u.id, role: u.role }, JWT_SECRET, { expiresIn: '30d' });

function tryAuth(req) {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) return null;
  try {
    const p = jwt.verify(h.slice(7), JWT_SECRET);
    return db.prepare('SELECT * FROM users WHERE id=?').get(p.id) || null;
  } catch { return null; }
}
function auth(req, res, next) {
  const u = tryAuth(req);
  if (!u) return res.status(401).json({ error: 'Требуется вход в аккаунт' });
  req.user = u;
  next();
}
function adminOnly(req, res, next) {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Доступ только для администратора' });
  next();
}
function finalizePayment(p) {
  db.prepare(`UPDATE payments SET status='paid', paid_at=datetime('now') WHERE id=?`).run(p.id);
  db.prepare('UPDATE users SET access=1, tariff_id=? WHERE id=?').run(p.tariff_id, p.user_id);
}

/* ================= auth ================= */
app.post('/api/auth/register', (req, res) => {
  const { name, email, phone = '', password } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({ error: 'Имя, email и пароль обязательны' });
  const exists = db.prepare('SELECT id FROM users WHERE email=?').get(email.toLowerCase().trim());
  if (exists) return res.status(400).json({ error: 'Пользователь с таким email уже существует' });
  const r = db.prepare('INSERT INTO users(name,email,phone,password_hash) VALUES(?,?,?,?)')
    .run(name.trim(), email.toLowerCase().trim(), phone, hashPassword(password));
  const user = db.prepare('SELECT * FROM users WHERE id=?').get(r.lastInsertRowid);
  res.json({ token: signToken(user) });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const user = db.prepare('SELECT * FROM users WHERE email=?').get(String(email || '').toLowerCase().trim());
  if (!user || !verifyPassword(password, user.password_hash))
    return res.status(401).json({ error: 'Неверный email или пароль' });
  res.json({ token: signToken(user) });
});

app.get('/api/me', auth, (req, res) => {
  const u = req.user;
  const tariff = u.tariff_id ? db.prepare('SELECT id,slug,name,price FROM tariffs WHERE id=?').get(u.tariff_id) : null;
  const completed = db.prepare('SELECT lesson_id FROM progress WHERE user_id=?').all(u.id).map(r => r.lesson_id);
  res.json({
    user: { id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, access: u.access, created_at: u.created_at },
    tariff, completed
  });
});

/* ================= курс (публичное) ================= */
app.get('/api/tariffs', (req, res) => {
  res.json(db.prepare('SELECT * FROM tariffs ORDER BY price').all().map(t => ({ ...t, features: JSON.parse(t.features) })));
});

app.get('/api/course', (req, res) => {
  const modules = db.prepare('SELECT * FROM modules ORDER BY position').all();
  const lessons = db.prepare('SELECT id,module_id,position,title,duration,free FROM lessons ORDER BY module_id,position').all();
  res.json({
    modules: modules.map(m => ({ ...m, lessons: lessons.filter(l => l.module_id === m.id) })),
    totalLessons: lessons.length
  });
});

app.get('/api/lessons/:id', (req, res) => {
  const lesson = db.prepare('SELECT * FROM lessons WHERE id=?').get(req.params.id);
  if (!lesson) return res.status(404).json({ error: 'Урок не найден' });
  const user = tryAuth(req);
  if (!lesson.free && (!user || !user.access))
    return res.status(403).json({ error: 'Урок доступен после оплаты курса', locked: true });

  const all = db.prepare('SELECT id,title FROM lessons ORDER BY module_id,position').all();
  const idx = all.findIndex(l => l.id === lesson.id);
  res.json({
    lesson,
    completed: user ? !!db.prepare('SELECT 1 FROM progress WHERE user_id=? AND lesson_id=?').get(user.id, lesson.id) : false,
    prev: idx > 0 ? all[idx - 1] : null,
    next: idx < all.length - 1 ? all[idx + 1] : null
  });
});

app.post('/api/lessons/:id/complete', auth, (req, res) => {
  const lesson = db.prepare('SELECT * FROM lessons WHERE id=?').get(req.params.id);
  if (!lesson) return res.status(404).json({ error: 'Урок не найден' });
  if (!lesson.free && !req.user.access) return res.status(403).json({ error: 'Нет доступа к курсу' });
  db.prepare('INSERT OR IGNORE INTO progress(user_id,lesson_id) VALUES(?,?)').run(req.user.id, lesson.id);
  res.json({ ok: true });
});

/* ================= оплата ================= */
app.post('/api/payments/create', async (req, res) => {
  try {
    const { name, email, phone = '', password, tariffId } = req.body || {};
    if (!name || !email || !tariffId) return res.status(400).json({ error: 'Заполните имя, email и выберите тариф' });
    const tariff = db.prepare('SELECT * FROM tariffs WHERE id=?').get(tariffId);
    if (!tariff) return res.status(404).json({ error: 'Тариф не найден' });

    let user = db.prepare('SELECT * FROM users WHERE email=?').get(String(email).toLowerCase().trim());
    if (user) {
      if (!password || !verifyPassword(password, user.password_hash))
        return res.status(400).json({ error: 'Аккаунт с таким email уже существует — войдите и продолжите оплату из кабинета' });
    } else {
      if (!password) return res.status(400).json({ error: 'Придумайте пароль — он понадобится для личного кабинета' });
      const r = db.prepare('INSERT INTO users(name,email,phone,password_hash) VALUES(?,?,?,?)')
        .run(name.trim(), String(email).toLowerCase().trim(), phone, hashPassword(password));
      user = db.prepare('SELECT * FROM users WHERE id=?').get(r.lastInsertRowid);
    }

    const pay = db.prepare(`INSERT INTO payments(user_id,tariff_id,amount,status) VALUES(?,?,?,'pending')`)
      .run(user.id, tariff.id, tariff.price);
    const paymentId = pay.lastInsertRowid;
    const token = signToken(user);

    if (DEMO_PAY) return res.json({ token, paymentId, mode: 'demo' });

    /* --- реальный платёж ЮKassa --- */
    const resp = await fetch('https://api.yookassa.ru/v3/payments', {
      method: 'POST',
      headers: {
        'Authorization': 'Basic ' + Buffer.from(`${YK_SHOP_ID}:${YK_SECRET}`).toString('base64'),
        'Content-Type': 'application/json',
        'Idempotence-Key': crypto.randomUUID()
      },
      body: JSON.stringify({
        description: `Курс «Дизайн за 30 дней» — тариф «${tariff.name}»`,
        amount: { value: tariff.price.toFixed(2), currency: 'RUB' },
        confirmation: { type: 'redirect', return_url: `${req.headers.origin || 'http://localhost:' + PORT}/#/success` },
        metadata: { payment_id: String(paymentId) }
      })
    });
    const data = await resp.json();
    if (!resp.ok) return res.status(502).json({ error: 'Платёжная система недоступна: ' + (data.description || resp.status) });
    db.prepare('UPDATE payments SET yookassa_payment_id=? WHERE id=?').run(data.id, paymentId);
    res.json({ token, paymentId, mode: 'yookassa', confirmationUrl: data.confirmation.confirmation_url });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Ошибка при создании платежа' });
  }
});

app.get('/api/payments/:id/info', (req, res) => {
  const p = db.prepare('SELECT * FROM payments WHERE id=?').get(req.params.id);
  if (!p) return res.status(404).json({ error: 'Платёж не найден' });
  const t = db.prepare('SELECT name FROM tariffs WHERE id=?').get(p.tariff_id);
  res.json({ id: p.id, amount: p.amount, status: p.status, tariff: t.name, mode: DEMO_PAY ? 'demo' : 'yookassa' });
});

/* демо-подтверждение (только когда ключи ЮKassa не заданы) */
app.post('/api/payments/:id/demo-confirm', (req, res) => {
  if (!DEMO_PAY) return res.status(403).json({ error: 'Демо-оплата отключена' });
  const p = db.prepare('SELECT * FROM payments WHERE id=?').get(req.params.id);
  if (!p) return res.status(404).json({ error: 'Платёж не найден' });
  if (p.status !== 'paid') finalizePayment(p);
  res.json({ ok: true });
});

/* вебхук ЮKassa — выдача доступа после реальной оплаты */
app.post('/api/payments/yookassa-webhook', (req, res) => {
  const { event, object } = req.body || {};
  if (object && object.id) {
    const p = db.prepare('SELECT * FROM payments WHERE yookassa_payment_id=?').get(object.id);
    if (p) {
      if (event === 'payment.succeeded' && p.status !== 'paid') finalizePayment(p);
      else if (event === 'payment.canceled' && p.status === 'pending')
        db.prepare(`UPDATE payments SET status='canceled' WHERE id=?`).run(p.id);
    }
  }
  res.json({ ok: true });
});

app.get('/api/payments/history', auth, (req, res) => {
  const rows = db.prepare(`
    SELECT p.*, t.name tariff_name FROM payments p
    JOIN tariffs t ON t.id = p.tariff_id
    WHERE p.user_id=? ORDER BY p.id DESC`).all(req.user.id);
  res.json(rows);
});

/* ================= чат поддержки ================= */
app.get('/api/chat', auth, (req, res) => {
  res.json(db.prepare('SELECT * FROM messages WHERE user_id=? ORDER BY id').all(req.user.id));
});
app.post('/api/chat', auth, (req, res) => {
  const text = String(req.body?.text || '').trim();
  if (!text) return res.status(400).json({ error: 'Пустое сообщение' });
  db.prepare(`INSERT INTO messages(user_id,sender,text) VALUES(?,'user',?)`).run(req.user.id, text);
  res.json({ ok: true });
});

/* ================= админ-панель ================= */
app.get('/api/admin/stats', auth, adminOnly, (req, res) => {
  const students = db.prepare(`SELECT COUNT(*) c FROM users WHERE role='student'`).get().c;
  const paidUsers = db.prepare(`SELECT COUNT(*) c FROM users WHERE role='student' AND access=1`).get().c;
  const revenue = db.prepare(`SELECT COALESCE(SUM(amount),0) s FROM payments WHERE status='paid'`).get().s;
  const sales = db.prepare(`SELECT COUNT(*) c FROM payments WHERE status='paid'`).get().c;

  const perTariff = db.prepare(`
    SELECT t.id, t.name, COUNT(p.id) cnt, COALESCE(SUM(p.amount),0) sum
    FROM tariffs t LEFT JOIN payments p ON p.tariff_id=t.id AND p.status='paid'
    GROUP BY t.id ORDER BY t.price`).all();

  const days = [...Array(14)].map((_, i) => {
    const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (13 - i)); return d;
  });
  const paid = db.prepare(`SELECT paid_at, amount FROM payments WHERE status='paid'`).all();
  const daily = days.map(d => {
    const next = new Date(d); next.setDate(d.getDate() + 1);
    const total = paid.filter(p => { const t = new Date(p.paid_at + (p.paid_at.includes('T') ? '' : 'T00:00:00')); return t >= d && t < next; })
      .reduce((s, p) => s + p.amount, 0);
    return { label: d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }), total };
  });

  const recent = db.prepare(`
    SELECT p.id, p.amount, p.status, p.created_at, u.name user_name, u.email, t.name tariff_name
    FROM payments p JOIN users u ON u.id=p.user_id JOIN tariffs t ON t.id=p.tariff_id
    ORDER BY p.id DESC LIMIT 8`).all();

  res.json({ students, paidUsers, revenue, sales, perTariff, daily, recent });
});

app.get('/api/admin/students', auth, adminOnly, (req, res) => {
  res.json(db.prepare(`
    SELECT u.id,u.name,u.email,u.phone,u.access,u.created_at,t.name tariff_name,
      (SELECT COUNT(*) FROM progress pr WHERE pr.user_id=u.id) lessons_done
    FROM users u LEFT JOIN tariffs t ON t.id=u.tariff_id
    WHERE u.role='student' ORDER BY u.created_at DESC`).all());
});

app.post('/api/admin/students/:id/toggle-access', auth, adminOnly, (req, res) => {
  const u = db.prepare('SELECT * FROM users WHERE id=?').get(req.params.id);
  if (!u) return res.status(404).json({ error: 'Не найден' });
  const access = u.access ? 0 : 1;
  db.prepare('UPDATE users SET access=?, tariff_id=COALESCE(tariff_id, 2) WHERE id=?').run(access, u.id);
  res.json({ ok: true, access });
});

app.get('/api/admin/lessons', auth, adminOnly, (req, res) => {
  res.json(db.prepare(`
    SELECT l.*, m.title module_title FROM lessons l
    JOIN modules m ON m.id=l.module_id ORDER BY m.position, l.position`).all());
});

app.post('/api/admin/lessons', auth, adminOnly, (req, res) => {
  const f = req.body || {};
  if (!f.title || !f.module_id) return res.status(400).json({ error: 'Название и модуль обязательны' });
  const maxPos = db.prepare('SELECT COALESCE(MAX(position),0) m FROM lessons WHERE module_id=?').get(f.module_id).m;
  const r = db.prepare(`INSERT INTO lessons(module_id,position,title,duration,video_url,content,file_url,free)
    VALUES(?,?,?,?,?,?,?,?)`).run(
    +f.module_id, +f.position || maxPos + 1, f.title, f.duration || '',
    f.video_url || '', f.content || '', f.file_url || '', f.free ? 1 : 0);
  res.json({ id: r.lastInsertRowid });
});

app.put('/api/admin/lessons/:id', auth, adminOnly, (req, res) => {
  const l = db.prepare('SELECT * FROM lessons WHERE id=?').get(req.params.id);
  if (!l) return res.status(404).json({ error: 'Урок не найден' });
  const f = req.body || {};
  db.prepare(`UPDATE lessons SET module_id=?, position=?, title=?, duration=?, video_url=?, content=?, file_url=?, free=? WHERE id=?`)
    .run(+f.module_id || l.module_id, +f.position || l.position, f.title ?? l.title, f.duration ?? l.duration,
      f.video_url ?? l.video_url, f.content ?? l.content, f.file_url ?? l.file_url, f.free ? 1 : 0, l.id);
  res.json({ ok: true });
});

app.delete('/api/admin/lessons/:id', auth, adminOnly, (req, res) => {
  db.prepare('DELETE FROM progress WHERE lesson_id=?').run(req.params.id);
  db.prepare('DELETE FROM lessons WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

app.post('/api/admin/modules', auth, adminOnly, (req, res) => {
  const { title, description = '' } = req.body || {};
  if (!title) return res.status(400).json({ error: 'Название модуля обязательно' });
  const maxPos = db.prepare('SELECT COALESCE(MAX(position),0) m FROM modules').get().m;
  const r = db.prepare('INSERT INTO modules(position,title,description) VALUES(?,?,?)').run(maxPos + 1, title, description);
  res.json({ id: r.lastInsertRowid });
});

app.get('/api/admin/chats', auth, adminOnly, (req, res) => {
  res.json(db.prepare(`
    SELECT u.id,u.name,u.email,
      (SELECT text FROM messages m WHERE m.user_id=u.id ORDER BY m.id DESC LIMIT 1) last_text,
      (SELECT created_at FROM messages m WHERE m.user_id=u.id ORDER BY m.id DESC LIMIT 1) last_at
    FROM users u WHERE u.id IN (SELECT DISTINCT user_id FROM messages)
    ORDER BY last_at DESC`).all());
});
app.get('/api/admin/chat/:userId', auth, adminOnly, (req, res) => {
  res.json(db.prepare('SELECT * FROM messages WHERE user_id=? ORDER BY id').all(req.params.userId));
});
app.post('/api/admin/chat/:userId', auth, adminOnly, (req, res) => {
  const text = String(req.body?.text || '').trim();
  if (!text) return res.status(400).json({ error: 'Пустое сообщение' });
  db.prepare(`INSERT INTO messages(user_id,sender,text) VALUES(?,'admin',?)`).run(req.params.userId, text);
  res.json({ ok: true });
});

/* ================= SPA fallback ================= */
app.get('*', (req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'index.html')));

app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Некорректный JSON' });
  console.error(err);
  res.status(500).json({ error: 'Внутренняя ошибка сервера' });
});

app.listen(PORT, () => {
  console.log(`\n  FORMA • школа дизайна`);
  console.log(`  Сервер запущен: http://localhost:${PORT}`);
  console.log(`  Оплата: ${DEMO_PAY ? 'ДЕМО-режим (ключи ЮKassa не заданы)' : 'ЮKassa подключена'}\n`);
});