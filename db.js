const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite'); // встроенный SQLite Node.js — без компиляции

const db = new DatabaseSync(path.join(__dirname, 'forma.db'));
db.exec('PRAGMA journal_mode = WAL;');

/* ---------- пароль: scrypt без внешних зависимостей ---------- */
function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(pw), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}
function verifyPassword(pw, stored) {
  try {
    const [salt, hash] = String(stored).split(':');
    const check = crypto.scryptSync(String(pw), salt, 64).toString('hex');
    return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(check, 'hex'));
  } catch { return false; }
}

/* ---------- схема ---------- */
db.exec(`
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  phone TEXT DEFAULT '',
  password_hash TEXT NOT NULL,
  role TEXT DEFAULT 'student',
  tariff_id INTEGER,
  access INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS tariffs(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT, name TEXT NOT NULL,
  price INTEGER NOT NULL, old_price INTEGER,
  popular INTEGER DEFAULT 0,
  features TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS modules(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  position INTEGER NOT NULL,
  title TEXT NOT NULL,
  description TEXT DEFAULT ''
);
CREATE TABLE IF NOT EXISTS lessons(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  module_id INTEGER NOT NULL,
  position INTEGER NOT NULL,
  title TEXT NOT NULL,
  duration TEXT DEFAULT '',
  video_url TEXT DEFAULT '',
  content TEXT DEFAULT '',
  file_url TEXT DEFAULT '',
  free INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS progress(
  user_id INTEGER NOT NULL,
  lesson_id INTEGER NOT NULL,
  completed_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY(user_id, lesson_id)
);
CREATE TABLE IF NOT EXISTS payments(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  tariff_id INTEGER NOT NULL,
  amount INTEGER NOT NULL,
  status TEXT DEFAULT 'pending',
  yookassa_payment_id TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  paid_at TEXT
);
CREATE TABLE IF NOT EXISTS messages(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  sender TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_payments_user ON payments(user_id);
CREATE INDEX IF NOT EXISTS idx_messages_user ON messages(user_id);
`);

