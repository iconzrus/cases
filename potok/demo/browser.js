/* Поток — браузерная демо-версия для GitHub Pages.
   Контракт перенесён из potok/app.py. Данные двух компаний хранятся
   в localStorage 'cases.potok.v1' (при недоступности — в памяти вкладки).
   Документы подключаются через docs.js: window.PotokDocs.parse(file) и
   window.PotokDocs.invoice(state). UI — в конце файла. */
(function (global) {
'use strict';

const POTOK_SEED = {"version":1,"source":"flask-test-client-clean-temp-db","orgs":{"0":{"rev":1,"company":"Вектор","limit":150000,"plan":"Старт","people":[{"name":"Анна Соколова","role":"buyer"},{"name":"Игорь Лебедев","role":"director"},{"name":"Павел Орлов","role":"admin"}],"catalog":[{"alt":"KAB-02","name":"Кабель ВВГнг-ЛС 3х2.5","price":128,"sku":"KAB-01","stock":0,"unit":"м"},{"alt":"","name":"Кабель ВВГнг-ЛС 3х4","price":185,"sku":"KAB-02","stock":300,"unit":"м"},{"alt":"AVT-16B","name":"Автомат Schneider iC60N 16А","price":640,"sku":"AVT-16","stock":0,"unit":"шт"},{"alt":"","name":"Автомат Legrand DX3 16А","price":520,"sku":"AVT-16B","stock":80,"unit":"шт"},{"alt":"","name":"Автомат Schneider iC60N 25А","price":720,"sku":"AVT-25","stock":40,"unit":"шт"},{"alt":"","name":"УЗО Schneider 40А 30мА","price":2450,"sku":"UZO-40","stock":15,"unit":"шт"},{"alt":"","name":"Дифавтомат IEK АД12 16А","price":1890,"sku":"DIF-16","stock":20,"unit":"шт"},{"alt":"","name":"Щиток навесной 24 модуля","price":3200,"sku":"SHIT-24","stock":10,"unit":"шт"},{"alt":"","name":"Щиток встраиваемый 12 модулей","price":2150,"sku":"SHIT-12","stock":12,"unit":"шт"},{"alt":"","name":"DIN-рейка 35мм 2м","price":210,"sku":"DIN-35","stock":100,"unit":"шт"},{"alt":"","name":"Гофра ПВХ 16мм с зондом","price":45,"sku":"GOFR-16","stock":500,"unit":"м"},{"alt":"","name":"Гофра ПВХ 25мм с зондом","price":68,"sku":"GOFR-25","stock":400,"unit":"м"},{"alt":"","name":"Розетка Schneider AtlasDesign","price":310,"sku":"ROZ-16","stock":120,"unit":"шт"},{"alt":"","name":"Выключатель Schneider 1кл","price":280,"sku":"VYKL-16","stock":120,"unit":"шт"},{"alt":"","name":"Подрозетник 68мм бетон","price":38,"sku":"PODROZ-68","stock":300,"unit":"шт"},{"alt":"","name":"Коробка распаячная 100мм","price":95,"sku":"KOROB-100","stock":100,"unit":"шт"},{"alt":"","name":"Клеммник WAGO 221-413 3кл","price":42,"sku":"WAGO-3","stock":500,"unit":"шт"},{"alt":"","name":"Клеммник WAGO 221-415 5кл","price":58,"sku":"WAGO-5","stock":400,"unit":"шт"},{"alt":"","name":"Клемма винтовая 6мм²","price":24,"sku":"KLEM-6","stock":500,"unit":"шт"},{"alt":"","name":"Наконечник НШВИ 2.5мм²","price":3,"sku":"NAKON-25","stock":2000,"unit":"шт"},{"alt":"","name":"Гильза ГМЛ 16мм²","price":18,"sku":"GILZA-16","stock":500,"unit":"шт"},{"alt":"","name":"Изолента ПВХ 19мм 20м","price":65,"sku":"IZOL-19","stock":200,"unit":"шт"},{"alt":"","name":"Термоусадка 12/6мм","price":28,"sku":"TERM-12","stock":200,"unit":"м"},{"alt":"","name":"Стяжка нейлоновая 4х100","price":2,"sku":"STYAZH-4","stock":5000,"unit":"шт"},{"alt":"","name":"Лоток перфорированный 100мм","price":420,"sku":"LOTOK-100","stock":80,"unit":"м"},{"alt":"","name":"Лоток лестничный 200мм","price":780,"sku":"LOTOK-200","stock":40,"unit":"м"},{"alt":"","name":"Труба ПВХ гофрированная 20мм","price":55,"sku":"TRUBA-20","stock":400,"unit":"м"},{"alt":"","name":"Муфта соединительная 20мм","price":32,"sku":"MUFT-20","stock":300,"unit":"шт"},{"alt":"","name":"Светильник LED панель 36Вт","price":1450,"sku":"SVET-36","stock":30,"unit":"шт"},{"alt":"","name":"Лампа LED E27 10Вт","price":240,"sku":"LAMP-10","stock":100,"unit":"шт"},{"alt":"","name":"Контактор IEK КМИ 25А","price":1350,"sku":"KONT-25","stock":18,"unit":"шт"},{"alt":"","name":"Реле напряжения РН-32","price":1680,"sku":"RELE-32","stock":15,"unit":"шт"},{"alt":"","name":"Счетчик Меркурий 230 3ф","price":5600,"sku":"SCHET-3","stock":8,"unit":"шт"},{"alt":"","name":"Шина PE 10х6мм 12 отв","price":480,"sku":"SHINA-PE","stock":25,"unit":"шт"},{"alt":"","name":"Дюбель-хомут 6мм","price":4,"sku":"DUBEL-6","stock":3000,"unit":"шт"},{"alt":"","name":"Саморез 3.5х32мм","price":2,"sku":"SAMOR-32","stock":5000,"unit":"шт"},{"alt":"","name":"Гофрокоробка 100х60","price":180,"sku":"GOFROKOR","stock":60,"unit":"м"},{"alt":"","name":"Скоба монтажная 12мм","price":9,"sku":"SKOBA-12","stock":1000,"unit":"шт"},{"alt":"","name":"Трансформатор 220/12В 250Вт","price":2300,"sku":"TRANS-250","stock":10,"unit":"шт"},{"alt":"","name":"Кабель-канал 40х25","price":140,"sku":"KAB-KAN","stock":100,"unit":"м"}],"lines":[{"qty":200,"sku":"KAB-01"},{"qty":40,"sku":"KAB-02"},{"qty":30,"sku":"AVT-16"},{"qty":10,"sku":"AVT-16B"},{"qty":12,"sku":"AVT-25"},{"qty":6,"sku":"UZO-40"},{"qty":8,"sku":"DIF-16"},{"qty":4,"sku":"SHIT-24"},{"qty":5,"sku":"SHIT-12"},{"qty":20,"sku":"DIN-35"},{"qty":150,"sku":"GOFR-16"},{"qty":100,"sku":"GOFR-25"},{"qty":24,"sku":"ROZ-16"},{"qty":18,"sku":"VYKL-16"},{"qty":60,"sku":"PODROZ-68"},{"qty":20,"sku":"KOROB-100"},{"qty":100,"sku":"WAGO-3"},{"qty":60,"sku":"WAGO-5"},{"qty":100,"sku":"KLEM-6"},{"qty":500,"sku":"NAKON-25"},{"qty":80,"sku":"GILZA-16"},{"qty":40,"sku":"IZOL-19"},{"qty":60,"sku":"TERM-12"},{"qty":500,"sku":"STYAZH-4"},{"qty":20,"sku":"LOTOK-100"},{"qty":12,"sku":"LOTOK-200"},{"qty":120,"sku":"TRUBA-20"},{"qty":60,"sku":"MUFT-20"},{"qty":10,"sku":"SVET-36"},{"qty":30,"sku":"LAMP-10"},{"qty":6,"sku":"KONT-25"},{"qty":8,"sku":"RELE-32"},{"qty":3,"sku":"SCHET-3"},{"qty":8,"sku":"SHINA-PE"},{"qty":400,"sku":"DUBEL-6"},{"qty":500,"sku":"SAMOR-32"},{"qty":20,"sku":"GOFROKOR"},{"qty":200,"sku":"SKOBA-12"},{"qty":4,"sku":"TRANS-250"},{"qty":30,"sku":"KAB-KAN"}],"status":"draft","number":"","history":[{"text":"Заказ создан","time":"2026-01-01T00:00:00+00:00"}],"total":283680,"issues":2},"1":{"rev":1,"company":"Маяк","limit":150000,"plan":"Старт","people":[{"name":"Ольга Миронова","role":"buyer"},{"name":"Сергей Волков","role":"director"},{"name":"Дмитрий Круглов","role":"admin"}],"catalog":[{"alt":"KAB-02","name":"Кабель ВВГнг-ЛС 3х2.5","price":133,"sku":"KAB-01","stock":0,"unit":"м"},{"alt":"","name":"Кабель ВВГнг-ЛС 3х4","price":196,"sku":"KAB-02","stock":305,"unit":"м"},{"alt":"AVT-16B","name":"Автомат Schneider iC60N 16А","price":691,"sku":"AVT-16","stock":0,"unit":"шт"},{"alt":"","name":"Автомат Legrand DX3 16А","price":572,"sku":"AVT-16B","stock":95,"unit":"шт"},{"alt":"","name":"Автомат Schneider iC60N 25А","price":806,"sku":"AVT-25","stock":40,"unit":"шт"},{"alt":"","name":"УЗО Schneider 40А 30мА","price":2793,"sku":"UZO-40","stock":20,"unit":"шт"},{"alt":"","name":"Дифавтомат IEK АД12 16А","price":1966,"sku":"DIF-16","stock":30,"unit":"шт"},{"alt":"","name":"Щиток навесной 24 модуля","price":3392,"sku":"SHIT-24","stock":25,"unit":"шт"},{"alt":"","name":"Щиток встраиваемый 12 модулей","price":2322,"sku":"SHIT-12","stock":12,"unit":"шт"},{"alt":"","name":"DIN-рейка 35мм 2м","price":231,"sku":"DIN-35","stock":105,"unit":"шт"},{"alt":"","name":"Гофра ПВХ 16мм с зондом","price":50,"sku":"GOFR-16","stock":510,"unit":"м"},{"alt":"","name":"Гофра ПВХ 25мм с зондом","price":78,"sku":"GOFR-25","stock":415,"unit":"м"},{"alt":"","name":"Розетка Schneider AtlasDesign","price":322,"sku":"ROZ-16","stock":120,"unit":"шт"},{"alt":"","name":"Выключатель Schneider 1кл","price":297,"sku":"VYKL-16","stock":125,"unit":"шт"},{"alt":"","name":"Подрозетник 68мм бетон","price":41,"sku":"PODROZ-68","stock":310,"unit":"шт"},{"alt":"","name":"Коробка распаячная 100мм","price":105,"sku":"KOROB-100","stock":115,"unit":"шт"},{"alt":"","name":"Клеммник WAGO 221-413 3кл","price":47,"sku":"WAGO-3","stock":500,"unit":"шт"},{"alt":"","name":"Клеммник WAGO 221-415 5кл","price":66,"sku":"WAGO-5","stock":405,"unit":"шт"},{"alt":"","name":"Клемма винтовая 6мм²","price":25,"sku":"KLEM-6","stock":510,"unit":"шт"},{"alt":"","name":"Наконечник НШВИ 2.5мм²","price":3,"sku":"NAKON-25","stock":2015,"unit":"шт"},{"alt":"","name":"Гильза ГМЛ 16мм²","price":19,"sku":"GILZA-16","stock":500,"unit":"шт"},{"alt":"","name":"Изолента ПВХ 19мм 20м","price":72,"sku":"IZOL-19","stock":205,"unit":"шт"},{"alt":"","name":"Термоусадка 12/6мм","price":31,"sku":"TERM-12","stock":210,"unit":"м"},{"alt":"","name":"Стяжка нейлоновая 4х100","price":2,"sku":"STYAZH-4","stock":5015,"unit":"шт"},{"alt":"","name":"Лоток перфорированный 100мм","price":437,"sku":"LOTOK-100","stock":80,"unit":"м"},{"alt":"","name":"Лоток лестничный 200мм","price":827,"sku":"LOTOK-200","stock":45,"unit":"м"},{"alt":"","name":"Труба ПВХ гофрированная 20мм","price":59,"sku":"TRUBA-20","stock":410,"unit":"м"},{"alt":"","name":"Муфта соединительная 20мм","price":35,"sku":"MUFT-20","stock":315,"unit":"шт"},{"alt":"","name":"Светильник LED панель 36Вт","price":1624,"sku":"SVET-36","stock":30,"unit":"шт"},{"alt":"","name":"Лампа LED E27 10Вт","price":274,"sku":"LAMP-10","stock":105,"unit":"шт"},{"alt":"","name":"Контактор IEK КМИ 25А","price":1404,"sku":"KONT-25","stock":28,"unit":"шт"},{"alt":"","name":"Реле напряжения РН-32","price":1781,"sku":"RELE-32","stock":30,"unit":"шт"},{"alt":"","name":"Счетчик Меркурий 230 3ф","price":6048,"sku":"SCHET-3","stock":8,"unit":"шт"},{"alt":"","name":"Шина PE 10х6мм 12 отв","price":528,"sku":"SHINA-PE","stock":30,"unit":"шт"},{"alt":"","name":"Дюбель-хомут 6мм","price":4,"sku":"DUBEL-6","stock":3010,"unit":"шт"},{"alt":"","name":"Саморез 3.5х32мм","price":2,"sku":"SAMOR-32","stock":5015,"unit":"шт"},{"alt":"","name":"Гофрокоробка 100х60","price":187,"sku":"GOFROKOR","stock":60,"unit":"м"},{"alt":"","name":"Скоба монтажная 12мм","price":10,"sku":"SKOBA-12","stock":1005,"unit":"шт"},{"alt":"","name":"Трансформатор 220/12В 250Вт","price":2484,"sku":"TRANS-250","stock":20,"unit":"шт"},{"alt":"","name":"Кабель-канал 40х25","price":154,"sku":"KAB-KAN","stock":115,"unit":"м"}],"lines":[{"qty":200,"sku":"KAB-01"},{"qty":40,"sku":"KAB-02"},{"qty":30,"sku":"AVT-16"},{"qty":10,"sku":"AVT-16B"},{"qty":12,"sku":"AVT-25"},{"qty":6,"sku":"UZO-40"},{"qty":8,"sku":"DIF-16"},{"qty":4,"sku":"SHIT-24"},{"qty":5,"sku":"SHIT-12"},{"qty":20,"sku":"DIN-35"},{"qty":150,"sku":"GOFR-16"},{"qty":100,"sku":"GOFR-25"},{"qty":24,"sku":"ROZ-16"},{"qty":18,"sku":"VYKL-16"},{"qty":60,"sku":"PODROZ-68"},{"qty":20,"sku":"KOROB-100"},{"qty":100,"sku":"WAGO-3"},{"qty":60,"sku":"WAGO-5"},{"qty":100,"sku":"KLEM-6"},{"qty":500,"sku":"NAKON-25"},{"qty":80,"sku":"GILZA-16"},{"qty":40,"sku":"IZOL-19"},{"qty":60,"sku":"TERM-12"},{"qty":500,"sku":"STYAZH-4"},{"qty":20,"sku":"LOTOK-100"},{"qty":12,"sku":"LOTOK-200"},{"qty":120,"sku":"TRUBA-20"},{"qty":60,"sku":"MUFT-20"},{"qty":10,"sku":"SVET-36"},{"qty":30,"sku":"LAMP-10"},{"qty":6,"sku":"KONT-25"},{"qty":8,"sku":"RELE-32"},{"qty":3,"sku":"SCHET-3"},{"qty":8,"sku":"SHINA-PE"},{"qty":400,"sku":"DUBEL-6"},{"qty":500,"sku":"SAMOR-32"},{"qty":20,"sku":"GOFROKOR"},{"qty":200,"sku":"SKOBA-12"},{"qty":4,"sku":"TRANS-250"},{"qty":30,"sku":"KAB-KAN"}],"status":"draft","number":"","history":[{"text":"Заказ создан","time":"2026-01-01T00:00:00+00:00"}],"total":305940,"issues":2}}};

const KEY = 'cases.potok.v1';
const ROLES = ['buyer', 'director', 'supplier', 'admin'];
const STATUSES = ['draft', 'pending', 'approved', 'confirmed'];
const PLANS = { 'Старт': 4, 'Бизнес': 12 };
const SUPPLIER_NAME = 'Север Снаб';
const MAX_BYTES = 1024 * 1024;
const ROLE_ACTIONS = {
  buyer: ['load', 'import', 'set', 'replace', 'submit', 'recall'],
  director: ['approve', 'reject'],
  supplier: ['confirm'],
  admin: ['plan', 'invite']
};
const ALL_ACTIONS = new Set(['load', 'import', 'set', 'replace', 'submit', 'recall',
  'approve', 'reject', 'confirm', 'plan', 'invite', 'reset']);

class PotokError extends Error {
  constructor(status, message, extra) {
    super(message);
    this.name = 'PotokError';
    this.status = status || 0;
    if (extra) Object.assign(this, extra);
  }
}

function hasOwn(obj, key) { return Object.prototype.hasOwnProperty.call(obj, key); }
function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
function clone(v) { return JSON.parse(JSON.stringify(v)); }
function pyStr(v) {
  if (v === null || v === undefined) return 'None';
  if (v === true) return 'True';
  if (v === false) return 'False';
  if (typeof v === 'string') return v;
  if (typeof v === 'number') return String(v);
  return String(v);
}
function nowIso() {
  return new Date().toISOString().replace(/\.\d{3}Z$/, '+00:00');
}
function pad(n, len) {
  let s = String(n);
  while (s.length < len) s = '0' + s;
  return s;
}
function addHistory(history, text) {
  history.push({ text: text, time: nowIso() });
}

function parseOrg(value) {
  let n;
  if (typeof value === 'number') {
    if (!Number.isInteger(value)) throw new PotokError(400, 'Некорректное пространство org');
    n = value;
  } else {
    const raw = (value === null || value === undefined) ? 'None' : String(value).trim();
    if (!/^[+-]?\d+$/.test(raw)) throw new PotokError(400, 'Некорректное пространство org');
    n = parseInt(raw, 10);
  }
  if (n !== 0 && n !== 1) throw new PotokError(400, 'Неизвестное пространство org');
  return n;
}
function parseRole(value) {
  let s;
  if (value === null || value === undefined || value === '' || value === false || value === 0) {
    s = 'buyer';
  } else {
    s = String(value).trim();
  }
  if (!ROLES.includes(s)) throw new PotokError(400, 'Неизвестная роль');
  return s;
}
function parseRev(value) {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new PotokError(400, 'Поле rev должно быть целым числом');
  }
  return value;
}

function seedStore() {
  const orgs = {};
  for (const key of ['0', '1']) {
    const s = POTOK_SEED.orgs[key];
    orgs[key] = {
      company: s.company,
      plan: s.plan,
      limit: s.limit,
      people: s.people.map(p => ({ name: p.name, role: p.role })),
      catalog: s.catalog.map(it => ({ sku: it.sku, name: it.name, price: it.price,
        stock: it.stock, unit: it.unit, alt: it.alt })),
      order: {
        rev: Number(s.rev) || 1,
        status: s.status,
        number: s.number,
        lines: s.lines.map(l => ({ sku: l.sku, qty: l.qty })),
        history: s.history.map(h => ({ text: h.text, time: nowIso() }))
      }
    };
  }
  return { v: 1, orgs: orgs };
}
function demoLines(org) {
  const s = POTOK_SEED.orgs[String(org)];
  return s.lines.map(l => ({ sku: l.sku, qty: l.qty }));
}
function validRecord(r) {
  if (!isObj(r)) return false;
  if (typeof r.company !== 'string' || typeof r.plan !== 'string' || !hasOwn(PLANS, r.plan)) return false;
  if (typeof r.limit !== 'number' || !Number.isInteger(r.limit)) return false;
  if (!Array.isArray(r.people) || !Array.isArray(r.catalog)) return false;
  for (const p of r.people) {
    if (!isObj(p) || typeof p.name !== 'string' || !ROLES.includes(p.role)) return false;
  }
  for (const it of r.catalog) {
    if (!isObj(it) || typeof it.sku !== 'string' || typeof it.name !== 'string' ||
        typeof it.price !== 'number' || !Number.isInteger(it.price) ||
        typeof it.stock !== 'number' || !Number.isInteger(it.stock) ||
        typeof it.unit !== 'string' || typeof it.alt !== 'string') return false;
  }
  const o = r.order;
  if (!isObj(o) || typeof o.rev !== 'number' || !Number.isInteger(o.rev)) return false;
  if (!STATUSES.includes(o.status) || typeof o.number !== 'string') return false;
  if (!Array.isArray(o.lines) || !Array.isArray(o.history)) return false;
  for (const l of o.lines) {
    if (!isObj(l) || typeof l.sku !== 'string' || typeof l.qty !== 'number' || !Number.isInteger(l.qty)) return false;
  }
  for (const h of o.history) {
    if (!isObj(h) || typeof h.text !== 'string' || typeof h.time !== 'string') return false;
  }
  return true;
}
function validStore(s) {
  if (!isObj(s) || s.v !== 1 || !isObj(s.orgs)) return false;
  return validRecord(s.orgs['0']) && validRecord(s.orgs['1']);
}
function createEngine(opts) {
  opts = opts || {};
  const initial = seedStore();
  let memory = null;
  let mode = 'local';
  let ls = null;
  if (hasOwn(opts, 'storage')) {
    ls = opts.storage || null;
    if (!ls) mode = 'memory';
    else {
      try { ls.getItem(KEY); }
      catch (e) { ls = null; mode = 'memory'; }
    }
  } else {
    try {
      const probe = '__potok_probe__' + Math.random();
      global.localStorage.setItem(probe, '1');
      global.localStorage.removeItem(probe);
      ls = global.localStorage;
    } catch (e) {
      ls = null;
      mode = 'memory';
    }
  }

  function readStore() {
    let store = null;
    if (ls) {
      let raw = null;
      try { raw = ls.getItem(KEY); }
      catch (e) { ls = null; mode = 'memory'; }
      if (ls && raw) {
        try {
          const parsed = JSON.parse(raw);
          if (validStore(parsed)) store = parsed;
        } catch (e) { store = null; }
      }
    }
    if (store) { memory = store; return clone(store); }
    if (memory) return clone(memory);
    const fresh = clone(initial);
    memory = clone(fresh);
    if (ls) {
      try { ls.setItem(KEY, JSON.stringify(fresh)); }
      catch (e) { ls = null; mode = 'memory'; }
    }
    return fresh;
  }
  function writeStore(store) {
    memory = clone(store);
    if (ls) {
      try { ls.setItem(KEY, JSON.stringify(store)); }
      catch (e) { ls = null; mode = 'memory'; }
    }
  }

  function catalogMap(record) {
    const m = new Map();
    for (const it of record.catalog) m.set(it.sku, it);
    return m;
  }
  function computeTotals(lines, cmap) {
    let total = 0;
    let issues = 0;
    for (const ln of lines) {
      const item = cmap.get(ln.sku);
      if (!item) continue;
      total += item.price * ln.qty;
      if (ln.qty > item.stock) issues += 1;
    }
    return [total, issues];
  }
  function buildState(record, org, role) {
    const cmap = catalogMap(record);
    const order = record.order;
    const [total, issues] = computeTotals(order.lines, cmap);
    const st = {
      rev: order.rev,
      org: org,
      role: role,
      company: record.company,
      limit: record.limit,
      plan: record.plan,
      people: clone(record.people),
      catalog: clone(record.catalog),
      lines: clone(order.lines),
      status: order.status,
      number: order.number,
      history: clone(order.history),
      total: total,
      issues: issues
    };
    if (role === 'supplier' && st.status !== 'approved' && st.status !== 'confirmed') {
      st.lines = [];
      st.history = [];
      st.total = 0;
      st.issues = 0;
      st.number = '';
    }
    return st;
  }
  function sortLines(lines, record) {
    const bySku = new Map();
    for (const ln of lines) bySku.set(ln.sku, ln);
    const out = [];
    for (const it of record.catalog) {
      if (bySku.has(it.sku)) out.push(bySku.get(it.sku));
    }
    return out;
  }
  function validateLines(raw, record, cmap) {
    if (!Array.isArray(raw)) throw new PotokError(400, 'lines должен быть массивом');
    if (raw.length > 500) throw new PotokError(400, 'Слишком много строк');
    const merged = new Map();
    for (const entry of raw) {
      if (!isObj(entry)) throw new PotokError(400, 'Строка должна быть объектом {sku, qty}');
      const sku = entry.sku;
      const qty = entry.qty;
      if (typeof sku !== 'string' || !cmap.has(sku)) {
        throw new PotokError(400, 'Неизвестный товар: ' + pyStr(sku));
      }
      if (typeof qty !== 'number' || !Number.isInteger(qty) || qty <= 0 || qty > 1000000) {
        throw new PotokError(400, 'Некорректное количество для ' + sku);
      }
      const sum = (merged.get(sku) || 0) + qty;
      if (sum > 1000000) throw new PotokError(400, 'Слишком большое количество для ' + sku);
      merged.set(sku, sum);
    }
    const out = [];
    for (const it of record.catalog) {
      if (merged.has(it.sku)) out.push({ sku: it.sku, qty: merged.get(it.sku) });
    }
    return out;
  }
  function requireDraft(order) {
    if (order.status !== 'draft') throw new PotokError(409, 'Редактировать можно только черновик');
  }
  function applyAction(org, record, role, action, payload) {
    if (!ALL_ACTIONS.has(action) && action !== 'reset') {
      throw new PotokError(400, 'Неизвестное действие: ' + action);
    }
    if (action === 'reset') return doReset(org, record);
    const allowed = ROLE_ACTIONS[role] || [];
    if (!allowed.includes(action)) {
      throw new PotokError(403, 'Роль ' + role + ' не может выполнить действие ' + action);
    }
    const order = record.order;
    const cmap = catalogMap(record);
    let lines = order.lines;
    const history = order.history;

    if (action === 'load') {
      requireDraft(order);
      lines = demoLines(org);
      addHistory(history, 'Загружены 40 позиций из демо-каталога');
    } else if (action === 'import') {
      requireDraft(order);
      lines = validateLines(payload.lines, record, cmap);
      if (!lines.length) throw new PotokError(400, 'Импортированный список пуст');
      addHistory(history, 'Импортировано позиций: ' + lines.length);
    } else if (action === 'set') {
      requireDraft(order);
      const sku = payload.sku;
      const qty = payload.qty;
      if (typeof sku !== 'string' || !cmap.has(sku)) {
        throw new PotokError(400, 'Неизвестный товар: ' + pyStr(sku));
      }
      if (typeof qty !== 'number' || !Number.isInteger(qty) || qty < 0 || qty > 1000000) {
        throw new PotokError(400, 'Количество должно быть целым >= 0');
      }
      lines = lines.filter(ln => ln.sku !== sku);
      if (qty > 0) {
        lines.push({ sku: sku, qty: qty });
        addHistory(history, 'Установлено: ' + sku + ' × ' + qty);
      } else {
        addHistory(history, 'Удалено: ' + sku);
      }
      lines = sortLines(lines, record);
    } else if (action === 'replace') {
      requireDraft(order);
      const sku = payload.sku;
      if (typeof sku !== 'string' || !cmap.has(sku)) {
        throw new PotokError(400, 'Неизвестный товар: ' + pyStr(sku));
      }
      const cur = lines.find(ln => ln.sku === sku);
      if (!cur) throw new PotokError(400, 'Товара нет в заказе: ' + sku);
      const alt = cmap.get(sku).alt || '';
      if (!alt || !cmap.has(alt) || alt === sku) {
        throw new PotokError(400, 'Для товара ' + sku + ' нет альтернативы');
      }
      const qty = cur.qty;
      lines = lines.filter(ln => ln.sku !== sku);
      const target = lines.find(ln => ln.sku === alt);
      if (!target) lines.push({ sku: alt, qty: qty });
      else target.qty += qty;
      lines = sortLines(lines, record);
      addHistory(history, 'Замена: ' + sku + ' → ' + alt + ' (' + qty + ')');
    } else if (action === 'submit') {
      requireDraft(order);
      if (!lines.length) throw new PotokError(400, 'Нельзя отправить пустой заказ');
      const total = computeTotals(lines, cmap)[0];
      if (total > record.limit) {
        order.status = 'pending';
        addHistory(history, 'Отправлено на согласование');
      } else {
        order.status = 'approved';
        addHistory(history, 'Согласовано автоматически (в пределах лимита)');
      }
    } else if (action === 'recall') {
      if (order.status !== 'pending' && order.status !== 'approved') {
        throw new PotokError(409, 'Отозвать можно только заказ на согласовании или согласованный');
      }
      order.status = 'draft';
      order.number = '';
      addHistory(history, 'Отозвано на правки, согласование сброшено');
    } else if (action === 'approve') {
      if (order.status !== 'pending') throw new PotokError(409, 'Согласовать можно только заказ на согласовании');
      order.status = 'approved';
      addHistory(history, 'Согласовано директором');
    } else if (action === 'reject') {
      if (order.status !== 'pending') throw new PotokError(409, 'Отклонить можно только заказ на согласовании');
      order.status = 'draft';
      addHistory(history, 'Отклонено директором, возвращено в черновик');
    } else if (action === 'confirm') {
      if (order.status !== 'approved') throw new PotokError(409, 'Подтвердить можно только согласованный заказ');
      order.status = 'confirmed';
      order.number = 'ЗК-' + pad(org + 1, 2) + '-' + pad(order.rev + 1, 4);
      addHistory(history, 'Подтверждено поставщиком «' + SUPPLIER_NAME + '»');
    } else if (action === 'plan') {
      const plan = payload.plan;
      if (typeof plan !== 'string' || !hasOwn(PLANS, plan)) throw new PotokError(400, 'Неизвестный тариф');
      const cap = PLANS[plan];
      if (record.people.length > cap) {
        throw new PotokError(409, 'В тарифе ' + plan + ' не более ' + cap + ' сотрудников');
      }
      if (plan !== record.plan) {
        const curPlan = record.plan;
        record.plan = plan;
        addHistory(history, 'Тариф изменён: ' + curPlan + ' → ' + plan);
      }
    } else if (action === 'invite') {
      let name = payload.name;
      const newRole = payload.role;
      if (typeof name !== 'string' || !name.trim() || Array.from(name.trim()).length > 60) {
        throw new PotokError(400, 'Некорректное имя сотрудника');
      }
      name = name.trim();
      if (typeof newRole !== 'string' || !ROLES.includes(newRole)) {
        throw new PotokError(400, 'Некорректная роль сотрудника');
      }
      const cap = PLANS[record.plan];
      if (record.people.length >= cap) {
        throw new PotokError(409, 'Достигнут лимит тарифа ' + record.plan + ': ' + cap + ' сотрудников');
      }
      const low = name.toLowerCase();
      if (record.people.some(p => p.name.trim().toLowerCase() === low)) {
        throw new PotokError(409, 'Сотрудник с таким именем уже есть');
      }
      record.people.push({ name: name, role: newRole });
      addHistory(history, 'Приглашён сотрудник: ' + name + ' (' + newRole + ')');
    }

    order.lines = lines;
    order.history = history;
    return order;
  }

  function doReset(org, record) {
    const meta = POTOK_SEED.orgs[String(org)];
    record.people = meta.people.map(p => ({ name: p.name, role: p.role }));
    record.company = meta.company;
    record.plan = meta.plan;
    record.limit = meta.limit;
    const order = record.order;
    const history = order.history;
    addHistory(history, 'Демо сброшено');
    order.status = 'draft';
    order.number = '';
    order.lines = demoLines(org);
    return order;
  }

  async function state(orgRaw, roleRaw) {
    const org = parseOrg(orgRaw);
    const role = parseRole(roleRaw);
    const store = readStore();
    return buildState(store.orgs[String(org)], org, role);
  }

  async function action(orgRaw, roleRaw, body) {
    const org = parseOrg(orgRaw);
    const role = parseRole(roleRaw);
    if (!isObj(body)) throw new PotokError(400, 'Ожидается JSON-объект');
    let actionName = body.action;
    if (typeof actionName !== 'string' || !actionName.trim()) {
      throw new PotokError(400, 'Не указано действие action');
    }
    actionName = actionName.trim();
    const rev = parseRev(body.rev);
    const store = readStore();
    const record = store.orgs[String(org)];
    const order = record.order;
    if (rev !== order.rev) {
      throw new PotokError(409, 'Устаревшая версия данных', { rev: order.rev });
    }
    const oldRev = order.rev;
    applyAction(org, record, role, actionName, body);
    record.order.rev = oldRev + 1;
    writeStore(store);
    return buildState(record, org, role);
  }
  async function uploadFile(orgRaw, roleRaw, revRaw, file) {
    const org = parseOrg(orgRaw);
    const role = parseRole(roleRaw);
    if (role !== 'buyer') throw new PotokError(403, 'Загружать файл может только закупщик');
    if (revRaw === undefined || revRaw === null || String(revRaw).trim() === '') {
      throw new PotokError(400, 'Поле rev обязательно');
    }
    const revStr = String(revRaw).trim();
    if (!/^[+-]?\d+$/.test(revStr)) throw new PotokError(400, 'Поле rev должно быть целым числом');
    const rev = parseInt(revStr, 10);
    if (file === undefined || file === null) throw new PotokError(400, 'Файл не передан');
    if (typeof file.size !== 'number') throw new PotokError(400, 'Файл не передан');
    if (file.size > MAX_BYTES) throw new PotokError(413, 'Файл больше 1 МБ');
    if (file.size === 0) throw new PotokError(400, 'Файл пуст');
    const docs = global.PotokDocs;
    if (!docs || typeof docs.parse !== 'function') throw new PotokError(503, 'Модуль docs_io недоступен');
    const store = readStore();
    const record = store.orgs[String(org)];
    const order = record.order;
    if (rev !== order.rev) throw new PotokError(409, 'Устаревшая версия данных', { rev: order.rev });
    if (order.status !== 'draft') throw new PotokError(409, 'Загружать файл можно только в черновик');
    let lines;
    try {
      const parsed = await docs.parse(file);
      lines = validateLines(parsed, record, catalogMap(record));
    } catch (e) {
      if (e instanceof PotokError) throw e;
      throw new PotokError(400, 'Не удалось разобрать файл: ' + ((e && e.message) || String(e)));
    }
    if (!lines.length) throw new PotokError(400, 'Файл не содержит позиций');
    const oldRev = order.rev;
    addHistory(order.history, 'Импорт из файла: ' + lines.length + ' поз.');
    order.lines = lines;
    order.rev = oldRev + 1;
    writeStore(store);
    return buildState(record, org, role);
  }

  async function invoiceBlob(orgRaw, roleRaw) {
    const org = parseOrg(orgRaw);
    parseRole(roleRaw);
    const store = readStore();
    const record = store.orgs[String(org)];
    const st = buildState(record, org, 'buyer');
    if (st.status !== 'confirmed') {
      throw new PotokError(409, 'Счёт доступен только после подтверждения заказа');
    }
    const docs = global.PotokDocs;
    if (!docs || typeof docs.invoice !== 'function') throw new PotokError(503, 'Модуль docs_io недоступен');
    let blob;
    try {
      blob = await docs.invoice(st);
    } catch (e) {
      throw new PotokError(500, 'Не удалось сформировать счёт: ' + ((e && e.message) || String(e)));
    }
    if (typeof Blob !== 'undefined' && !(blob instanceof Blob)) {
      throw new PotokError(500, 'docs_io.invoice вернул не bytes');
    }
    return blob;
  }
//__ENGINE_4__
  return {
    state: state,
    action: action,
    upload: uploadFile,
    invoice: invoiceBlob,
    storageMode: function () { return mode; },
    KEY: KEY
  };
}
const defaultEngine = createEngine();
defaultEngine.create = createEngine;
defaultEngine.PotokError = PotokError;
global.PotokEngine = defaultEngine;
})(typeof window !== 'undefined' ? window : globalThis);

