/* Орбита · автономный демо-движок в браузере.
   Переносит контракт ai-os/brain.py и ai-os/server.py в чистый JS:
   анализатор по правилам, план поручений, команды и действия состояния.
   Никаких сетевых запросов, ключей и внешних моделей.
   Состояние: localStorage 'cases.orbita.v1' с запасным хранилищем в памяти. */
(function (root) {
  'use strict';

  var STORAGE_KEY = 'cases.orbita.v1';
  var MODE_FALLBACK = 'Демо · разбор по правилам';
  var OWNERS_PLAN = ['Анна', 'Илья', 'Директор'];
  var TIME_RE = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

  var RULE_R4 = 'Р4, пункт 2. Типовые секции при наличии отгружаем в течение пяти рабочих дней после оплаты. Дату монтажа подтверждает инженер после замера.';
  var AD_A17 = 'Паллетные стеллажи. Монтаж за 5 дней.';
  var AD_B08 = 'Складские стеллажи. Отгрузка типовых секций за 5 дней.';
  var DRAFT_SALES = 'Добрый день! В объявлении мы неверно указали срок. Пять рабочих дней относятся к отгрузке типовых секций при наличии после оплаты. Дату монтажа инженер подтвердит после замера. Подскажите адрес склада и когда можно провести замер? Проверю, успеем ли к четвергу.';
  var DRAFT_MARKETING = 'Стеллажи для склада. Отгрузка типовых секций при наличии в течение 5 рабочих дней после оплаты. Срок монтажа определим после замера.';
  var HELP_TEXT = 'Команды: «Проверь новые заявки» — анализ; «Подготовь поручения» — план; «По первой поставь Анне задачу до 13:00»; «Правку рекламы отправь Илье на проверку»; «Передай A17 Илье до 15:00»; «Исключи C-02»; «Всё исправили?»; «Что просрочено?»; «Какая сумма?»; «Черновики»; «А если скидку дать?». Режим: Демо · разбор по правилам, без внешней модели.';

  var DEAL_ROWS = [
    ['C-01', 'ООО «Вектор-Склад»', 'A17', 'открыта', 900000, 'В четверг заезжает товар. У вас в рекламе монтаж за пять дней. Если сегодня согласуем, к четвергу склад будет готов?', 'Анна', '11:00'],
    ['C-02', 'ООО «Северторг»', 'A17', 'открыта', 450000, 'Нам важно, чтобы за обещанные пять дней уже всё стояло на складе.', 'Директор', ''],
    ['C-03', 'ООО «ТрансЛогистик»', 'A17', 'проиграна', 600000, 'Рассчитывали на установку за пять дней, как в объявлении.', 'Анна', ''],
    ['C-04', 'ООО «ПромБаза»', 'A17', 'открыта', 300000, 'Заберём со склада сами. За пять дней отгрузите?', 'Анна', '15:00'],
    ['C-05', 'ООО «МегаСтрой»', 'A17', 'открыта', 250000, 'Пока только сравниваем цены.', 'Анна', '16:00'],
    ['C-06', 'ООО «Альфа-Ритейл»', 'A17', 'открыта', 200000, 'Монтаж за пять дней нам не нужен, помещение сдаётся в мае.', 'Анна', '17:00'],
    ['C-07', 'ООО «СтройМаркет»', 'B08', 'открыта', 700000, 'Пришлите размеры секции.', 'Анна', '15:00'],
    ['C-08', 'ООО «Логистик Плюс»', 'B08', 'открыта', 320000, 'Доставка за пять дней возможна?', 'Анна', '16:00'],
    ['C-09', 'ООО «Регион-Снаб»', 'B08', 'выиграна', 400000, 'Оплатили, ждём документы.', 'Анна', ''],
    ['C-10', 'ООО «Гарант-Склад»', 'B08', 'открыта', 510000, 'Установка в следующем месяце.', 'Анна', '15:00'],
    ['C-11', 'ООО «ТоргСервис»', 'B08', 'открыта', 650000, 'У ваших конкурентов монтаж за пять дней. А у вас какие условия?', 'Анна', '16:00'],
    ['C-12', 'ООО «Уютный Дом»', 'B08', 'открыта', 150000, 'Нужны пять секций с монтажом.', 'Анна', '17:00']
  ];

  function clone(v) { return JSON.parse(JSON.stringify(v)); }

  function defaultState() {
    return {
      rev: 1,
      time: '12:00',
      model: 'Ожидание анализа',
      deals: DEAL_ROWS.map(function (r) { return { id: r[0], company: r[1], ad: r[2], status: r[3], amount: r[4], text: r[5], owner: r[6], due: r[7] }; }),
      ads: [{ id: 'A17', text: AD_A17 }, { id: 'B08', text: AD_B08 }],
      rule: RULE_R4,
      findings: [],
      risk: 0,
      conflict: false,
      drafts: { sales: '', marketing: '' },
      tasks: [],
      plan: null,
      log: [{ time: '12:00', text: 'Стенд запущен: пятница, 12:00' }],
      messages: []
    };
  }

  function apiError(status, message) {
    var e = new Error(message);
    e.status = status;
    e.apiMessage = message;
    return e;
  }

  function ensureShape(s) {
    var base = defaultState();
    Object.keys(base).forEach(function (k) { if (!(k in s)) s[k] = base[k]; });
    if (typeof s.rev !== 'number' || !isFinite(s.rev) || Math.floor(s.rev) !== s.rev) s.rev = 1;
    if (typeof s.time !== 'string') s.time = '12:00';
    if (typeof s.model !== 'string') s.model = 'Ожидание анализа';
    if (typeof s.rule !== 'string') s.rule = RULE_R4;
    if (!Array.isArray(s.deals)) s.deals = base.deals;
    if (!Array.isArray(s.ads)) s.ads = base.ads;
    if (!Array.isArray(s.findings)) s.findings = [];
    if (typeof s.risk !== 'number' || !isFinite(s.risk)) s.risk = 0;
    if (typeof s.conflict !== 'boolean') s.conflict = !!s.conflict;
    var drafts = (s.drafts && typeof s.drafts === 'object') ? s.drafts : {};
    s.drafts = {
      sales: typeof drafts.sales === 'string' ? drafts.sales : '',
      marketing: typeof drafts.marketing === 'string' ? drafts.marketing : ''
    };
    if (!Array.isArray(s.tasks)) s.tasks = [];
    if (!Array.isArray(s.log)) s.log = [];
    if (!Array.isArray(s.messages)) s.messages = [];
    if (s.plan !== null && s.plan !== undefined && !(typeof s.plan === 'object' && Array.isArray(s.plan.items))) s.plan = null;
    if (s.plan === undefined) s.plan = null;
    return s;
  }

  function minutes(t) {
    if (typeof t !== 'string' || !TIME_RE.test(t)) return 0;
    var p = t.split(':');
    return Number(p[0]) * 60 + Number(p[1]);
  }

  function recalcOverdue(s) {
    var now = minutes(typeof s.time === 'string' ? s.time : '12:00');
    s.tasks.forEach(function (task) {
      if (task.status === 'Готово') return;
      task.status = now > minutes(task.due || '') ? 'Просрочено' : 'В работе';
    });
  }

  function addLog(s, text) {
    s.log.push({ time: s.time, text: text });
  }

  function fmtMoney(value) {
    var v = Number(value) || 0;
    if (v >= 1000000) {
      var t = (v / 1000000).toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
      return t.replace('.', ',') + ' млн ₽';
    }
    if (v >= 1000) return Math.floor(v / 1000) + ' тыс. ₽';
    return v + ' ₽';
  }

  /* ============ Правила анализа (перенос brain.py) ============ */
  var FIVE_RE = /(?:пять|пяти|5)\s+(?:рабочих\s+)?дн/i;
  var MONTAGE_RE = /монтаж|установк|установл|стоял|стоять|собра|сборк|смонтир|готовые стеллажи|собер[её]те/i;
  var NEG_RE = /не\s+нуж|не\s+треб|не\s+интерес|не\s+надо|не\s+планир|не\s+рассчит|не\s+готов|без\s+монтаж/i;
  var COMPETITOR_RE = /конкурент|у\s+друг|друг\w*\s+фирм|друг\w*\s+компан|сосед/i;

  function textExpects(text) {
    var t = String(text || '');
    if (/собираем сами|дн\w*\s+(?:оплат|отгруз)|монтаж обсудим отдельно/i.test(t)) return false;
    if (!MONTAGE_RE.test(t)) return false;
    if (!FIVE_RE.test(t)) return false;
    if (NEG_RE.test(t)) return false;
    if (COMPETITOR_RE.test(t)) return false;
    return true;
  }

  function adPromises(text) {
    var t = String(text || '');
    if (!/монтаж|установк/i.test(t)) return false;
    if (!FIVE_RE.test(t)) return false;
    if (NEG_RE.test(t)) return false;
    return true;
  }

  function ruleAllowsInstall(rule) {
    var low = String(rule || '').toLowerCase();
    var sents = low.split(/[.;!?\n]+/);
    for (var i = 0; i < sents.length; i++) {
      var sent = sents[i];
      if ((sent.indexOf('монтаж') !== -1 || sent.indexOf('установк') !== -1) && FIVE_RE.test(sent)) {
        if (NEG_RE.test(sent)) continue;
        if (sent.indexOf('подтверждает инженер') !== -1 || sent.indexOf('после замера') !== -1) continue;
        return true;
      }
    }
    return false;
  }

  function problemAd(s) {
    var ads = Array.isArray(s.ads) ? s.ads : [];
    for (var i = 0; i < ads.length; i++) {
      var ad = ads[i];
      if (ad && typeof ad === 'object' && adPromises(ad.text || '')) return [String(ad.id || ''), String(ad.text || '')];
    }
    return [null, ''];
  }

  function firstOverdueDeal(deals, s) {
    var now = minutes(typeof s.time === 'string' ? s.time : '12:00');
    for (var i = 0; i < deals.length; i++) {
      var d = deals[i];
      var due = typeof d.due === 'string' && TIME_RE.test(d.due) ? minutes(d.due) : null;
      if (due !== null && due < now) return d;
    }
    return null;
  }

  function summaryText(s, conflict, adId, ruleAllows, findings, risk, promises) {
    var deals = (Array.isArray(s.deals) ? s.deals : []).filter(function (d) { return d && typeof d === 'object'; });
    if (!conflict) {
      if (!adId) return 'В объявлениях нет обещания монтажа за пять дней, расхождения с регламентом нет. Риск неверных ожиданий отсутствует, черновики не требуются.';
      if (!promises) return 'В объявлении ' + adId + ' нет обещания монтажа за пять дней, расхождения с регламентом нет. Риск неверных ожиданий отсутствует, черновики не требуются.';
      if (ruleAllows) return 'Регламент разрешает монтаж за пять дней, расхождения с ' + adId + ' нет. Риск неверных ожиданий отсутствует, черновики не требуются.';
      return 'Расхождение между ' + adId + ' и регламентом не подтверждено. Риск неверных ожиданий отсутствует, черновики не требуются.';
    }
    var adDeals = deals.filter(function (d) { return String(d.ad) === adId; });
    var found = {};
    findings.forEach(function (x) { found[String(x)] = true; });
    var openFound = adDeals.filter(function (d) { return found[String(d.id)] && d.status === 'открыта'; });
    var closedFound = adDeals.filter(function (d) { return found[String(d.id)] && d.status !== 'открыта'; });
    var first = 'В ' + adId + ' обещан монтаж за пять дней, а регламент гарантирует только отгрузку.';
    if (!findings.length) {
      return first + ' Явных ожиданий монтажа за пять дней в обращениях по ' + adId + ' не найдено, сделок под риском нет.';
    }
    var total = adDeals.length;
    var second;
    if (openFound.length) {
      second = 'Монтажа ждут в ' + findings.length + ' из ' + total + ' обращений, сумма открытых сделок — ' + fmtMoney(risk) + '.';
    } else {
      second = 'Ожидание монтажа за пять дней подтверждено в ' + findings.length + ' из ' + total + ' обращений по ' + adId + ', открытых сделок под риском нет, закрытых — ' + closedFound.length + '.';
    }
    var overdue = firstOverdueDeal(openFound, s);
    if (overdue) second = second.replace(/\.$/, '') + ', ответ по ' + overdue.id + ' уже просрочен.';
    return first + ' ' + second;
  }

  function analyze(s) {
    var deals = (Array.isArray(s.deals) ? s.deals : []).filter(function (d) { return d && typeof d === 'object'; });
    var rule = String(s.rule || '');
    var pa = problemAd(s);
    var adId = pa[0], promises = !!adId;
    if (!adId) {
      var ads = Array.isArray(s.ads) ? s.ads : [];
      for (var i = 0; i < ads.length; i++) {
        if (ads[i] && typeof ads[i] === 'object') { adId = String(ads[i].id || ''); break; }
      }
    }
    var ruleAllows = ruleAllowsInstall(rule);
    var conflict = !!(promises && !ruleAllows);
    var findings = [];
    var risk = 0;
    var drafts = { sales: '', marketing: '' };
    if (conflict) {
      var chosen = {};
      deals.forEach(function (d) {
        if (String(d.ad) === adId && textExpects(d.text || '')) chosen[String(d.id)] = true;
      });
      findings = deals.filter(function (d) { return chosen[String(d.id)]; }).map(function (d) { return String(d.id); });
      risk = deals.filter(function (d) { return chosen[String(d.id)] && d.status === 'открыта'; })
        .reduce(function (sum, d) { return sum + (parseInt(d.amount, 10) || 0); }, 0);
      drafts = { sales: DRAFT_SALES, marketing: DRAFT_MARKETING };
    }
    s.findings = findings;
    s.risk = risk;
    s.conflict = conflict;
    s.drafts = drafts;
    s.model = MODE_FALLBACK;
    return summaryText(s, conflict, adId, ruleAllows, findings, risk, promises);
  }

  var STANDARD_PLAN = [
    { title: 'Связаться с покупателем C-01 и уточнить срок', owner: 'Анна', due: '13:00', ref: 'C-01' },
    { title: 'Подготовить правку объявления A17', owner: 'Илья', due: '14:00', ref: 'A17' }
  ];

  function planLine(items) {
    return items.map(function (it) { return (it.owner || '') + ' — ' + (it.title || '') + ' до ' + (it.due || ''); }).join('; ');
  }

  function propose(s) {
    var tasks = Array.isArray(s.tasks) ? s.tasks : [];
    var taskRefs = {};
    tasks.forEach(function (t) { if (t && typeof t === 'object') taskRefs[String(t.ref)] = true; });
    var items = [];
    var seen = {};
    STANDARD_PLAN.forEach(function (base) {
      var ref = base.ref;
      if (taskRefs[ref] || seen[ref]) return;
      items.push({ title: base.title, owner: base.owner, due: base.due, ref: base.ref });
      seen[ref] = true;
    });
    if (!items.length) {
      s.plan = { items: [{ title: STANDARD_PLAN[0].title, owner: STANDARD_PLAN[0].owner, due: STANDARD_PLAN[0].due, ref: STANDARD_PLAN[0].ref }] };
      return 'Поручения по C-01 и A17 уже созданы; подтверждение не добавит задач и дублей по ref.';
    }
    s.plan = { items: items };
    return 'План поручений: ' + planLine(items) + '.';
  }

  /* ============ Разбор команд и ссылок ============ */
  var LOOK = { 'А': 'A', 'В': 'B', 'С': 'C', 'Е': 'E', 'Р': 'R', 'К': 'K', 'а': 'a', 'в': 'b', 'с': 'c', 'е': 'e', 'р': 'r', 'к': 'k' };

  function validRefs(s) {
    var valid = { R4: true };
    (Array.isArray(s.deals) ? s.deals : []).forEach(function (d) { if (d && d.id) valid[String(d.id).toUpperCase()] = true; });
    (Array.isArray(s.ads) ? s.ads : []).forEach(function (a) { if (a && a.id) valid[String(a.id).toUpperCase()] = true; });
    return valid;
  }

  function findRefs(text, s) {
    var valid = validRefs(s);
    var out = [];
    var re = /(?<![0-9A-Za-zА-Яа-яЁё])([0-9A-Za-zА-Яа-яЁё])\s?[-‑–]?\s?(\d{1,2})(?![0-9A-Za-zА-Яа-яЁё])/g;
    var m;
    while ((m = re.exec(String(text || ''))) !== null) {
      var letter = (LOOK[m[1]] || m[1]).toUpperCase();
      var num = parseInt(m[2], 10);
      var cands = letter === 'R' ? ['R' + num] : [letter + '-' + String(num).padStart(2, '0'), letter + String(num).padStart(2, '0')];
      for (var i = 0; i < cands.length; i++) {
        if (valid[cands[i]]) {
          if (out.indexOf(cands[i]) === -1) out.push(cands[i]);
          break;
        }
      }
    }
    return out;
  }

  function ownersIn(text) {
    var low = String(text || '').toLowerCase();
    var hits = [];
    var pats = [
      ['Анна', /анн/],
      ['Илья', /иль/],
      ['Директор', /директор|себе|(^|[^а-яё])сама?([^а-яё]|$)/]
    ];
    pats.forEach(function (p) {
      var m = p[1].exec(low);
      if (m) hits.push([m.index, p[0]]);
    });
    hits.sort(function (a, b) { return a[0] - b[0]; });
    return hits.map(function (h) { return h[1]; });
  }

  function findTime(text) {
    var t = String(text || '');
    var m = /(?<!\d)([01]?\d|2[0-3])[:.](\d{2})(?!\d)/.exec(t);
    if (m) return String(parseInt(m[1], 10)).padStart(2, '0') + ':' + m[2];
    m = /\bдо\s+([01]?\d|2[0-3])(?!\d|[:.])/i.exec(t);
    if (m) return String(parseInt(m[1], 10)).padStart(2, '0') + ':00';
    return null;
  }

  function dealIds(s) {
    var ids = {};
    (Array.isArray(s.deals) ? s.deals : []).forEach(function (d) { if (d && typeof d === 'object') ids[String(d.id)] = true; });
    return ids;
  }

  function refForSentence(s, sent) {
    var refs = findRefs(sent, s).filter(function (r) { return r !== 'R4'; });
    if (refs.length) return refs[0];
    var low = String(sent || '').toLowerCase();
    var findings = (Array.isArray(s.findings) ? s.findings : []).map(String);
    var deals = (Array.isArray(s.deals) ? s.deals : []).filter(function (d) { return d && typeof d === 'object'; });
    if (low.indexOf('перв') !== -1) {
      if (findings.length) return findings[0];
      var adId = problemAd(s)[0];
      for (var i = 0; i < deals.length; i++) {
        if (String(deals[i].ad) === adId) return String(deals[i].id);
      }
      return deals.length ? String(deals[0].id) : null;
    }
    if (low.indexOf('втор') !== -1) {
      if (findings.length > 1) return findings[1];
      return 'C-02';
    }
    if (low.indexOf('реклам') !== -1 || low.indexOf('правк') !== -1 || low.indexOf('объявлен') !== -1) {
      var pid = problemAd(s)[0];
      if (pid) return pid;
      var ads = (Array.isArray(s.ads) ? s.ads : []).filter(function (a) { return a && typeof a === 'object'; });
      return ads.length ? String(ads[0].id) : 'A17';
    }
    return null;
  }

  function titleForRef(s, ref) {
    if (dealIds(s)[ref]) return 'Связаться с покупателем ' + ref + ' и уточнить срок';
    var ads = (Array.isArray(s.ads) ? s.ads : []).filter(function (a) { return a && typeof a === 'object'; });
    if (ads.some(function (a) { return String(a.id) === ref; })) return 'Подготовить правку объявления ' + ref;
    return 'Проверить ' + ref;
  }

  function isAssign(s, sent) {
    var low = String(sent || '').toLowerCase();
    var verbs = ['поставь', 'поставить', 'назначь', 'отправь', 'поручи', 'поручить', 'задач', 'подготов', 'свяж', 'позвон', 'сделай', 'дай'];
    if (!verbs.some(function (w) { return low.indexOf(w) !== -1; })) return false;
    if (!ownersIn(sent).length) return false;
    if (findRefs(sent, s).some(function (r) { return r !== 'R4'; })) return true;
    return ['перв', 'втор', 'реклам', 'правк'].some(function (w) { return low.indexOf(w) !== -1; });
  }

  function isReassign(sent) {
    var low = String(sent || '').toLowerCase();
    return ['передай', 'передайте', 'переназнач', 'поменяй', 'измени исполнител', 'смени исполнител', 'поменяй срок', 'смени срок', 'сдвинь', 'перенеси']
      .some(function (w) { return low.indexOf(w) !== -1; });
  }

  function isExclude(s, sent) {
    var low = String(sent || '').toLowerCase();
    if (low.indexOf('бюджет') !== -1) return false;
    var ref = refForSentence(s, sent);
    if (!ref) return false;
    if (/веду\s+сам|сам\s+веду|беру\s+на\s+себя|займусь|разберусь\s+сам/.test(low)) return true;
    if (['исключ', 'убери', 'убрать', 'не ставь', 'без задачи'].some(function (w) { return low.indexOf(w) !== -1; })) return true;
    if (low.indexOf('оставь') !== -1 && ['себе', 'за мной', 'у меня'].some(function (w) { return low.indexOf(w) !== -1; })) return true;
    return false;
  }

  function splitSentences(text) {
    return String(text || '').split(/(?<=[.!?;])\s+|\n+/).map(function (x) { return x.trim(); }).filter(Boolean);
  }

  function handlePlanCommands(s, raw) {
    var plan = s.plan;
    var origItems = [];
    if (plan && typeof plan === 'object' && Array.isArray(plan.items)) {
      origItems = plan.items.filter(function (i) { return i && typeof i === 'object'; }).map(function (i) { return Object.assign({}, i); });
    }
    var items = origItems.map(function (i) { return Object.assign({}, i); });
    var before = JSON.stringify(items.map(function (i) { return [i.ref, i.owner, i.due]; }));
    var hadPlan = origItems.length > 0;
    var taskRefs = {};
    (Array.isArray(s.tasks) ? s.tasks : []).forEach(function (t) { if (t && typeof t === 'object') taskRefs[String(t.ref)] = true; });
    var deals = dealIds(s);
    var notes = [];
    var excluded = [];
    splitSentences(raw).forEach(function (sent) {
      var ref = refForSentence(s, sent);
      if (!ref || ref === 'R4') return;
      if (isExclude(s, sent)) {
        items = items.filter(function (i) { return String(i.ref) !== ref; });
        if (excluded.indexOf(ref) === -1) excluded.push(ref);
        if (taskRefs[ref]) notes.push(ref + ' уже есть в задачах; реестр не меняю.');
        else notes.push(ref + ' остаётся без новой задачи.');
        return;
      }
      if (!(isAssign(s, sent) || isReassign(sent))) return;
      var owner = ownersIn(sent)[0] || null;
      var due = findTime(sent);
      var existing = null;
      for (var i = 0; i < items.length; i++) {
        if (String(items[i].ref) === ref) { existing = items[i]; break; }
      }
      if (existing) {
        if (owner) existing.owner = owner;
        if (due) existing.due = due;
        return;
      }
      if (taskRefs[ref]) {
        notes.push('Поручение по ' + ref + ' уже создано; исполнителя и срок меняю только в плане до подтверждения.');
        return;
      }
      if (!owner) {
        notes.push('Укажите исполнителя для ' + ref + '.');
        return;
      }
      if (!due) due = deals[ref] ? '13:00' : '14:00';
      items.push({ title: titleForRef(s, ref), owner: owner, due: due, ref: ref });
    });
    if (!items.length) {
      s.plan = null;
      if (notes.length || excluded.length) return ['report', 'План пуст. ' + notes.join(' ')];
      return [null, ''];
    }
    s.plan = { items: items };
    var after = JSON.stringify(items.map(function (i) { return [i.ref, i.owner, i.due]; }));
    var kind = (!hadPlan || before !== after) ? 'plan' : 'report';
    var parts = [];
    if (kind === 'plan' || !hadPlan) parts.push('План поручений: ' + planLine(items) + '.');
    else parts.push('План без изменений: ' + planLine(items) + '.');
    if (notes.length) parts.push(notes.join(' '));
    if (kind === 'plan') parts.push('Письмо покупателю и правка рекламы остаются черновиками.');
    return [kind, parts.join(' ')];
  }

  function effStatus(task, now) {
    if (task.status === 'Готово') return 'Готово';
    var due = typeof task.due === 'string' && TIME_RE.test(task.due) ? minutes(task.due) : null;
    if (now !== null && due !== null && now > due) return 'Просрочено';
    return 'В работе';
  }

  function statusReport(s) {
    var tasks = (Array.isArray(s.tasks) ? s.tasks : []).filter(function (t) { return t && typeof t === 'object'; });
    if (!tasks.length) return 'Поручения ещё не подтверждены, в реестре задач нет. Публикация не подтверждена.';
    var now = TIME_RE.test(s.time || '') ? minutes(s.time) : null;
    var adRefs = {};
    (Array.isArray(s.ads) ? s.ads : []).forEach(function (a) { if (a && typeof a === 'object') adRefs[String(a.id)] = true; });
    var parts = [];
    var a17 = null;
    var rest = [];
    tasks.forEach(function (t) {
      var ref = String(t.ref || '');
      if (adRefs[ref] && ref === 'A17') a17 = t;
      else rest.push(t);
    });
    if (a17) {
      var e = effStatus(a17, now);
      if (e === 'Готово') {
        parts.push((a17.owner === 'Илья' ? 'Илья подготовил правку' : a17.owner + ' · правка готова') + ', в рекламе пока старая версия.');
      } else {
        parts.push('Правка A17 ещё в работе у ' + (a17.owner || 'Ильи') + '.');
      }
    }
    rest.forEach(function (t) {
      var ref = String(t.ref || '');
      var owner = t.owner || '';
      var eff = effStatus(t, now);
      var note = String(t.note || '').trim();
      if (eff !== 'Готово' && ref === 'C-01' && note.toLowerCase().indexOf('жду инженер') === 0) {
        var seg = owner + ' ждёт инженера';
        if (eff === 'Просрочено') {
          var dueMin = minutes(typeof t.due === 'string' && TIME_RE.test(t.due) ? t.due : '');
          var late = (now || 0) - dueMin;
          seg += late === 60 ? ', задача просрочена на час.' : ', задача просрочена на ' + late + ' мин.';
        } else {
          seg += '.';
        }
        parts.push(seg);
        return;
      }
      var line = ref + ': ' + owner;
      if (eff === 'Готово') {
        line += ', готова' + (note ? ' (' + note + ')' : '');
      } else {
        line += ', ' + eff.toLowerCase();
        if (eff === 'Просрочено') line += ', срок ' + t.due;
        if (note) line += ', пометка «' + note + '»';
      }
      parts.push(line + '.');
    });
    var c02 = null;
    (Array.isArray(s.deals) ? s.deals : []).forEach(function (d) {
      if (d && typeof d === 'object' && String(d.id) === 'C-02') c02 = d;
    });
    if (c02 && c02.owner === 'Директор' && !tasks.some(function (t) { return String(t.ref) === 'C-02'; })) {
      parts.push('C-02 вы оставили за собой.');
    }
    parts.push('Публикация не подтверждена.');
    var c01late = tasks.some(function (t) { return String(t.ref) === 'C-01' && effStatus(t, now) === 'Просрочено'; });
    if (c01late) {
      var first = tasks.filter(function (t) { return t.ref === 'C-01'; })[0];
      var who = first.owner;
      parts.push(who === 'Анна' ? 'Создать напоминание Анне?' : 'Подготовить напоминание для исполнителя (' + who + ')?');
    }
    return parts.join(' ');
  }

  function overdueReport(s) {
    var tasks = (Array.isArray(s.tasks) ? s.tasks : []).filter(function (t) { return t && typeof t === 'object'; });
    if (!tasks.length) return 'Задач в реестре нет, просроченных нет. Публикация не подтверждена.';
    var now = TIME_RE.test(s.time || '') ? minutes(s.time) : null;
    var od = tasks.filter(function (t) { return effStatus(t, now) === 'Просрочено'; });
    if (!od.length) return 'Просроченных задач нет.';
    var segs = od.map(function (t) {
      var note = String(t.note || '').trim();
      return t.id + ' (' + t.ref + '): ' + t.owner + ', срок ' + t.due + (note ? ', ' + note : '');
    });
    return 'Просрочено: ' + segs.join('; ') + '.';
  }

  function reminderReply(s) {
    var tasks = (Array.isArray(s.tasks) ? s.tasks : []).filter(function (t) { return t && typeof t === 'object'; });
    var now = TIME_RE.test(s.time || '') ? minutes(s.time) : null;
    var c01 = tasks.filter(function (t) { return String(t.ref) === 'C-01' && effStatus(t, now) === 'Просрочено'; });
    if (c01.length) {
      var t = c01[0];
      var who = { 'Анна': 'Анне', 'Илья': 'Илье', 'Директор': 'директору' }[t.owner] || t.owner;
      return 'Напоминание ' + who + ' по ' + t.id + ' (' + t.ref + ') подготовлено: срок ' + t.due + ' прошёл, пометка «' + (t.note || 'нет') + '». Отправка не выполнена — внешних отправок в стенде нет.';
    }
    return 'Просроченных задач для Анны нет.';
  }

  function moneyReply(s) {
    var deals = (Array.isArray(s.deals) ? s.deals : []).filter(function (d) { return d && typeof d === 'object'; });
    var found = {};
    (Array.isArray(s.findings) ? s.findings : []).forEach(function (x) { found[String(x)] = true; });
    var openFound = deals.filter(function (d) { return found[String(d.id)] && d.status === 'открыта'; });
    var closedFound = deals.filter(function (d) { return found[String(d.id)] && d.status !== 'открыта'; });
    var total = openFound.reduce(function (sum, d) { return sum + (parseInt(d.amount, 10) || 0); }, 0);
    var base;
    if (openFound.length) {
      var rows = openFound.map(function (d) { return d.id + ' ' + fmtMoney(d.amount); }).join(' + ');
      base = 'Сумма риска — ' + fmtMoney(total) + ' ₽: ' + rows + '.';
    } else {
      base = 'Открытых сделок под риском нет, сумма 0 ₽.';
    }
    var extra = [];
    if (closedFound.length) extra.push('Закрытая ' + closedFound.map(function (d) { return String(d.id); }).join(', ') + ' в сумму не входит.');
    extra.push('Это стоимость открытых сделок, а не подтверждённый убыток.');
    return base + ' ' + extra.join(' ');
  }

  function draftsReply(s) {
    var drafts = (s.drafts && typeof s.drafts === 'object') ? s.drafts : {};
    var sales = String(drafts.sales || '').trim();
    var mkt = String(drafts.marketing || '').trim();
    if (!sales && !mkt) return 'Черновиков нет: расхождения между объявлением и регламентом не найдено.';
    var parts = [];
    if (sales) parts.push('Черновик письма покупателю (Анна, не отправлено): ' + sales);
    if (mkt) parts.push('Правка объявления (Илья, не опубликована): ' + mkt);
    parts.push('Письмо и публикация остаются черновиками; отправок не было.');
    return parts.join('\n');
  }

  function rulesFallbackReply(s) {
    var facts = [];
    if (s.conflict) {
      var ids = (Array.isArray(s.findings) ? s.findings : []).map(String).join(', ') || 'нет';
      facts.push('расхождение с регламентом есть, ожидания подтверждены по ' + ids + ' на ' + fmtMoney(s.risk || 0));
    } else {
      facts.push('подтверждённого расхождения нет');
    }
    var tasks = (Array.isArray(s.tasks) ? s.tasks : []).filter(function (t) { return t && typeof t === 'object'; });
    var now = TIME_RE.test(s.time || '') ? minutes(s.time) : null;
    if (tasks.length) {
      var od = tasks.filter(function (t) { return effStatus(t, now) === 'Просрочено'; });
      facts.push('задач: ' + tasks.length + ', просрочено: ' + od.length);
    } else {
      facts.push('поручений в реестре нет');
    }
    return 'Свободный вопрос без модели не разбираю; факты стенда: ' + facts.join('; ') + '. Доступны команды: проверка заявок, план поручений, статус, просрочка, сумма, черновики, скидка.';
  }

  function answer(s, text) {
    var raw = String(text || '').trim();
    var low = raw.toLowerCase();
    if (!raw) return ['text', 'Напишите вопрос или команду.'];
    if (['что ты умеешь', 'какие команды', 'помощь', 'справка'].some(function (w) { return low.indexOf(w) !== -1; })) {
      return ['text', HELP_TEXT];
    }
    if (low.indexOf('сброс') !== -1 && !findRefs(raw, s).length) {
      return ['text', 'Сбросить стенд можно кнопкой «Сброс» справа сверху.'];
    }
    var ids = findRefs(raw, s);
    if (ids.length >= 2 && ['сравн', 'отлич', 'разниц', 'почему', 'ожидани'].some(function (k) { return low.indexOf(k) !== -1; })) {
      var records = {};
      (Array.isArray(s.deals) ? s.deals : []).forEach(function (d) { if (d && d.id) records[String(d.id)] = d; });
      var lines = [];
      ids.forEach(function (ref) {
        if (!records[ref]) return;
        var verdict = (Array.isArray(s.findings) ? s.findings.map(String) : []).indexOf(ref) !== -1 ? 'В сводке' : 'Вне сводки';
        lines.push(ref + ' · ' + verdict + '. Покупатель пишет «' + records[ref].text + '»');
      });
      if (lines.length >= 2) return ['report', lines.join('\n\n')];
    }
    var sents = splitSentences(raw);
    if (sents.some(function (x) { return isAssign(s, x) || isReassign(x) || isExclude(s, x); })) {
      var res = handlePlanCommands(s, raw);
      if (res[0]) return [res[0], res[1]];
    }
    if (low.indexOf('просроч') !== -1) return ['report', overdueReport(s)];
    if (['исправил', 'что изменилось', 'что сделано', 'статус поручен', 'как идёт', 'как идет', 'всё готово', 'все готово', 'что висит']
      .some(function (w) { return low.indexOf(w) !== -1; })) {
      return ['report', statusReport(s)];
    }
    if (low.indexOf('напомин') !== -1) return ['report', reminderReply(s)];
    if (low.indexOf('скидк') !== -1) {
      return ['report', 'Скидка не подтверждает дату монтажа. Чтобы её обсуждать, нужно основание и согласование; срок монтажа инженер подтверждает после замера. Условия сделок и бюджет не изменены.'];
    }
    if (low.indexOf('бюджет') !== -1 && ['не трогай', 'не менять', 'не меняй'].some(function (w) { return low.indexOf(w) !== -1; })) {
      return ['report', 'Бюджет не трогаю: суммы в стенде только для расчёта риска по данным.'];
    }
    if (['сумм', 'сколько', 'стоит', 'млн', 'тыс', 'риск', 'бюджет', 'деньг', 'стоимость'].some(function (w) { return low.indexOf(w) !== -1; })) {
      return ['report', moneyReply(s)];
    }
    if (['черновик', 'письм', 'черновики', 'что отправили', 'что опубликован'].some(function (w) { return low.indexOf(w) !== -1; })) {
      return ['report', draftsReply(s)];
    }
    if (['проверь', 'проверить', 'анализ', 'проанализ', 'где мы обещал', 'что надо сделать', 'лишнее', 'расхожден', 'пересчита', 'заявк', 'разбери']
      .some(function (w) { return low.indexOf(w) !== -1; })) {
      return ['analysis', analyze(s)];
    }
    if (['поручен', 'план', 'согласуй', 'согласовать'].some(function (w) { return low.indexOf(w) !== -1; })) {
      return ['plan', propose(s)];
    }
    return ['text', MODE_FALLBACK + '. ' + rulesFallbackReply(s)];
  }

  /* ============ Действия (перенос server.py) ============ */
  var KINDS = ['text', 'analysis', 'plan', 'report'];

  function reqText(payload, key) {
    var value = payload[key];
    if (typeof value !== 'string' || !value.trim()) throw apiError(400, 'нужно непустое поле ' + key);
    if (value.length > 10000) throw apiError(400, 'поле ' + key + ' слишком длинное');
    return value.trim();
  }

  function validatePlan(plan) {
    if (!plan || typeof plan !== 'object' || !Array.isArray(plan.items) || !plan.items.length) {
      throw apiError(400, 'некорректный план');
    }
    plan.items.forEach(function (item, i) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) throw apiError(400, 'некорректный пункт плана');
      ['title', 'owner', 'due', 'ref'].forEach(function (key) {
        if (typeof item[key] !== 'string' || !item[key].trim()) throw apiError(400, 'в пункте плана ' + i + ' нет поля ' + key);
      });
      if (OWNERS_PLAN.indexOf(item.owner) === -1) throw apiError(400, 'недопустимый исполнитель в плане: ' + item.owner);
      if (!TIME_RE.test(item.due)) throw apiError(400, 'недопустимый срок в плане: ' + item.due);
    });
  }

  function actAsk(payload, s) {
    var text = reqText(payload, 'text');
    s.messages.push({ role: 'user', text: text, kind: 'text' });
    var result = answer(s, text);
    var kind = result[0], reply = result[1];
    if (KINDS.indexOf(kind) === -1) kind = 'text';
    if (typeof reply !== 'string') reply = String(reply);
    s.messages.push({ role: 'assistant', text: reply, kind: kind });
    ensureShape(s);
    recalcOverdue(s);
  }

  function actPropose(payload, s) {
    var message = propose(s);
    try {
      validatePlan(s.plan);
    } catch (exc) {
      throw apiError(500, 'brain.propose вернул некорректный план: ' + (exc.apiMessage || exc.message));
    }
    if (typeof message !== 'string' || !message.trim()) message = 'План поручений готов. Подтвердите или отклоните.';
    s.messages.push({ role: 'assistant', text: message, kind: 'plan' });
    addLog(s, 'Предложен план из ' + s.plan.items.length + ' поручений');
  }

  function actApprove(payload, s) {
    var plan = s.plan;
    if (plan === null || plan === undefined) throw apiError(400, 'нет плана для подтверждения');
    validatePlan(plan);
    var existingRefs = {};
    var existingIds = {};
    s.tasks.forEach(function (t) { existingRefs[String(t.ref)] = true; existingIds[String(t.id)] = true; });
    var created = 0;
    plan.items.forEach(function (item) {
      var ref = item.ref;
      if (existingRefs[String(ref)]) {
        addLog(s, 'Поручение по ' + ref + ' уже существует, повтор пропущен');
        return;
      }
      var tid = 'T-' + ref;
      var suffix = 2;
      while (existingIds[tid]) {
        tid = 'T-' + ref + '-' + suffix;
        suffix += 1;
      }
      var task = { id: tid, title: item.title, owner: item.owner, due: item.due, ref: ref, status: 'В работе', note: '' };
      s.tasks.push(task);
      existingRefs[String(ref)] = true;
      existingIds[tid] = true;
      created += 1;
      addLog(s, 'Создана задача ' + tid + ': ' + item.title + ' — ' + item.owner + ' до ' + item.due);
    });
    s.plan = null;
    if (created === 0) addLog(s, 'Все поручения уже существуют, новые задачи не созданы');
    recalcOverdue(s);
  }

  function actCancel(payload, s) {
    if (s.plan === null || s.plan === undefined) throw apiError(400, 'нет активного плана');
    s.plan = null;
    addLog(s, 'План отклонён, задачи не созданы');
  }

  function actAdvance(payload, s) {
    if (minutes(s.time || '12:00') >= 14 * 60) return;
    s.time = '14:00';
    addLog(s, 'Демо-часы переведены на 14:00');
    s.tasks.forEach(function (task) {
      if (task.ref === 'A17' && task.status !== 'Готово') {
        task.status = 'Готово';
        if (!task.note) task.note = 'Подготовлена новая редакция A17';
        addLog(s, task.owner + ' · Правка A17 подготовлена. Задача ' + task.id + ' закрыта, реклама не опубликована');
      } else if (task.ref === 'C-01' && task.status !== 'Готово') {
        task.note = 'жду инженера';
        addLog(s, task.owner + ' · Пометка «жду инженера» по ' + task.id);
      }
    });
    recalcOverdue(s);
    s.tasks.forEach(function (task) {
      if (task.status === 'Просрочено') addLog(s, 'Задача ' + task.id + ' просрочена (срок ' + task.due + ')');
    });
  }

  function actComplete(payload, s) {
    var tid = payload.id;
    if (typeof tid !== 'string' || !tid.trim()) throw apiError(400, 'нужно поле id задачи');
    var note = payload.note === undefined || payload.note === null ? '' : payload.note;
    if (typeof note !== 'string') throw apiError(400, 'поле note должно быть строкой');
    note = note.trim().slice(0, 2000);
    var task = s.tasks.filter(function (t) { return t && t.id === tid; })[0];
    if (!task) throw apiError(400, 'задача ' + tid + ' не найдена');
    task.status = 'Готово';
    task.note = note;
    addLog(s, 'Задача ' + tid + ' выполнена' + (note ? ': ' + note : ''));
    recalcOverdue(s);
  }

  function actEdit(payload, s) {
    var ref = payload.ref;
    if (typeof ref !== 'string' || !ref.trim()) throw apiError(400, 'нужно поле ref');
    ref = ref.trim();
    var text = reqText(payload, 'text');
    if (ref === 'draft:sales' || ref === 'draft:marketing') {
      var role = ref.split(':')[1];
      s.drafts[role] = text;
      var label = role === 'sales' ? 'письма' : 'объявления';
      addLog(s, 'Изменён черновик ' + label + '. Отправки и публикации не было.');
      return;
    }
    if (ref === 'R4') {
      s.rule = text;
    } else if (s.deals.some(function (d) { return d && typeof d === 'object' && d.id === ref; })) {
      s.deals.forEach(function (d) { if (d && d.id === ref) d.text = text; });
    } else if (s.ads.some(function (a) { return a && typeof a === 'object' && a.id === ref; })) {
      s.ads.forEach(function (a) { if (a && a.id === ref) a.text = text; });
    } else {
      throw apiError(400, 'неизвестный источник ' + ref);
    }
    s.plan = null;
    var summary = analyze(s);
    if (typeof summary !== 'string' || !summary.trim()) summary = 'Данные пересчитаны.';
    s.messages.push({ role: 'assistant', text: summary, kind: 'analysis' });
    ensureShape(s);
    addLog(s, 'Изменён источник ' + ref + '; план аннулирован, выполнен пересчёт');
    recalcOverdue(s);
  }

  function actReassign(payload, s) {
    var plan = s.plan;
    if (plan === null || plan === undefined) throw apiError(400, 'нет активного плана');
    validatePlan(plan);
    var index = payload.index;
    if (typeof index !== 'number' || !isFinite(index) || Math.floor(index) !== index) {
      throw apiError(400, 'нужен целочисленный index');
    }
    if (index < 0 || index >= plan.items.length) throw apiError(400, 'index вне плана');
    var owner = payload.owner;
    if (OWNERS_PLAN.indexOf(owner) === -1) throw apiError(400, 'недопустимый исполнитель');
    var due = payload.due;
    if (typeof due !== 'string' || !TIME_RE.test(due)) throw apiError(400, 'недопустимый срок due, нужен формат ЧЧ:ММ');
    var item = plan.items[index];
    item.owner = owner;
    item.due = due;
    addLog(s, 'В плане поручение #' + index + ' (' + item.ref + '): ' + owner + ' до ' + due);
  }

  function buildInitialState(reset) {
    var s = defaultState();
    if (reset) s.log = [{ time: '12:00', text: 'Стенд сброшен: пятница, 12:00' }];
    var summary = analyze(s);
    if (typeof summary !== 'string' || !summary.trim()) summary = 'Сводка готова.';
    s.messages.push({ role: 'assistant', text: summary, kind: 'analysis' });
    ensureShape(s);
    return s;
  }

  function actReset(payload, s) {
    var fresh = buildInitialState(true);
    Object.keys(s).forEach(function (k) { delete s[k]; });
    Object.keys(fresh).forEach(function (k) { s[k] = fresh[k]; });
    clearStored();
  }

  var ACTIONS = {
    ask: actAsk,
    propose: actPropose,
    approve: actApprove,
    cancel: actCancel,
    advance: actAdvance,
    complete: actComplete,
    reset: actReset,
    edit: actEdit,
    reassign: actReassign
  };

  /* ============ Хранилище и публичный контракт ============ */
  var memoryState = null;

  function readStored() {
    try {
      if (root.localStorage) {
        var raw = root.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          var obj = JSON.parse(raw);
          if (obj && typeof obj === 'object' && !Array.isArray(obj)) return obj;
        }
      }
    } catch (e) { /* localStorage недоступен — работаем из памяти */ }
    return memoryState ? clone(memoryState) : null;
  }

  function writeStored(state) {
    memoryState = clone(state);
    try {
      if (root.localStorage) root.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) { /* остаёмся в памяти */ }
  }

  function clearStored() {
    memoryState = null;
    try {
      if (root.localStorage) root.localStorage.removeItem(STORAGE_KEY);
    } catch (e) { /* нечего очищать */ }
  }

  function loadState() {
    var stored = readStored();
    if (stored) {
      try {
        ensureShape(stored);
        return stored;
      } catch (e) { /* повреждённое состояние пересоздаём */ }
    }
    var fresh = buildInitialState(false);
    writeStored(fresh);
    return fresh;
  }

  function getState() {
    return clone(loadState());
  }

  function applyAction(payload) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw apiError(400, 'ожидается JSON-объект');
    var action = payload.action;
    if (typeof action !== 'string' || !action) throw apiError(400, 'нужно поле action');
    var cur = loadState();
    if (action !== 'ask') {
      var rev = payload.rev;
      if (typeof rev !== 'number' || !isFinite(rev) || Math.floor(rev) !== rev) throw apiError(400, 'нужен целочисленный rev');
      if (rev !== cur.rev) throw apiError(409, 'rev устарел, обновите состояние');
    }
    var next = clone(cur);
    var handler = ACTIONS[action];
    if (!handler) throw apiError(400, 'неизвестное действие: ' + action);
    handler(payload, next);
    ensureShape(next);
    next.rev = cur.rev + 1;
    writeStored(next);
    return clone(next);
  }

  root.OrbitaBackend = {
    STORAGE_KEY: STORAGE_KEY,
    MODE_FALLBACK: MODE_FALLBACK,
    getState: getState,
    action: applyAction
  };
})(typeof window !== 'undefined' ? window : globalThis);