/* ---------- сид демо-данных ---------- */
const count = db.prepare('SELECT COUNT(*) c FROM users').get().c;
if (count === 0) {
  db.exec('BEGIN');
  try {
    const daysAgo = d => new Date(Date.now() - d * 864e5).toISOString();

    /* тарифы */
    const insTariff = db.prepare('INSERT INTO tariffs(slug,name,price,old_price,popular,features) VALUES(?,?,?,?,?,?)');
    insTariff.run('base', 'Базовый', 14900, 24900, 0, JSON.stringify([
      '5 модулей · 15 видеоуроков',
      'Рабочие тетради и чек-листы',
      'Доступ к материалам 6 месяцев',
      'Чат потока с учениками'
    ]));
    insTariff.run('standard', 'Стандарт', 24900, 39900, 1, JSON.stringify([
      'Всё из тарифа «Базовый»',
      'Проверка домашних заданий куратором',
      '3 живых разбора макетов в Zoom',
      'Доступ к материалам навсегда',
      'Именной сертификат'
    ]));
    insTariff.run('vip', 'VIP', 59900, 89900, 0, JSON.stringify([
      'Всё из тарифа «Стандарт»',
      'Личный наставник на 30 дней',
      '4 созвона 1-на-1 и аудит портфолио',
      'Гарантия первого заказа на фрилансе',
      'Помощь с упаковкой кейсов'
    ]));

    /* модули */
    const insModule = db.prepare('INSERT INTO modules(position,title,description) VALUES(?,?,?)');
    insModule.run(1, 'Основы дизайна', 'Насмотренность, композиция и иерархия — фундамент профессии.');
    insModule.run(2, 'Типографика', 'Учимся работать с текстом как главным инструментом дизайнера.');
    insModule.run(3, 'Цвет и стиль', 'Теория цвета, палитры, мудборды и поиск визуального языка.');
    insModule.run(4, 'Инструменты', 'Figma на уровне уверенного junior-специалиста.');
    insModule.run(5, 'Практика и карьера', 'Реальный проект в портфолио и первые клиенты.');

    /* 15 уроков */
    const L = [
      [1, 1, 'Как думает дизайнер: введение в профессию', '28 мин', 1,
        'Дизайн начинается не с инструментов, а с мышления. Разбираем, чем дизайнер отличается от «человека, который рисует красивые картинки», и как устроен процесс работы над задачей — от брифа до финального макета.\n\nСмотрим референсы, учимся задавать правильные вопросы и формулировать задачу так, чтобы решение находилось быстрее.\n\nПрактика: выберите 10 любых дизайнов, которые вам нравятся, и письменно объясните, ПОЧЕМУ они работают.'],
      [1, 2, 'Композиция, сетки и правило третей', '35 мин', 0,
        'Композиция — это управление вниманием. Разбираем правило третей, модульные сетки, точки фокуса и то, как композиция ведёт взгляд зрителя по макету.\n\nПрактика: соберите 3 композиции из простых геометрических фигур по разным сеткам.'],
      [1, 3, 'Иерархия и свободное пространство', '31 мин', 0,
        'Почему «воздух» — не пустое место, а инструмент. Учимся выстраивать визуальную иерархию: что пользователь видит первым, вторым и третьим — и как этим управлять.\n\nПрактика: возьмите перегруженный макет и «почините» его только за счёт размеров и отступов.'],
      [2, 1, 'Анатомия шрифта и выбор гарнитуры', '33 мин', 0,
        'Антиква, гротеск, акциденция. Кегль, интерлиньяж, трекинг — разбираем словарь типографа и учимся подбирать шрифт под характер проекта, а не «потому что красивый».\n\nПрактика: подберите гарнитуры для трёх разных брендов и обоснуйте выбор.'],
      [2, 2, 'Шрифтовые пары: как сочетать', '29 мин', 0,
        'Формулы сочетаемости: контраст, единство стиля, суперсемейства. Смотрим удачные и провальные пары, собираем собственную библиотеку связок.\n\nПрактика: соберите 5 шрифтовых пар для заголовков и текста.'],
      [2, 3, 'Вёрстка текста на макете', '38 мин', 0,
        'Как текст живёт в макете: колонки, выравнивания, висячие строки, длина строки и ритм абзацев. Типичные ошибки, которые выдают новичка.\n\nПрактика: сверстайте лонгрид по сетке, соблюдая все правила типографики.'],
      [3, 1, 'Теория цвета и цветовой круг', '34 мин', 0,
        'Цветовой круг, гармонии, температура и контраст. Почему одни сочетания «звучат», а другие раздражают — и как перестать бояться цвета.\n\nПрактика: соберите 4 гармонии по цветовому кругу для одного бренда.'],
      [3, 2, 'Палитры и правило 60/30/10', '30 мин', 0,
        'Рабочая формула распределения цвета в интерфейсе и на лендинге. Учимся собирать палитру из 5 цветов и применять её системно.\n\nПрактика: перекрасьте существующий макет в трёх разных палитрах.'],
      [3, 3, 'Мудборды: собираем стиль проекта', '36 мин', 0,
        'Мудборд — способ договориться о стиле до начала работы. Где искать референсы, как их фильтровать и презентовать клиенту.\n\nПрактика: соберите мудборд для вымышленного бренда кофейни.'],
      [4, 1, 'Figma с нуля: интерфейс и базовые инструменты', '42 мин', 0,
        'Фреймы, слои, фигуры, текст, стили. За одно занятие проходим путь от пустого файла до первого аккуратного макета.\n\nПрактика: повторите в Figma карточку товара по образцу.'],
      [4, 2, 'Auto Layout, компоненты и стили', '40 мин', 0,
        'Auto Layout — то, что отличает профессионала. Строим адаптивные кнопки, карточки и целые секции, которые «резиновые» из коробки.\n\nПрактика: соберите дизайн-систему из 10 компонентов.'],
      [4, 3, 'Прототипирование и микроанимации', '37 мин', 0,
        'Оживляем макет: кликабельные прототипы, smart animate, микроанимации, которые делают продукт «дорогим».\n\nПрактика: сделайте кликабельный прототип лендинга.'],
      [5, 1, 'Практика: дизайн лендинга от брифа до макета', '55 мин', 0,
        'Главное занятие курса. Проходим полный цикл: бриф → структура → мудборд → дизайн-концепция → финальный макет лендинга.\n\nПрактика: соберите лендинг для реального или вымышленного продукта.'],
      [5, 2, 'Оформление кейса и портфолио', '39 мин', 0,
        'Кейс продаёт вас лучше резюме. Структура сильного кейса: задача, процесс, решение, результат. Где и как публиковать портфолио.\n\nПрактика: оформите свой лендинг в кейс на Behance.'],
      [5, 3, 'Первые клиенты: где искать и как продавать', '33 мин', 0,
        'Биржи, соцсети, нетворкинг и холодные письма. Как назначить цену, не продешевить и провести первые переговоры без паники.\n\nПрактика: составьте отклик на 3 реальные вакансии/заказа.']
    ];
    const insLesson = db.prepare('INSERT INTO lessons(module_id,position,title,duration,free,content) VALUES(?,?,?,?,?,?)');
    for (const [m, p, t, d, free, c] of L) insLesson.run(m, p, t, d, free, c);

    /* админ + демо-ученик */
    const insUser = db.prepare('INSERT INTO users(name,email,phone,password_hash,role,tariff_id,access,created_at) VALUES(?,?,?,?,?,?,?,?)');
    insUser.run('Администратор', 'admin@design.pro', '', hashPassword('admin123'), 'admin', null, 0, daysAgo(60));
    insUser.run('Дмитрий Орлов', 'student@demo.ru', '+7 900 123-45-67', hashPassword('demo123'), 'student', 2, 1, daysAgo(14));

    /* остальные ученики для статистики */
    const students = [
      ['Анна Соколова', 'anna@mail.ru', '+7 911 222-33-44', 2, 1, 20],
      ['Максим Литвинов', 'maxim@gmail.com', '+7 922 555-66-77', 1, 1, 12],
      ['Ольга Дёмина', 'olga@ya.ru', '+7 933 888-99-00', 3, 1, 9],
      ['Игорь Савельев', 'igor@bk.ru', '+7 944 111-22-33', 2, 1, 5],
      ['Дарья Ким', 'daria@mail.ru', '+7 955 444-55-66', 1, 1, 2],
      ['Сергей Волков', 'sergey@mail.ru', '+7 966 777-88-99', 2, 0, 1]
    ];
    const studentIds = {};
    for (const [n, e, p, t, a, d] of students) {
      const r = insUser.run(n, e, p, hashPassword('demo123'), 'student', a ? t : null, a, daysAgo(d));
      studentIds[e] = r.lastInsertRowid;
    }
    const demoId = 2; // student@demo.ru

    /* прогресс демо-ученика */
    const insProgress = db.prepare('INSERT INTO progress(user_id,lesson_id,completed_at) VALUES(?,?,?)');
    for (let i = 1; i <= 5; i++) insProgress.run(demoId, i, daysAgo(12 - i));

    /* платежи */
    const insPay = db.prepare('INSERT INTO payments(user_id,tariff_id,amount,status,created_at,paid_at) VALUES(?,?,?,?,?,?)');
    insPay.run(demoId, 2, 24900, 'paid', daysAgo(14), daysAgo(14));
    const paidMap = { 'anna@mail.ru': 24900, 'maxim@gmail.com': 14900, 'olga@ya.ru': 59900, 'igor@bk.ru': 24900, 'daria@mail.ru': 14900 };
    const daysMap = { 'anna@mail.ru': 20, 'maxim@gmail.com': 12, 'olga@ya.ru': 9, 'igor@bk.ru': 5, 'daria@mail.ru': 2 };
    const tariffOf = { 'anna@mail.ru': 2, 'maxim@gmail.com': 1, 'olga@ya.ru': 3, 'igor@bk.ru': 2, 'daria@mail.ru': 1 };
    for (const [email, amount] of Object.entries(paidMap)) {
      insPay.run(studentIds[email], tariffOf[email], amount, 'paid', daysAgo(daysMap[email]), daysAgo(daysMap[email]));
    }
    insPay.run(studentIds['sergey@mail.ru'], 2, 24900, 'pending', daysAgo(1), null);

    /* чат поддержки */
    const insMsg = db.prepare('INSERT INTO messages(user_id,sender,text,created_at) VALUES(?,?,?,?)');
    insMsg.run(demoId, 'user', 'Здравствуйте! Подскажите, как открыть второй модуль?', daysAgo(10));
    insMsg.run(demoId, 'admin', 'Привет! Все уроки уже доступны в разделе «Уроки» в личном кабинете. Если что-то не открывается — напишите, поможем 🙂', daysAgo(10));
    insMsg.run(demoId, 'user', 'Нашёл, спасибо! Курс пока очень нравится 🔥', daysAgo(9));
    insMsg.run(studentIds['anna@mail.ru'], 'user', 'Когда будет вебинар с разбором портфолио?', daysAgo(1));

    db.exec('COMMIT');
    console.log('• База создана, демо-данные загружены');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

module.exports = { db, hashPassword, verifyPassword };