'use strict';

/* Поток — демо закупок. Нативный JS без зависимостей. */

const ROLES = ['buyer', 'director', 'supplier', 'admin'];
const ROLE_LABEL = { buyer: 'Закупщик', director: 'Директор', supplier: 'Поставщик', admin: 'Администратор' };
const STATUS_LABEL = { draft: 'Черновик', pending: 'На согласовании', approved: 'Согласован', confirmed: 'Подтверждён' };
const SUPPLIER_NAME = 'Север Снаб';
const ORG_NAMES = ['Вектор', 'Маяк'];
const VIEWS = { order: 'Закупка', catalog: 'Каталог', team: 'Команда и тариф' };
const PLAN_CAP = { 'Старт': 4, 'Бизнес': 12 };
const PLAN_LIST = ['Старт', 'Бизнес'];
const MAX_FILE = 1024 * 1024;

/* ---------- состояние ---------- */
let org = 0;
let role = 'buyer';
let view = 'order';
let state = null;
let busy = false;
let offline = false;
let pollTimer = null;

let orderTab = 'all';
let orderSearch = '';
let catalogSearch = '';
const catalogQty = new Map();
let orderRowsDirty = false;
let catalogRowsDirty = false;
let teamDirty = false;
let teamDraft = { name: '', role: 'buyer' };
let orderCardBuilt = false;
let catalogCardBuilt = false;
const ordRefs = {};
const catRefs = {};
const els = {};

/* ---------- утилиты ---------- */
class ApiFail extends Error {
  constructor(status, message) {
    super(message);
    this.status = status || 0;
  }
}

function el(tag, attrs, ...children) {
  const n = document.createElement(tag);
  if (attrs) {
    for (const key of Object.keys(attrs)) {
      const v = attrs[key];
      if (v === null || v === undefined || v === false) continue;
      if (key === 'class') n.className = v;
      else if (key === 'text') n.textContent = String(v);
      else if (key === 'dataset') Object.assign(n.dataset, v);
      else if (key === 'value') n.value = v;
      else if (key.startsWith('on') && typeof v === 'function') n.addEventListener(key.slice(2).toLowerCase(), v);
      else if (v === true) n.setAttribute(key, '');
      else n.setAttribute(key, String(v));
    }
  }
  for (const c of children.flat(4)) {
    if (c === null || c === undefined || c === false) continue;
    n.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return n;
}

function svgIcon(name, cls) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', cls || 'ic');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(NS, 'use');
  use.setAttribute('href', '#i-' + name);
  svg.append(use);
  return svg;
}

const NF = new Intl.NumberFormat('ru-RU');
function money(n) {
  const v = Number(n) || 0;
  return NF.format(Math.round(v)) + '\u00A0\u20BD';
}
function signedMoney(n) {
  const v = Number(n) || 0;
  if (v > 0) return '+' + money(v);
  if (v < 0) return '\u2212' + money(-v);
  return money(0);
}
function plural(n, one, few, many) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}
function fmtTime(iso) {
  const d = new Date(iso);
  if (!iso || isNaN(d.getTime())) return '';
  try {
    return d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  } catch (_) {
    return '';
  }
}
function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '—';
  const a = parts[0][0] || '';
  const b = parts.length > 1 ? parts[1][0] || '' : (parts[0][1] || '');
  return (a + b).toUpperCase();
}
function fallbackTag(sku) {
  const head = String(sku || '').split('-')[0];
  return (head || String(sku || '?')).slice(0, 3).toUpperCase();
}
function thumb(sku, name, small) {
  const wrap = el('span', { class: 'thumb' + (small ? ' sm' : '') });
  const img = document.createElement('img');
  img.src = 'items/' + encodeURIComponent(sku) + '.webp';
  img.alt = '';
  img.loading = 'lazy';
  img.decoding = 'async';
  img.addEventListener('error', () => wrap.classList.add('no-img'));
  wrap.append(img, el('span', { class: 'fb', text: fallbackTag(sku), title: name || sku }));
  return wrap;
}

function toast(text, kind) {
  const box = els.toasts;
  if (!box) return;
  const isErr = kind === 'err';
  const node = el('div', { class: 'toast ' + (isErr ? 'err' : 'ok'), role: isErr ? 'alert' : 'status' },
    svgIcon(isErr ? 'alert' : 'check'),
    el('span', { text: String(text) })
  );
  box.append(node);
  while (box.children.length > 4) box.firstElementChild.remove();
  setTimeout(() => {
    node.style.opacity = '0';
    node.style.transition = 'opacity .2s';
    setTimeout(() => node.remove(), 220);
  }, isErr ? 5200 : 3600);
}

/* ---------- параметры org/role ---------- */
function readParams() {
  const p = new URLSearchParams(location.search);
  let o = p.get('org');
  let r = p.get('role');
  if (o !== '0' && o !== '1') { try { o = sessionStorage.getItem('potok.org'); } catch (_) { o = null; } }
  if (!ROLES.includes(r)) { try { r = sessionStorage.getItem('potok.role'); } catch (_) { r = null; } }
  org = o === '1' ? 1 : 0;
  role = ROLES.includes(r) ? r : 'buyer';
  writeParams();
}
function writeParams() {
  try { sessionStorage.setItem('potok.org', String(org)); sessionStorage.setItem('potok.role', role); } catch (_) { /* noop */ }
  try {
    const url = new URL(location.href);
    url.searchParams.set('org', String(org));
    url.searchParams.set('role', role);
    history.replaceState(null, '', url);
  } catch (_) { /* noop */ }
}
function catalogMap() {
  const m = {};
  if (state && Array.isArray(state.catalog)) for (const it of state.catalog) m[it.sku] = it;
  return m;
}
function supplierHidden() {
  return role === 'supplier' && !!state && (state.status === 'draft' || state.status === 'pending');
}
function deficitLines() {
  if (!state) return [];
  const cm = catalogMap();
  return (state.lines || []).filter(ln => { const it = cm[ln.sku]; return it && ln.qty > it.stock; });
}

/* ---------- загрузка и опрос ---------- */
function setOffline(v) {
  if (offline === v) return;
  offline = v;
  if (els.banner) {
    els.banner.hidden = !v;
    els.banner.textContent = v ? 'Не удалось прочитать данные демо из хранилища браузера. Обновите страницу.' : '';
    els.banner.dataset.kind = 'err';
  }
}
function acceptState(s) {
  if (!s || typeof s !== 'object') return false;
  if (Number(s.org) !== org || s.role !== role) return false;
  if (!Array.isArray(s.lines) || !Array.isArray(s.catalog) || !Array.isArray(s.people)) return false;
  if (state && Number(s.rev) < Number(state.rev)) return false;
  if (state && Number(s.rev) === Number(state.rev)) return false;
  state = s;
  setOffline(false);
  renderAll();
  return true;
}
function applyStateForce(s) {
  if (!s || typeof s !== 'object') return;
  if (Number(s.org) !== org || s.role !== role) return;
  if (state && Number(s.rev) < Number(state.rev)) return;
  state = s;
  setOffline(false);
  renderAll();
}
async function fetchNow() {
  try {
    const s = await window.PotokEngine.state(org, role);
    if (Number(s.org) !== org || s.role !== role) return;
    if (state === null) applyStateForce(s); else acceptState(s);
  } catch (_) {
    setOffline(true);
  }
}
async function pollOnce() {
  if (busy || document.hidden) return;
  if (state === null) { await fetchNow(); return; }
  try {
    const s = await window.PotokEngine.state(org, role);
    setOffline(false);
    acceptState(s);
  } catch (_) {
    setOffline(true);
  }
}
function startPolling() {
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = setInterval(pollOnce, 1500);
}
async function silentRefresh() {
  try {
    const s = await window.PotokEngine.state(org, role);
    if (Number(s.org) === org && s.role === role) applyStateForce(s);
  } catch (_) { /* noop */ }
}

/* ---------- действия ---------- */
async function rawAct(action, extra) {
  if (!state) throw new ApiFail(0, 'Данные ещё не загружены');
  const body = Object.assign({ rev: state.rev, action: action }, extra || {});
  const s = await window.PotokEngine.action(org, role, body);
  applyStateForce(s);
  return s;
}
async function runAction(action, extra) {
  if (busy) return { ok: false, busy: true, error: 'Дождитесь завершения текущей операции' };
  busy = true;
  try {
    const s = await rawAct(action, extra);
    return { ok: true, state: s };
  } catch (e) {
    if (e && e.status === 409) await silentRefresh();
    return { ok: false, error: (e && e.message) || 'Не удалось выполнить действие', status: e ? e.status : 0 };
  } finally {
    busy = false;
  }
}
async function actUI(action, extra, opts) {
  const o = opts || {};
  const r = await runAction(action, extra);
  if (r.ok) {
    if (o.ok) toast(typeof o.ok === 'function' ? o.ok(r.state) : o.ok, 'ok');
  } else if (!o.quiet) {
    toast(r.error, 'err');
  }
  return r;
}

/* ---------- смена пространства и роли ---------- */
function showLoading() {
  if (els.loading) els.loading.hidden = false;
  for (const key of ['viewOrder', 'viewCatalog', 'viewTeam']) if (els[key]) els[key].hidden = true;
  renderChrome();
}
function switchRole(next) {
  if (!ROLES.includes(next) || next === role) return;
  role = next;
  writeParams();
  state = null;
  orderRowsDirty = false;
  showLoading();
  fetchNow();
}
function switchOrg(next) {
  const n = next === 1 ? 1 : 0;
  if (n === org) return;
  org = n;
  writeParams();
  state = null;
  orderRowsDirty = false;
  showLoading();
  fetchNow();
}
/* ---------- каркас: шапка, меню, роли ---------- */
function cacheEls() {
  const id = (x) => document.getElementById(x);
  Object.assign(els, {
    sidebar: id('sidebar'), scrim: id('scrim'), menuBtn: id('menuBtn'), sideClose: id('sideClose'),
    orgSelect: id('orgSelect'), nav: id('nav'), navIssues: id('navIssues'), btnReset: id('btnReset'),
    crumbs: id('crumbs'), roles: id('roles'), avatar: id('avatar'), banner: id('banner'), loading: id('loading'),
    viewOrder: id('view-order'), viewCatalog: id('view-catalog'), viewTeam: id('view-team'),
    orderHead: id('orderHead'), orderLayout: id('orderLayout'), orderCard: id('orderCard'),
    summaryCard: id('summaryCard'), historyCard: id('historyCard'), supplierLock: id('supplierLock'),
    catalogHead: id('catalogHead'), catalogCard: id('catalogCard'),
    teamHead: id('teamHead'), teamGrid: id('teamGrid'),
    fileInput: id('fileInput'), dlgReplace: id('dlgReplace'), dlgReplaceAll: id('dlgReplaceAll'), dlgReset: id('dlgReset'),
    toasts: id('toasts')
  });
}

function buildRoles() {
  els.roles.textContent = '';
  for (const r of ROLES) {
    els.roles.append(el('button', {
      class: 'role-btn', type: 'button', 'data-role': r, 'aria-pressed': 'false',
      title: 'Смотреть как: ' + ROLE_LABEL[r],
      onclick: () => switchRole(r)
    }, ROLE_LABEL[r]));
  }
}

function renderChrome() {
  const company = (state && state.company) || ORG_NAMES[org] || '';
  els.orgSelect.value = String(org);
  const pair = document.getElementById('pairDesk');
  const desk = role === 'buyer' ? 'director' : 'buyer';
  pair.hidden = window.PotokEngine.storageMode() === 'memory';
  pair.href = '?org=' + org + '&role=' + desk;
  pair.textContent = (desk === 'director' ? 'Директор' : 'Закупщик') + ' в новой вкладке ↗';
  els.roles.querySelectorAll('.role-btn').forEach(b => {
    b.setAttribute('aria-pressed', String(b.dataset.role === role));
  });
  let who = ROLE_LABEL[role];
  if (role === 'supplier') who = SUPPLIER_NAME;
  else if (state && Array.isArray(state.people)) {
    const p = state.people.find(x => x.role === role);
    if (p && p.name) who = p.name;
  }
  els.avatar.textContent = (who.trim()[0] || '—').toUpperCase();
  els.avatar.title = who;

  els.crumbs.textContent = '';
  els.crumbs.append(
    el('span', { class: 'crumb-extra', text: 'Поток' }),
    el('span', { class: 'sep crumb-extra', text: '/' }),
    el('span', { text: company }),
    el('span', { class: 'sep', text: '/' }),
    el('b', { text: VIEWS[view] || '' })
  );

  els.nav.querySelectorAll('.nav-item').forEach(b => {
    if (b.dataset.view === view) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  const probs = state && !supplierHidden() ? Number(state.issues) || 0 : 0;
  if (probs > 0) {
    els.navIssues.hidden = false;
    els.navIssues.textContent = String(probs);
  } else {
    els.navIssues.hidden = true;
  }
  document.title = (VIEWS[view] || 'Поток') + ' · ' + company + ' — ' + 'Поток';
}

function openDrawer() {
  document.body.classList.add('nav-open');
  els.sidebar.classList.add('open');
  els.scrim.hidden = false;
  els.menuBtn.setAttribute('aria-expanded', 'true');
  const first = els.sidebar.querySelector('.nav-item');
  if (first) first.focus();
}
function closeDrawer() {
  if (!document.body.classList.contains('nav-open')) return;
  document.body.classList.remove('nav-open');
  els.sidebar.classList.remove('open');
  els.scrim.hidden = true;
  els.menuBtn.setAttribute('aria-expanded', 'false');
}
function setView(v) {
  if (!VIEWS[v]) return;
  view = v;
  closeDrawer();
  if (state) renderAll();
  else renderChrome();
}

function renderAll() {
  if (!state) return;
  renderChrome();
  els.loading.hidden = true;
  els.viewOrder.hidden = view !== 'order';
  els.viewCatalog.hidden = view !== 'catalog';
  els.viewTeam.hidden = view !== 'team';
  if (view === 'order') renderOrder();
  else if (view === 'catalog') renderCatalog();
  else renderTeam();
}

/* ---------- экран заказа ---------- */
function statusBadge(status) {
  return el('span', { class: 'badge b-' + status, text: STATUS_LABEL[status] || status });
}

function renderOrderHead() {
  const s = state;
  const hidden = supplierHidden();
  const head = els.orderHead;
  head.textContent = '';
  const title = hidden ? 'Заказ поставщику' : (s.number ? 'Заказ № ' + s.number : 'Заказ поставщику');
  const sub = hidden
    ? 'Состав и сумма скрыты до согласования директором'
    : 'Поставщик: ' + SUPPLIER_NAME + ' · позиций: ' + (s.lines.length);

  const left = el('div', { class: 'head-left' },
    el('div', { class: 'head-title' },
      el('h1', { text: title }),
      statusBadge(s.status)
    ),
    el('p', { class: 'head-sub', text: sub })
  );

  const actions = el('div', { class: 'head-actions' });
  if (role !== 'supplier') {
    if (role === 'buyer' && s.status === 'draft') {
      actions.append(el('button', {
        class: 'btn btn-ghost', type: 'button', title: 'Загрузить заказ из файла Excel (до 1 МБ)',
        onclick: () => els.fileInput.click()
      }, svgIcon('upload'), 'Импорт из Excel'));
    }
    actions.append(el('button', {
      class: 'btn btn-ghost', type: 'button', title: 'Скачать образец таблицы для заполнения',
      onclick: (e) => downloadSample(e.currentTarget)
    }, svgIcon('download'), 'Образец Excel'));
  }
  head.append(left, actions);
}

function buildOrderCard() {
  const card = els.orderCard;
  card.textContent = '';
  const tabs = el('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Фильтр позиций заказа' });
  ordRefs.tabAll = el('button', { class: 'tab', type: 'button', role: 'tab', 'aria-selected': 'true', onclick: () => setOrderTab('all') },
    'Все ', el('span', { class: 'cnt', text: '0' }));
  ordRefs.tabIssues = el('button', { class: 'tab', type: 'button', role: 'tab', 'aria-selected': 'false', onclick: () => setOrderTab('issues') },
    'Требуют замены ', el('span', { class: 'cnt warn', text: '0' }));
  tabs.append(ordRefs.tabAll, ordRefs.tabIssues);

  const search = el('div', { class: 'search' },
    svgIcon('search'),
    el('input', {
      type: 'search', placeholder: 'Поиск по названию или SKU', 'aria-label': 'Поиск по заказу',
      autocomplete: 'off', spellcheck: 'false',
      oninput: (e) => { orderSearch = e.target.value || ''; renderOrderRows(); }
    })
  );
  const tools = el('div', { class: 'tbl-tools' }, tabs, search);

  const thead = el('thead', null, el('tr', null,
    el('th', { text: 'Товар' }),
    el('th', { class: 'r', text: 'Цена' }),
    el('th', { text: 'Кол-во' }),
    el('th', { class: 'r', text: 'Сумма' }),
    el('th', { class: 'r', text: '' })
  ));
  ordRefs.tbody = el('tbody');
  ordRefs.tbody.addEventListener('focusout', () => {
    setTimeout(() => {
      if (orderRowsDirty) {
        orderRowsDirty = false;
        if (state && view === 'order') renderOrderRows();
      }
    }, 0);
  });
  const table = el('table', { class: 'tbl' }, thead, ordRefs.tbody);
  const wrap = el('div', { class: 'tbl-wrap' }, table);
  card.append(tools, wrap);
  orderCardBuilt = true;
}

function setOrderTab(t) {
  orderTab = t === 'issues' ? 'issues' : 'all';
  renderOrderRows();
}
function renderOrder() {
  const hidden = supplierHidden();
  renderOrderHead();
  els.orderLayout.hidden = hidden;
  els.supplierLock.hidden = !hidden;
  if (hidden) { renderSupplierLock(); return; }
  if (!orderCardBuilt) buildOrderCard();
  renderOrderRows();
  renderSummary();
  renderHistory();
}

function renderSupplierLock() {
  const s = state;
  const lock = els.supplierLock;
  lock.textContent = '';
  const pending = s.status === 'pending';
  lock.append(
    el('div', { class: 'lock-ic' }, svgIcon('lock')),
    el('h2', { text: pending ? 'Заказ ещё не согласован' : 'Черновик недоступен поставщику' }),
    el('p', {
      text: pending
        ? 'Директор ещё не согласовал закупку. Как только решение принято, здесь появятся состав, сумма и история заказа.'
        : 'Закупщик ещё готовит заказ. Состав, сумма и история откроются после согласования директором.'
    })
  );
  const acts = el('div', { class: 'step-actions', style: 'margin-top:12px;max-width:280px;width:100%' });
  if (pending) {
    acts.append(el('button', { class: 'btn btn-primary', type: 'button', onclick: () => switchRole('director') }, 'Перейти к директору'));
  } else {
    acts.append(el('button', { class: 'btn btn-primary', type: 'button', onclick: () => switchRole('buyer') }, 'К закупщику'));
  }
  lock.append(acts);
}

function qtyInput(ln, item) {
  const input = el('input', {
    type: 'text', inputmode: 'numeric', value: String(ln.qty),
    'aria-label': 'Количество: ' + item.name, autocomplete: 'off', spellcheck: 'false'
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); input.blur(); }
    if (e.key === 'Escape') { input.value = String(ln.qty); input.blur(); }
  });
  input.addEventListener('change', () => {
    const v = parseInt(String(input.value).trim(), 10);
    if (!Number.isFinite(v) || v < 1) { input.value = String(ln.qty); return; }
    if (v === ln.qty) { input.value = String(ln.qty); return; }
    if (v > 1000000) { input.value = String(ln.qty); toast('Слишком большое количество', 'err'); return; }
    stepQty(input, ln.sku, v);
  });
  return input;
}

async function stepQty(ctl, sku, qty) {
  if (busy) return;
  if (ctl) ctl.disabled = true;
  const r = await actUI('set', { sku: sku, qty: qty }, { quiet: true });
  if (!r.ok) {
    toast(r.error, 'err');
    if (state && view === 'order') renderOrderRows();
  }
}

async function removeLine(btn, sku) {
  if (busy) return;
  if (btn) btn.disabled = true;
  const r = await actUI('set', { sku: sku, qty: 0 }, { quiet: true });
  if (!r.ok) {
    toast(r.error, 'err');
    if (btn && btn.isConnected) btn.disabled = false;
  }
}

function buildOrderRow(ln, cm) {
  const item = cm[ln.sku] || { sku: ln.sku, name: ln.sku, price: 0, unit: '', stock: 0, alt: '' };
  const deficit = ln.qty > item.stock;
  const editable = role === 'buyer' && state.status === 'draft';
  const tr = el('tr', { class: deficit ? 'is-deficit' : '', dataset: { sku: ln.sku } });

  const meta = el('div', { class: 'prod-meta' }, el('span', { class: 'sku', text: ln.sku }));
  if (deficit) meta.append(el('span', { class: 'tag-def', text: 'Дефицит · склад ' + item.stock + ' ' + item.unit }));

  const prod = el('td', { class: 'cell-prod' },
    el('div', { class: 'prod' },
      thumb(ln.sku, item.name),
      el('div', { class: 'prod-txt' },
        el('div', { class: 'prod-name', text: item.name }),
        meta
      )
    )
  );

  const price = el('td', { class: 'cell-price r price-cell' },
    money(item.price), el('small', { text: ' / ' + item.unit }));

  let qty;
  if (editable) {
    const minus = el('button', {
      type: 'button', 'aria-label': 'Уменьшить количество: ' + item.name,
      disabled: ln.qty <= 1,
      onclick: (e) => stepQty(e.currentTarget, ln.sku, ln.qty - 1)
    }, svgIcon('minus'));
    const plus = el('button', {
      type: 'button', 'aria-label': 'Увеличить количество: ' + item.name,
      disabled: ln.qty >= 1000000,
      onclick: (e) => stepQty(e.currentTarget, ln.sku, ln.qty + 1)
    }, svgIcon('plus'));
    qty = el('td', { class: 'cell-qty' }, el('div', { class: 'qty-ctl' }, minus, qtyInput(ln, item), plus));
  } else {
    qty = el('td', { class: 'cell-qty' }, el('span', { class: 'qty-ro', text: ln.qty + ' ' + item.unit }));
  }

  const sum = el('td', { class: 'cell-sum r sum-cell', text: money(item.price * ln.qty) });

  const actWrap = el('div', { class: 'row-actions' });
  if (editable && deficit && item.alt && cm[item.alt]) {
    actWrap.append(el('button', {
      class: 'btn btn-replace', type: 'button', 'aria-label': 'Заменить: ' + item.name,
      onclick: () => openReplaceDialog(ln.sku)
    }, 'Заменить'));
  }
  if (editable) {
    actWrap.append(el('button', {
      class: 'btn btn-icon', type: 'button', title: 'Удалить позицию',
      'aria-label': 'Удалить позицию: ' + item.name,
      onclick: (e) => removeLine(e.currentTarget, ln.sku)
    }, svgIcon('trash')));
  }
  const act = el('td', { class: 'cell-act r' }, actWrap.children.length ? actWrap : null);

  tr.append(prod, price, qty, sum, act);
  return tr;
}

function renderOrderRows() {
  if (!state || !orderCardBuilt) return;
  const ae = document.activeElement;
  if (ae && ae.tagName === 'INPUT' && ordRefs.tbody.contains(ae)) {
    orderRowsDirty = true;
    return;
  }
  orderRowsDirty = false;
  const s = state;
  const cm = catalogMap();
  const defs = deficitLines();
  ordRefs.tabAll.querySelector('.cnt').textContent = String(s.lines.length);
  ordRefs.tabIssues.querySelector('.cnt').textContent = String(defs.length);
  ordRefs.tabAll.setAttribute('aria-selected', String(orderTab === 'all'));
  ordRefs.tabIssues.setAttribute('aria-selected', String(orderTab === 'issues'));

  const q = orderSearch.trim().toLowerCase();
  let list = s.lines;
  if (orderTab === 'issues') list = list.filter(ln => { const it = cm[ln.sku]; return it && ln.qty > it.stock; });
  if (q) list = list.filter(ln => {
    const it = cm[ln.sku];
    return (ln.sku + ' ' + (it ? it.name : '')).toLowerCase().includes(q);
  });

  const tb = ordRefs.tbody;
  tb.textContent = '';
  if (!list.length) {
    let title = 'Заказ пуст';
    let text = 'Добавьте позиции из каталога или загрузите демо-список.';
    if (q) { title = 'Ничего не найдено'; text = 'Проверьте запрос или измените фильтр.'; }
    else if (orderTab === 'issues') { title = 'Дефицитов нет'; text = 'Все позиции есть на складе в нужном объёме.'; }
    tb.append(el('tr', null, el('td', { colspan: '5' },
      el('div', { class: 'tbl-empty' }, el('strong', { text: title }), text))));
    return;
  }
  const frag = document.createDocumentFragment();
  for (const ln of list) frag.append(buildOrderRow(ln, cm));
  tb.append(frag);
}
function nextStep(s, defs) {
  const over = Number(s.total) > Number(s.limit);
  const hasLines = s.lines.length > 0;
  const defWord = (n) => n + ' ' + plural(n, 'позиция', 'позиции', 'позиций');

  if (s.status === 'confirmed') {
    return {
      title: 'Заказ подтверждён',
      hint: 'Номер ' + (s.number || '—') + '. Счёт сформирован по согласованному составу и доступен всем участникам.',
      actions: [{ label: 'Скачать счёт PDF', icon: 'doc', run: downloadInvoice }]
    };
  }
  if (s.status === 'pending') {
    if (role === 'director') {
      return {
        title: 'Нужно решение директора',
        hint: over
          ? 'Сумма ' + money(s.total) + ' выше лимита ' + money(s.limit) + '. Проверьте состав и примите решение.'
          : 'Закупщик отправил заказ на согласование. Проверьте состав и примите решение.',
        note: defs.length ? { text: 'В заказе ' + defWord(defs.length) + ' с дефицитом — можно отклонить на правки.' } : null,
        actions: [
          { label: 'Согласовать', icon: 'check', run: doApprove },
          { label: 'Отклонить', kind: 'danger', icon: 'close', run: doReject }
        ]
      };
    }
    return {
      title: 'Ждём согласования директора',
      hint: 'После решения директора заказ можно передать поставщику «' + SUPPLIER_NAME + '».',
      actions: [
        { label: 'Перейти к директору', icon: 'arrow', run: () => switchRole('director') },
        ...(role === 'buyer' ? [{ label: 'Вернуть на правки', kind: 'ghost', run: doRecall }] : [])
      ]
    };
  }
  if (s.status === 'approved') {
    if (role === 'supplier') {
      return {
        title: 'Подтвердите заказ',
        hint: 'Проверьте состав и количество, затем подтвердите готовность поставки.',
        actions: [{ label: 'Подтвердить заказ', icon: 'check', run: doConfirm }]
      };
    }
    return {
      title: 'Заказ согласован',
      hint: 'Передайте заказ поставщику «' + SUPPLIER_NAME + '» для подтверждения поставки.',
      actions: [
        { label: 'К поставщику', icon: 'arrow', run: () => switchRole('supplier') },
        ...(role === 'buyer' ? [{ label: 'Вернуть на правки', kind: 'ghost', run: doRecall }] : [])
      ]
    };
  }
  if (role === 'buyer') {
    const needFix = defs.length > 0;
    return {
      title: over ? 'Отправка директору' : 'Отправка заказа',
      hint: over
        ? 'Сумма ' + money(s.total) + ' выше лимита ' + money(s.limit) + ' — заказ уйдёт на согласование директору.'
        : 'Сумма в пределах лимита ' + money(s.limit) + ' — заказ согласуется автоматически.',
      note: null,
      actions: [{
        label: 'Отправить заказ', icon: 'check', run: doSubmit,
        disabled: !hasLines || needFix,
        title: !hasLines ? 'Добавьте хотя бы одну позицию' : (needFix ? 'Сначала разберите замены по дефициту' : null)
      }]
    };
  }
  return {
    title: 'Черновик у закупщика',
    hint: 'Состав и количество редактирует закупщик. Затем заказ уйдёт на согласование.',
    actions: [{ label: 'К закупщику', icon: 'arrow', run: () => switchRole('buyer') }]
  };
}

function renderSummary() {
  const s = state;
  const card = els.summaryCard;
  card.textContent = '';
  card.hidden = false;
  const defs = deficitLines();
  const total = Number(s.total) || 0;
  const limit = Number(s.limit) || 0;
  const over = total > limit;
  const pct = limit > 0 ? Math.max(0, Math.min(100, Math.round((total / limit) * 100))) : 0;

  const main = el('div', { class: 'sum-main' },
    el('div', { class: 'sum-label', text: 'Сумма заказа' }),
    el('div', { class: 'sum-total num', text: money(total) }),
    el('div', { class: 'sum-sub', text: 'Позиций: ' + s.lines.length })
  );
  const limitBlock = el('div', { class: 'limit' + (over ? ' over' : '') },
    el('div', {
      class: 'limit-bar', role: 'progressbar', 'aria-label': 'Использование лимита',
      'aria-valuemin': '0', 'aria-valuemax': String(limit), 'aria-valuenow': String(Math.min(total, limit))
    }, el('div', { class: 'limit-fill', style: 'width:' + pct + '%' })),
    el('div', { class: 'limit-meta' },
      el('span', { text: 'Лимит ' + money(limit) }),
      el('b', { text: over ? 'превышение ' + money(total - limit) : 'запас ' + money(limit - total) })
    )
  );
  const side = el('div', { class: 'sum-side' }, limitBlock);

  card.append(main, side);

  if (defs.length) {
    card.append(el('div', { class: 'issues-box' },
      el('div', { class: 'ib-top' }, svgIcon('alert'),
        defs.length + ' ' + plural(defs.length, 'позиция', 'позиции', 'позиций') + ' с дефицитом'),
      el('button', { class: 'btn', type: 'button', onclick: () => openReplaceAllDialog() },
        svgIcon('swap'), 'Разобрать замены')
    ));
  }

  const step = nextStep(s, defs);
  const stepBox = el('div', { class: 'step' },
    el('div', { class: 'step-label', text: 'Следующий шаг' }),
    el('div', { class: 'step-title', text: step.title }),
    el('p', { class: 'step-hint', text: step.hint })
  );
  if (step.note) stepBox.append(el('p', { class: 'step-note' + (step.note.ok ? ' ok' : ''), text: step.note.text }));
  const acts = el('div', { class: 'step-actions' });
  for (const a of step.actions) {
    const cls = a.kind === 'ghost' ? 'btn-ghost' : a.kind === 'danger' ? 'btn-danger' : 'btn-primary';
    const b = el('button', {
      class: 'btn ' + cls + ' btn-block', type: 'button',
      title: a.title || null, disabled: !!a.disabled
    }, a.icon ? svgIcon(a.icon) : null, a.label);
    b.addEventListener('click', () => {
      if (busy) return;
      a.run(b);
    });
    acts.append(b);
  }
  stepBox.append(acts);
  card.append(stepBox);
}

function renderHistory() {
  const s = state;
  const card = els.historyCard;
  card.textContent = '';
  card.hidden = false;
  const list = Array.isArray(s.history) ? s.history.slice().reverse() : [];
  const head = el('div', { class: 'hist-title' },
    'История',
    el('span', { text: list.length ? list.length + ' ' + plural(list.length, 'событие', 'события', 'событий') : '' })
  );
  const ul = el('ul', { class: 'hist-list' });
  if (!list.length) {
    ul.append(el('li', { class: 'muted-note', text: 'Событий пока нет.' }));
  } else {
    for (const h of list) {
      ul.append(el('li', { class: 'hist-item' },
        el('div', { class: 'hist-text', text: h.text || '' }),
        el('div', { class: 'hist-time', text: fmtTime(h.time) })
      ));
    }
  }
  card.append(head, ul);
}
/* ---------- действия процесса ---------- */
async function withBtn(btn, fn) {
  if (busy) return;
  if (btn) btn.disabled = true;
  try { await fn(); } finally { if (btn && btn.isConnected) btn.disabled = false; }
}
function doSubmit(btn) {
  return withBtn(btn, () => actUI('submit', {}, {
    ok: (s) => s.status === 'pending'
      ? 'Отправлено на согласование директору'
      : 'Заказ согласован автоматически — сумма в пределах лимита'
  }));
}
function doRecall(btn) {
  return withBtn(btn, () => actUI('recall', {}, { ok: 'Заказ возвращён в черновик' }));
}
function doApprove(btn) {
  return withBtn(btn, () => actUI('approve', {}, { ok: 'Заказ согласован' }));
}
function doReject(btn) {
  return withBtn(btn, () => actUI('reject', {}, { ok: 'Заказ отклонён и вернулся в черновик' }));
}
function doConfirm(btn) {
  return withBtn(btn, () => actUI('confirm', {}, {
    ok: (s) => 'Заказ подтверждён: ' + (s.number || '')
  }));
}

/* ---------- скачивание и импорт ---------- */
function saveBlob(blob, filename) {
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 4000);
}
function downloadSample(btn) {
  try {
    const a = document.createElement('a');
    a.href = '../sample.xlsx';
    a.download = 'obrazec-zakaza.xlsx';
    a.rel = 'noopener';
    document.body.append(a);
    a.click();
    a.remove();
  } catch (e) {
    toast('Не удалось скачать образец', 'err');
  }
}
async function downloadInvoice(btn) {
  if (btn) btn.disabled = true;
  try {
    const blob = await window.PotokEngine.invoice(org, role);
    const num = (state && state.number) || 'zakaz';
    const safe = String(num).replace(/ЗК/g, 'ZK').replace(/[^A-Za-z0-9_-]/g, '');
    saveBlob(blob, 'schet-' + (safe || 'zakaz') + '.pdf');
  } catch (e) {
    toast((e && e.message) || 'Не удалось скачать файл', 'err');
  } finally {
    if (btn && btn.isConnected) btn.disabled = false;
  }
}

async function onFilePicked() {
  const f = els.fileInput.files && els.fileInput.files[0];
  els.fileInput.value = '';
  if (!f) return;
  if (!state || role !== 'buyer' || state.status !== 'draft') {
    toast('Импорт доступен закупщику в черновике', 'err');
    return;
  }
  if (f.size > MAX_FILE) {
    toast('Файл больше 1 МБ — уменьшите его и повторите', 'err');
    return;
  }
  if (busy) {
    toast('Дождитесь завершения текущей операции', 'err');
    return;
  }
  busy = true;
  try {
    const s = await window.PotokEngine.upload(org, role, state.rev, f);
    applyStateForce(s);
    toast('Импортировано позиций: ' + (s.lines ? s.lines.length : 0), 'ok');
  } catch (e) {
    if (e && e.status === 409) await silentRefresh();
    toast((e && e.message) || 'Не удалось загрузить файл', 'err');
  } finally {
    busy = false;
  }
}

/* ---------- диалоги ---------- */
function openDlg(dlg) {
  if (dlg.open) dlg.close();
  if (typeof dlg.showModal === 'function') dlg.showModal();
  else dlg.setAttribute('open', '');
  const x = dlg.querySelector('.dlg-x');
  if (x) x.focus();
}
function dlgShell(dlg, titleId, title, bodyNodes, footNodes) {
  dlg.textContent = '';
  const head = el('div', { class: 'dlg-head' },
    el('h2', { id: titleId, text: title }),
    el('button', { class: 'dlg-x', type: 'button', 'aria-label': 'Закрыть окно', onclick: () => dlg.close() }, svgIcon('close'))
  );
  const body = el('div', { class: 'dlg-body' });
  for (const n of bodyNodes) if (n) body.append(n);
  const foot = el('div', { class: 'dlg-foot' });
  for (const n of footNodes) if (n) foot.append(n);
  dlg.append(el('div', { class: 'dlg-form' }, head, body, foot));
}
function replacementLockNote() {
  if (role !== 'buyer') return 'Замены выполняет закупщик в черновике заказа.';
  if (state && state.status !== 'draft') return 'Заказ уже отправлен. Верните его на правки — после этого замены станут доступны.';
  return 'Замены доступны закупщику в черновике.';
}
function swapBlock(caption, item, qty, isAlt) {
  return el('div', { class: 'swap-block' + (isAlt ? ' alt' : '') },
    el('div', { class: 'swap-cap', text: caption }),
    el('div', { class: 'swap-prod' },
      thumb(item.sku, item.name, true),
      el('div', { class: 'prod-txt' },
        el('div', { class: 'prod-name', text: item.name }),
        el('div', { class: 'prod-meta' }, el('span', { class: 'sku', text: item.sku }))
      )
    ),
    el('div', { class: 'swap-nums' },
      el('span', null, 'Количество'), el('b', null, qty + ' ' + item.unit),
      el('span', null, 'Цена'), el('b', null, money(item.price) + ' / ' + item.unit),
      el('span', null, 'Сумма'), el('b', null, money(item.price * qty))
    )
  );
}

function openReplaceDialog(sku) {
  if (!state) return;
  const cm = catalogMap();
  const ln = state.lines.find(l => l.sku === sku);
  const item = cm[sku];
  if (!ln || !item) { toast('Позиция уже изменилась — данные обновлены', 'err'); return; }
  const alt = item.alt ? cm[item.alt] : null;
  const editable = role === 'buyer' && state.status === 'draft';
  const dlg = els.dlgReplace;
  const body = [];
  const foot = [];
  const errBox = el('div', { class: 'dlg-err', hidden: true });

  if (!alt || alt.sku === sku) {
    body.push(el('p', { class: 'dlg-note', text: 'Для этой позиции альтернатива не подобрана. Добавьте подходящий товар из каталога или измените количество.' }));
    foot.push(el('button', { class: 'btn btn-ghost', type: 'button', onclick: () => dlg.close() }, 'Понятно'));
  } else {
    const oldSum = item.price * ln.qty;
    const newSum = alt.price * ln.qty;
    const delta = newSum - oldSum;
    body.push(
      swapBlock('Сейчас в заказе', item, ln.qty, false),
      swapBlock('Альтернатива', alt, ln.qty, true),
      el('div', { class: 'delta-row ' + (delta > 0 ? 'up' : delta < 0 ? 'down' : '') },
        el('span', { text: 'Стоимость: ' + money(oldSum) + ' → ' + money(newSum) }),
        el('b', { text: signedMoney(delta) })
      )
    );
    if (ln.qty > alt.stock) {
      body.push(el('p', { class: 'warn-line', text: 'На складе ' + alt.stock + ' ' + alt.unit + ' из нужных ' + ln.qty + ' ' + alt.unit + ' — остаток меньше объёма заказа.' }));
    }
    body.push(errBox);
    if (editable) {
      const okBtn = el('button', { class: 'btn btn-primary', type: 'button' }, svgIcon('swap'), 'Заменить');
      okBtn.addEventListener('click', () => confirmReplace(dlg, okBtn, errBox, sku, alt.name));
      foot.push(el('button', { class: 'btn btn-ghost', type: 'button', onclick: () => dlg.close() }, 'Отмена'), okBtn);
    } else {
      body.push(el('p', { class: 'perm-note', text: replacementLockNote() }));
      foot.push(el('button', { class: 'btn btn-ghost', type: 'button', onclick: () => dlg.close() }, 'Понятно'));
    }
  }
  dlgShell(dlg, 'dlgReplaceTitle', 'Замена позиции', body, foot);
  openDlg(dlg);
}

async function confirmReplace(dlg, btn, errBox, sku, altName) {
  if (busy) return;
  btn.disabled = true;
  errBox.hidden = true;
  const r = await runAction('replace', { sku: sku });
  if (r.ok) {
    dlg.close();
    toast('Заменено на «' + altName + '»', 'ok');
  } else {
    if (btn.isConnected) btn.disabled = false;
    if (r.error) {
      errBox.textContent = r.error;
      errBox.hidden = false;
    }
  }
}
function openReplaceAllDialog() {
  if (!state) return;
  const cm = catalogMap();
  const dlg = els.dlgReplaceAll;
  const defs = deficitLines();
  const pairs = defs.map(ln => {
    const it = cm[ln.sku];
    const alt = it && it.alt ? cm[it.alt] : null;
    const validAlt = alt && alt.sku !== it.sku ? alt : null;
    const oldSum = it.price * ln.qty;
    const newSum = validAlt ? validAlt.price * ln.qty : null;
    return { ln: ln, it: it, alt: validAlt, oldSum: oldSum, newSum: newSum, delta: validAlt ? newSum - oldSum : null };
  });
  const editable = role === 'buyer' && state.status === 'draft';
  const doable = pairs.filter(p => p.alt);
  const body = [];
  const foot = [];

  if (!pairs.length) {
    body.push(el('p', { class: 'dlg-note', text: 'Дефицитных позиций нет — весь объём есть на складе.' }));
    foot.push(el('button', { class: 'btn btn-primary', type: 'button', onclick: () => dlg.close() }, 'Понятно'));
    dlgShell(dlg, 'dlgAllTitle', 'Замены по дефициту', body, foot);
    openDlg(dlg);
    return;
  }

  const errBox = el('div', { class: 'dlg-err', hidden: true });
  body.push(el('p', {
    class: 'dlg-note',
    text: 'Подобраны аналоги для ' + pairs.length + ' ' + plural(pairs.length, 'позиции', 'позиций', 'позиций') + '. Замена проводится по всему объёму позиции.'
  }));

  const ul = el('ul', { class: 'all-list' });
  let totalDelta = 0;
  for (const p of pairs) {
    if (p.alt) totalDelta += p.delta;
    const left = el('div', null,
      el('div', { class: 'all-pair' },
        el('span', { class: 'old', text: p.it.name }),
        el('span', { class: 'arr', text: '→' }),
        el('span', { class: 'new', text: p.alt ? p.alt.name : 'Альтернатива не подобрана' })
      ),
      el('div', { class: 'all-sub', text: p.ln.sku + (p.alt ? ' → ' + p.alt.sku : '') + ' · ' + p.ln.qty + ' ' + p.it.unit })
    );
    const right = p.alt
      ? el('div', null,
          el('div', { class: 'all-delta ' + (p.delta > 0 ? 'up' : p.delta < 0 ? 'down' : ''), text: signedMoney(p.delta) }),
          el('div', { class: 'all-sub', text: money(p.oldSum) + ' → ' + money(p.newSum) })
        )
      : el('div', { class: 'all-delta', text: '—' });
    ul.append(el('li', { class: 'all-item' }, left, right));
  }
  body.push(ul);

  const oldTotal = Number(state.total) || 0;
  const newTotal = oldTotal + totalDelta;
  body.push(el('div', { class: 'all-total' },
    el('span', { text: 'Итог заказа: ' + money(oldTotal) + ' → ' + money(newTotal) }),
    el('b', { class: totalDelta > 0 ? 'up' : totalDelta < 0 ? 'down' : '', text: signedMoney(totalDelta) })
  ));
  if (doable.length < pairs.length) {
    body.push(el('p', { class: 'warn-line', text: 'Для части позиций альтернатива не подобрана — их нужно обработать вручную.' }));
  }
  body.push(errBox);

  if (editable && doable.length) {
    const allBtn = el('button', { class: 'btn btn-primary', type: 'button' }, svgIcon('swap'),
      doable.length === 1 ? 'Заменить позицию' : 'Заменить все (' + doable.length + ')');
    allBtn.addEventListener('click', () => runReplaceAll(dlg, allBtn, errBox, doable));
    foot.push(el('button', { class: 'btn btn-ghost', type: 'button', onclick: () => dlg.close() }, 'Отмена'), allBtn);
  } else {
    if (!editable) body.push(el('p', { class: 'perm-note', text: replacementLockNote() }));
    if (editable && !doable.length) body.push(el('p', { class: 'warn-line', text: 'Ни для одной позиции альтернатива не подобрана.' }));
    foot.push(el('button', { class: 'btn btn-primary', type: 'button', onclick: () => dlg.close() }, 'Понятно'));
  }

  dlgShell(dlg, 'dlgAllTitle', 'Замены по дефициту', body, foot);
  openDlg(dlg);
}

async function runReplaceAll(dlg, btn, errBox, pairs) {
  if (busy) return;
  busy = true;
  btn.disabled = true;
  errBox.hidden = true;
  const total = pairs.length;
  let done = 0;
  let err = '';
  try {
    for (let i = 0; i < pairs.length; i++) {
      const p = pairs[i];
      btn.textContent = 'Заменяем ' + (i + 1) + ' из ' + total + '…';
      try {
        await rawAct('replace', { sku: p.ln.sku });
        done++;
      } catch (e) {
        err = (e && e.message) || 'Не удалось выполнить замену';
        if (e && e.status === 409) await silentRefresh();
        break;
      }
    }
  } finally {
    busy = false;
  }
  dlg.close();
  if (err) toast(err + (done ? ' (заменено: ' + done + ')' : ''), 'err');
  else toast('Заменено позиций: ' + done, 'ok');
}

function openResetDialog() {
  closeDrawer();
  const company = (state && state.company) || ORG_NAMES[org];
  const dlg = els.dlgReset;
  const errBox = el('div', { class: 'dlg-err', hidden: true });
  const body = [
    el('p', {
      class: 'dlg-note',
      text: 'Пространство «' + company + '» вернётся к стартовому заказу из 40 позиций, тарифу «Старт» и исходной команде. Второе пространство не изменится, история сохранится.'
    }),
    errBox
  ];
  const okBtn = el('button', { class: 'btn btn-danger', type: 'button' }, svgIcon('reset'), 'Сбросить');
  okBtn.addEventListener('click', async () => {
    if (busy) return;
    okBtn.disabled = true;
    errBox.hidden = true;
    const r = await runAction('reset');
    if (r.ok) {
      dlg.close();
      toast('Демо сброшено', 'ok');
    } else {
      if (okBtn.isConnected) okBtn.disabled = false;
      errBox.textContent = r.error || 'Не удалось сбросить';
      errBox.hidden = false;
    }
  });
  dlgShell(dlg, 'dlgResetTitle', 'Сбросить демо?', body, [
    el('button', { class: 'btn btn-ghost', type: 'button', onclick: () => dlg.close() }, 'Отмена'),
    okBtn
  ]);
  openDlg(dlg);
}
/* ---------- каталог ---------- */
function renderCatalogHead() {
  const s = state;
  const head = els.catalogHead;
  head.textContent = '';
  const left = el('div', { class: 'head-left' },
    el('div', { class: 'head-title' }, el('h1', { text: 'Каталог' })),
    el('p', { class: 'head-sub', text: 'Цены и остатки пространства «' + (s.company || '') + '» · ' + s.catalog.length + ' ' + plural(s.catalog.length, 'позиция', 'позиции', 'позиций') })
  );
  const actions = el('div', { class: 'head-actions' },
    el('button', { class: 'btn btn-ghost', type: 'button', onclick: () => setView('order') }, svgIcon('order'), 'Открыть заказ')
  );
  head.append(left, actions);
}

function buildCatalogCard() {
  const card = els.catalogCard;
  card.textContent = '';
  catRefs.note = el('span', { class: 'muted-note' });
  const search = el('div', { class: 'search' },
    svgIcon('search'),
    el('input', {
      type: 'search', placeholder: 'Поиск по каталогу', 'aria-label': 'Поиск по каталогу',
      autocomplete: 'off', spellcheck: 'false',
      oninput: (e) => { catalogSearch = e.target.value || ''; renderCatalogRows(); }
    })
  );
  const tools = el('div', { class: 'tbl-tools' }, catRefs.note, search);
  const thead = el('thead', null, el('tr', null,
    el('th', { text: 'Товар' }),
    el('th', { class: 'r', text: 'Цена' }),
    el('th', { class: 'r', text: 'Остаток' }),
    el('th', { class: 'r', text: 'В заказе' }),
    el('th', { class: 'r', text: '' })
  ));
  catRefs.tbody = el('tbody');
  catRefs.tbody.addEventListener('focusout', () => {
    setTimeout(() => {
      if (catalogRowsDirty) {
        catalogRowsDirty = false;
        if (state && view === 'catalog') renderCatalogRows();
      }
    }, 0);
  });
  card.append(tools, el('div', { class: 'tbl-wrap' }, el('table', { class: 'tbl' }, thead, catRefs.tbody)));
  catalogCardBuilt = true;
}

function renderCatalog() {
  renderCatalogHead();
  if (!catalogCardBuilt) buildCatalogCard();
  renderCatalogRows();
}

function renderCatalogRows() {
  if (!state || !catalogCardBuilt) return;
  const ae = document.activeElement;
  if (ae && ae.tagName === 'INPUT' && catRefs.tbody.contains(ae)) {
    catalogRowsDirty = true;
    return;
  }
  catalogRowsDirty = false;
  const s = state;
  const editable = role === 'buyer' && s.status === 'draft';
  catRefs.note.textContent = editable
    ? 'В заказе позиций: ' + s.lines.length + ' · добавьте нужные в один клик'
    : 'Добавление доступно закупщику в черновике';

  const q = catalogSearch.trim().toLowerCase();
  const list = s.catalog.filter(it => !q || (it.sku + ' ' + it.name).toLowerCase().includes(q));
  const tb = catRefs.tbody;
  tb.textContent = '';
  if (!list.length) {
    tb.append(el('tr', null, el('td', { colspan: '5' },
      el('div', { class: 'tbl-empty' }, el('strong', { text: 'Ничего не найдено' }), 'Проверьте запрос или измените поиск.'))));
    return;
  }
  const inOrder = {};
  for (const ln of s.lines) inOrder[ln.sku] = ln.qty;
  const frag = document.createDocumentFragment();
  for (const it of list) {
    const have = inOrder[it.sku] || 0;
    const tr = el('tr', { dataset: { sku: it.sku } });
    const meta = el('div', { class: 'prod-meta' }, el('span', { class: 'sku', text: it.sku }));
    if (it.stock === 0) meta.append(el('span', { class: 'tag-def', text: 'Нет на складе' }));
    tr.append(el('td', { class: 'cell-prod' },
      el('div', { class: 'prod' },
        thumb(it.sku, it.name),
        el('div', { class: 'prod-txt' },
          el('div', { class: 'prod-name', text: it.name }),
          meta
        )
      )
    ));
    tr.append(el('td', { class: 'cell-price r price-cell' }, money(it.price), el('small', { text: ' / ' + it.unit })));
    tr.append(el('td', { class: 'cell-stock r stock' + (it.stock === 0 ? ' zero' : ''), text: it.stock + ' ' + it.unit }));
    tr.append(el('td', { class: 'cell-have r' }, have > 0
      ? el('span', { class: 'in-order', text: have + ' ' + it.unit })
      : el('span', { class: 'muted-note', text: '—' })));
    const actTd = el('td', { class: 'cell-act r' });
    if (editable) {
      const input = el('input', {
        type: 'text', inputmode: 'numeric', 'aria-label': 'Количество для добавления: ' + it.name,
        value: catalogQty.has(it.sku) ? catalogQty.get(it.sku) : '1', autocomplete: 'off'
      });
      input.addEventListener('input', () => { catalogQty.set(it.sku, input.value); });
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addFromCatalog(addBtn, it.sku, input, it.name); } });
      const addBtn = el('button', { class: 'btn btn-sm btn-dark', type: 'button' }, svgIcon('plus'), 'Добавить');
      addBtn.addEventListener('click', () => addFromCatalog(addBtn, it.sku, input, it.name));
      actTd.append(el('div', { class: 'add-ctl' }, input, addBtn));
    }
    tr.append(actTd);
    frag.append(tr);
  }
  tb.append(frag);
}

async function addFromCatalog(btn, sku, input, itemName) {
  if (busy) return;
  if (!state || role !== 'buyer' || state.status !== 'draft') {
    toast('Добавлять позиции может закупщик в черновике', 'err');
    return;
  }
  let add = parseInt(String(input.value).trim(), 10);
  if (!Number.isFinite(add) || add < 1) add = 1;
  if (add > 1000000) { toast('Слишком большое количество', 'err'); return; }
  const cur = state.lines.find(l => l.sku === sku);
  const next = (cur ? cur.qty : 0) + add;
  if (next > 1000000) { toast('Слишком большое количество', 'err'); return; }
  if (btn) btn.disabled = true;
  const r = await actUI('set', { sku: sku, qty: next }, { quiet: true });
  if (r.ok) {
    catalogQty.delete(sku);
    toast('Добавлено: ' + itemName + ' × ' + add, 'ok');
  } else {
    toast(r.error, 'err');
    if (btn && btn.isConnected) btn.disabled = false;
  }
}
/* ---------- команда и тариф ---------- */
function renderTeamHead() {
  const s = state;
  const cap = PLAN_CAP[s.plan] || 4;
  const head = els.teamHead;
  head.textContent = '';
  head.append(
    el('div', { class: 'head-left' },
      el('div', { class: 'head-title' }, el('h1', { text: 'Команда и тариф' })),
      el('p', { class: 'head-sub', text: 'Пространство «' + (s.company || '') + '» · тариф ' + s.plan + ' · ' + (s.people || []).length + ' из ' + cap + ' сотрудников' })
    )
  );
}

function renderTeam() {
  if (!state) return;
  renderTeamHead();
  const ae = document.activeElement;
  if (ae && els.teamGrid.contains(ae) && (ae.tagName === 'INPUT' || ae.tagName === 'SELECT')) {
    teamDirty = true;
    return;
  }
  teamDirty = false;
  const s = state;
  const people = s.people || [];
  const cap = PLAN_CAP[s.plan] || 4;
  const canAdmin = role === 'admin';
  const grid = els.teamGrid;
  grid.textContent = '';

  /* тариф */
  const plans = el('div', { class: 'plans' });
  for (const p of PLAN_LIST) {
    const isCur = s.plan === p;
    const card = el('div', { class: 'plan' + (isCur ? ' current' : '') },
      el('div', { class: 'plan-name', text: p }),
      el('div', { class: 'plan-cap', text: 'до ' + PLAN_CAP[p] + ' сотрудников' })
    );
    if (isCur) {
      card.append(el('span', { class: 'plan-tag', text: 'Текущий' }));
    } else {
      const b = el('button', {
        class: 'btn btn-ghost btn-sm', type: 'button', disabled: !canAdmin,
        title: canAdmin ? 'Сменить тариф' : 'Доступно администратору'
      }, 'Перейти на «' + p + '»');
      b.addEventListener('click', () => withBtn(b, () => actUI('plan', { plan: p }, { ok: 'Тариф изменён: ' + p })));
      card.append(b);
    }
    plans.append(card);
  }
  const planPanel = el('section', { class: 'card panel' },
    el('div', { class: 'panel-title' }, el('h2', { text: 'Тариф' }), el('span', { class: 'meta', text: 'Сотрудников: ' + people.length + ' из ' + cap })),
    plans,
    el('div', { class: 'limit-row' }, el('span', { text: 'Лимит закупки без согласования' }), el('b', { text: money(s.limit) }))
  );

  /* сотрудники */
  const ul = el('ul', { class: 'people' });
  for (const p of people) {
    ul.append(el('li', { class: 'person' },
      el('span', { class: 'pav', text: initials(p.name), 'aria-hidden': 'true' }),
      el('span', { class: 'person-name', text: p.name }),
      el('span', { class: 'person-role', text: ROLE_LABEL[p.role] || p.role })
    ));
  }
  const peoplePanel = el('section', { class: 'card panel' },
    el('div', { class: 'panel-title' }, el('h2', { text: 'Сотрудники' }), el('span', { class: 'meta', text: people.length + ' из ' + cap })),
    ul
  );

  /* приглашение */
  const invitePanel = el('section', { class: 'card panel' });
  invitePanel.append(el('div', { class: 'panel-title' }, el('h2', { text: 'Пригласить сотрудника' })));
  if (canAdmin) {
    const nameIn = el('input', {
      class: 'field', id: 'inviteName', type: 'text', maxlength: '60', placeholder: 'Например, Мария Соколова',
      autocomplete: 'off', value: teamDraft.name
    });
    nameIn.addEventListener('input', () => { teamDraft.name = nameIn.value; });
    const roleSel = el('select', { class: 'field', id: 'inviteRole' });
    for (const r of ROLES) roleSel.append(el('option', { value: r, text: ROLE_LABEL[r] }));
    roleSel.value = ROLES.includes(teamDraft.role) ? teamDraft.role : 'buyer';
    roleSel.addEventListener('change', () => { teamDraft.role = roleSel.value; });
    const sub = el('button', { class: 'btn btn-dark', type: 'submit' }, svgIcon('plus'), 'Пригласить');
    const form = el('form', { class: 'invite-form', novalidate: true },
      el('div', { class: 'form-row' }, el('label', { for: 'inviteName', text: 'Имя сотрудника' }), nameIn),
      el('div', { class: 'form-row' }, el('label', { for: 'inviteRole', text: 'Роль' }), roleSel),
      sub
    );
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (busy) return;
      const name = nameIn.value.trim();
      if (!name) { toast('Укажите имя сотрудника', 'err'); nameIn.focus(); return; }
      sub.disabled = true;
      const r = await actUI('invite', { name: name, role: roleSel.value }, { ok: 'Сотрудник добавлен в команду' });
      if (r.ok) {
        teamDraft = { name: '', role: teamDraft.role };
        if (state && view === 'team') { teamDirty = false; renderTeam(); }
      } else if (sub.isConnected) {
        sub.disabled = false;
      }
    });
    invitePanel.append(
      form,
      el('p', { class: 'muted-note', style: 'margin:10px 0 0', text: 'Сотрудник появится в списке сразу. Письмо не отправляется — это демо.' })
    );
  } else {
    const go = el('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => switchRole('admin') }, svgIcon('arrow'), 'Перейти к администратору');
    invitePanel.append(
      el('p', { class: 'perm-note', text: 'Приглашать сотрудников и менять тариф может администратор пространства.' }),
      go
    );
  }

  grid.append(
    el('div', { class: 'team-col' }, planPanel),
    el('div', { class: 'team-col' }, peoplePanel, invitePanel)
  );
}

/* ---------- запуск ---------- */
function bindEvents() {
  els.menuBtn.addEventListener('click', openDrawer);
  els.sideClose.addEventListener('click', closeDrawer);
  els.scrim.addEventListener('click', closeDrawer);
  els.nav.querySelectorAll('.nav-item').forEach(b => {
    b.addEventListener('click', () => setView(b.dataset.view));
  });
  els.orgSelect.addEventListener('change', () => switchOrg(parseInt(els.orgSelect.value, 10)));
  els.btnReset.addEventListener('click', openResetDialog);
  els.fileInput.addEventListener('change', onFilePicked);
  for (const d of [els.dlgReplace, els.dlgReplaceAll, els.dlgReset]) {
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  }
  els.teamGrid.addEventListener('focusout', () => {
    setTimeout(() => {
      if (teamDirty && state && view === 'team') {
        teamDirty = false;
        renderTeam();
      }
    }, 0);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('nav-open')) closeDrawer();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) pollOnce();
  });
  window.addEventListener('storage', (e) => {
    if (e.key === window.PotokEngine.KEY) pollOnce();
  });
  window.addEventListener('popstate', () => {
    const prevOrg = org;
    const prevRole = role;
    readParams();
    if (org !== prevOrg || role !== prevRole) {
      state = null;
      showLoading();
      fetchNow();
    }
  });
}

function init() {
  cacheEls();
  readParams();
  buildRoles();
  bindEvents();
  if (window.PotokEngine.storageMode() === 'memory') {
    const note = document.getElementById('demoStorageNote');
    if (note) {
      note.textContent = 'Хранилище браузера недоступно: данные сохранятся только до перезагрузки страницы.';
      note.hidden = false;
    }
  }
  showLoading();
  startPolling();
  fetchNow();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
