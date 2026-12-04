/* «Созвучие» — логика демо мини-аппа */
'use strict';

(function () {

var tg = null;
try { tg = window.Telegram ? window.Telegram.WebApp : null; } catch (e) { tg = null; }
if (tg && !tg.HapticFeedback) { tg = tg; }

var LS_PROFILE = 'sozvuchie_profile';
var LS_STATE = 'sozvuchie_state';

var state = {
  profile: null,          // {name, age, gender, seeking, photo, bio, interests}
  viewed: [],             // id анкет, уже решённых
  matches: [],            // id взаимных симпатий
  badgeSeen: 0,           // сколько совпадений уже просмотрено во вкладке
  regMode: 'new'          // new | edit
};

function loadState() {
  try {
    var p = JSON.parse(localStorage.getItem(LS_PROFILE) || 'null');
    var s = JSON.parse(localStorage.getItem(LS_STATE) || 'null');
    if (p) { state.profile = p; }
    if (s) { state.viewed = s.viewed || []; state.matches = s.matches || []; state.badgeSeen = s.badgeSeen || 0; }
  } catch (e) { /* демо: игнорируем битый localStorage */ }
}

function saveState() {
  try {
    localStorage.setItem(LS_PROFILE, JSON.stringify(state.profile));
    localStorage.setItem(LS_STATE, JSON.stringify({
      viewed: state.viewed, matches: state.matches, badgeSeen: state.badgeSeen
    }));
  } catch (e) { /* демо */ }
}

function $(id) { return document.getElementById(id); }

function hapticLight() {
  try { if (tg && tg.HapticFeedback) { tg.HapticFeedback.impactOccurred('light'); } } catch (e) { /* демо */ }
}

var toastTimer = null;
function showToast(text) {
  var t = $('toast');
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
}

function gradientStyle(colors) {
  colors = colors || ['#E8456B', '#F59E7A'];
  return 'background:linear-gradient(135deg,' + colors[0] + ',' + colors[1] + ')';
}

/* Склонение: plural(n, ['общий интерес','общих интереса','общих интересов']) */
function plural(n, forms) {
  var n10 = n % 10, n100 = n % 100;
  if (n10 === 1 && n100 !== 11) { return forms[0]; }
  if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) { return forms[1]; }
  return forms[2];
}

var CAM_SVG = '<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>';

var HEART_SVG = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7.5-4.7-9.6-9C.9 8.9 2.6 5.5 6 5.5c2 0 3.4 1.1 4.2 2.3h1.6c.8-1.2 2.2-2.3 4.2-2.3 3.4 0 5.1 3.4 3.6 6.5-2.1 4.3-7.6 9-7.6 9z"/></svg>';

var PIN_SVG = '<svg class="card__pin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z"/><circle cx="12" cy="11" r="2.2"/></svg>';

/* Фото анкеты: photos/pXX.jpg; если не загрузилось — градиент с буквой */
function photoHTML(p, cls, letterCls) {
  return '<div class="' + cls + '" style="' + gradientStyle(p.colors) + '">' +
    '<span class="' + (letterCls || '') + '">' + p.name.charAt(0).toUpperCase() + '</span>' +
    '<img class="ph-img" src="photos/' + p.id + '.jpg" alt="" onerror="this.style.display=\'none\'">' +
    '</div>';
}

function tgUserFirstName() {
  try {
    if (window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData) {
      var u = window.Telegram.WebApp.initDataUnsafe;
      if (u && u.user && u.user.first_name) { return u.user.first_name; }
    }
  } catch (e) { /* вне Telegram */ }
  return '';
}

/* ---------- Регистрация ---------- */

var reg = { gender: '', seeking: '', interests: [], photo: '' };

function buildRegChips() {
  var box = $('reg-chips');
  box.innerHTML = '';
  INTERESTS.forEach(function (name) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.textContent = name;
    b.onclick = function () {
      var i = reg.interests.indexOf(name);
      if (i >= 0) { reg.interests.splice(i, 1); b.classList.remove('on'); }
      else { reg.interests.push(name); b.classList.add('on'); }
      updateReg();
    };
    box.appendChild(b);
  });
}

function markSeg(box, value) {
  Array.prototype.forEach.call(box.children, function (btn) {
    btn.classList.toggle('on', btn.getAttribute('data-v') === value);
  });
}

function updateReg() {
  $('reg-counter').textContent = 'Выбрано: ' + reg.interests.length + ' из минимум 3';
  var name = $('reg-name').value.trim();
  var age = parseInt($('reg-age').value, 10);
  var bio = $('reg-bio').value;
  $('bio-count').textContent = String(bio.length);
  var miss = [];
  if (!name) { miss.push('имя'); }
  if (!(age >= 18 && age <= 99)) { miss.push('возраст'); }
  if (!reg.gender) { miss.push('кто вы'); }
  if (!reg.seeking) { miss.push('кого ищете'); }
  if (reg.interests.length < 3) { miss.push('интересы (ещё ' + (3 - reg.interests.length) + ')'); }
  $('reg-missing').textContent = miss.length ? 'Осталось: ' + miss.join(', ') : '';
  $('reg-save').disabled = miss.length > 0;
}

function regBack() {
  hideBackButton();
  showApp('profile');
}

function showBackButton() {
  if (tg && tg.BackButton) {
    try { tg.BackButton.onClick(regBack); tg.BackButton.show(); } catch (e) { /* демо */ }
  }
  $('reg-back').style.display = '';
}

function hideBackButton() {
  if (tg && tg.BackButton) {
    try { tg.BackButton.offClick(regBack); tg.BackButton.hide(); } catch (e) { /* демо */ }
  }
  $('reg-back').style.display = 'none';
}

function openReg(mode) {
  state.regMode = mode || 'new';
  if (state.regMode === 'edit' && state.profile) {
    var p = state.profile;
    $('reg-name').value = p.name;
    $('reg-age').value = p.age;
    $('reg-bio').value = p.bio || '';
    reg.gender = p.gender; reg.seeking = p.seeking;
    reg.interests = p.interests.slice();
    reg.photo = p.photo || '';
    showBackButton();
  } else {
    reg.gender = ''; reg.seeking = ''; reg.interests = []; reg.photo = '';
    $('reg-name').value = tgUserFirstName();
    $('reg-age').value = ''; $('reg-bio').value = '';
    hideBackButton();
  }
  renderRegAvatar();
  markSeg($('reg-gender'), reg.gender);
  markSeg($('reg-seeking'), reg.seeking);
  Array.prototype.forEach.call($('reg-chips').children, function (b) {
    b.classList.toggle('on', reg.interests.indexOf(b.textContent) >= 0);
  });
  showScreen('screen-reg');
  updateReg();
}

function renderRegAvatar() {
  var a = $('reg-avatar');
  a.innerHTML = '';
  if (reg.photo) {
    var img = document.createElement('img');
    img.src = reg.photo; img.alt = '';
    a.appendChild(img);
  } else {
    a.innerHTML = CAM_SVG;
  }
}
function bindReg() {
  $('reg-name').addEventListener('input', function () { updateReg(); renderRegAvatar(); });
  $('reg-age').addEventListener('input', updateReg);
  $('reg-bio').addEventListener('input', updateReg);

  $('reg-gender').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) { return; }
    reg.gender = b.getAttribute('data-v'); markSeg($('reg-gender'), reg.gender); updateReg();
  });
  $('reg-seeking').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) { return; }
    reg.seeking = b.getAttribute('data-v'); markSeg($('reg-seeking'), reg.seeking); updateReg();
  });

  $('reg-photo').addEventListener('change', function () {
    var f = this.files && this.files[0]; if (!f) { return; }
    var r = new FileReader();
    r.onload = function () { reg.photo = String(r.result); renderRegAvatar(); };
    r.readAsDataURL(f);
  });

  $('reg-save').addEventListener('click', function () {
    var name = $('reg-name').value.trim();
    var age = parseInt($('reg-age').value, 10);
    state.profile = {
      name: name, age: age, gender: reg.gender, seeking: reg.seeking,
      photo: reg.photo, bio: $('reg-bio').value.trim(), interests: reg.interests.slice()
    };
    saveState();
    hideBackButton();
    if (state.regMode === 'edit') { renderProfile(); showApp('profile'); }
    else { showApp('feed'); renderFeed(); }
  });
  $('reg-back').addEventListener('click', regBack);
}

/* ---------- Навигация ---------- */

function showScreen(id) {
  Array.prototype.forEach.call(document.querySelectorAll('.screen'), function (s) {
    s.classList.toggle('active', s.id === id);
  });
}

function showApp(tab) {
  showScreen('screen-app');
  Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (t) {
    t.classList.toggle('on', t.getAttribute('data-tab') === tab);
  });
  Array.prototype.forEach.call(document.querySelectorAll('.view'), function (v) {
    v.classList.toggle('active', v.id === 'view-' + tab);
  });
  if (tab === 'feed') { renderFeed(); }
  if (tab === 'likes') {
    state.badgeSeen = state.matches.length;
    saveState(); updateBadge();
    renderLikes();
  }
  if (tab === 'profile') { renderProfile(); }
}

/* ---------- Лента ---------- */

function commonInterests(p) {
  if (!state.profile) { return []; }
  return p.interests.filter(function (i) { return state.profile.interests.indexOf(i) >= 0; });
}

function buildFeed() {
  var seek = state.profile.seeking;
  var list = PROFILES.filter(function (p) {
    return state.viewed.indexOf(p.id) < 0 &&
      (seek === 'all' || p.gender === seek);
  }).map(function (p) {
    return { p: p, common: commonInterests(p) };
  });
  list.sort(function (a, b) { return b.common.length - a.common.length; });
  // Первой — анкета с likesYou=true и наибольшим числом общих интересов
  var best = -1;
  for (var i = 0; i < list.length; i++) {
    if (list[i].p.likesYou && (best < 0 || list[i].common.length > list[best].common.length)) { best = i; }
  }
  if (best > 0) {
    var first = list.splice(best, 1)[0];
    list.unshift(first);
  }
  return list;
}

function letterAvatarHTML(p, cls) {
  if (p.photo) {
    return '<div class="' + cls + '"><img src="' + p.photo + '" alt=""></div>';
  }
  return '<div class="' + cls + '" style="' + gradientStyle(p.colors) + '">' +
    p.name.charAt(0).toUpperCase() + '</div>';
}

function chipList(p, common) {
  return p.interests.map(function (i) {
    return '<button type="button" class="chip' +
      (common.indexOf(i) >= 0 ? ' common' : '') + '">' + i + '</button>';
  }).join('');
}

function cardHTML(item, under) {
  var p = item.p;
  var badge = item.common.length
    ? '<div class="match-badge">' + item.common.length + ' ' +
      plural(item.common.length, ['общий интерес', 'общих интереса', 'общих интересов']) + '</div>'
    : '';
  return '<article class="card' + (under ? ' under' : ' top') + '" data-id="' + p.id + '">' +
    '<div class="card__photo" style="' + gradientStyle(p.colors) + '">' +
      '<span class="card__letter">' + p.name.charAt(0).toUpperCase() + '</span>' +
      '<img class="ph-img" src="photos/' + p.id + '.jpg" alt="" onerror="this.style.display=\'none\'">' +
      '<div class="card__shade"></div>' +
      '<div class="card__name">' + p.name + '<span class="card__age">, ' + p.age + '</span>' +
        '<div class="card__city">' + PIN_SVG + p.city + '</div></div>' +
      '<div class="swipe-mark" data-mark="like">НРАВИТСЯ</div>' +
      '<div class="swipe-mark skip" data-mark="skip">ДАЛЬШЕ</div>' +
    '</div>' +
    '<div class="card__body">' +
      badge +
      '<div class="chips">' + chipList(p, item.common) + '</div>' +
      '<div class="card__bio">' + p.bio + '</div>' +
    '</div>' +
  '</article>';
}
var swipe = { x: 0, y: 0, dx: 0, dy: 0, active: false, card: null, decided: false };

function renderFeed() {
  var stack = $('stack');
  var feed = buildFeed();
  $('feed-actions').style.display = feed.length ? 'flex' : 'none';
  $('feed-empty').style.display = feed.length ? 'none' : 'flex';
  if (!feed.length) { stack.innerHTML = ''; return; }
  var html = '';
  if (feed[1]) { html += cardHTML(feed[1], true); }
  html += cardHTML(feed[0], false);
  stack.innerHTML = html;
  var top = stack.querySelector('.card.top');
  if (top) { bindSwipe(top, feed[0]); }
}

function setMarkOpacity(card, likeOp, skipOp) {
  var m = card.querySelector('[data-mark="like"]');
  var s = card.querySelector('[data-mark="skip"]');
  if (m) { m.style.opacity = likeOp; }
  if (s) { s.style.opacity = skipOp; }
}

function bindSwipe(card, item) {
  card.addEventListener('pointerdown', function (e) {
    if (swipe.active) { return; }
    swipe.active = true; swipe.card = card;
    swipe.x = e.clientX; swipe.y = e.clientY; swipe.dx = 0; swipe.dy = 0;
    try { card.setPointerCapture(e.pointerId); } catch (err) { /* демо */ }
  });
  card.addEventListener('pointermove', function (e) {
    if (!swipe.active || swipe.card !== card) { return; }
    swipe.dx = e.clientX - swipe.x;
    swipe.dy = e.clientY - swipe.y;
    var rot = Math.max(-12, Math.min(12, swipe.dx / 12));
    card.style.transform = 'translate(' + swipe.dx + 'px,' + swipe.dy + 'px) rotate(' + rot + 'deg)';
    var t = Math.min(1, Math.abs(swipe.dx) / 100);
    setMarkOpacity(card, swipe.dx > 0 ? t : 0, swipe.dx < 0 ? t : 0);
  });
  function finish() {
    if (!swipe.active || swipe.card !== card) { return; }
    swipe.active = false;
    if (Math.abs(swipe.dx) > 100) {
      var dir = swipe.dx > 0 ? 'like' : 'skip';
      card.style.transition = 'transform .35s ease, opacity .35s ease';
      card.style.transform = 'translate(' + (swipe.dx > 0 ? 600 : -600) + 'px,' + swipe.dy + 'px) rotate(' + (swipe.dx > 0 ? 20 : -20) + 'deg)';
      card.style.opacity = '0';
      if (dir === 'like') { hapticLight(); }
      setTimeout(function () { decide(dir, item, null); }, 340);
    } else {
      card.style.transform = '';
      setMarkOpacity(card, 0, 0);
    }
  }
  card.addEventListener('pointerup', finish);
  card.addEventListener('pointercancel', finish);
}

function flyOut(dir, item, card) {
  if (!card) { card = $('stack').querySelector('.card.top'); }
  if (card) { card.classList.add(dir === 'like' ? 'fly-right' : 'fly-left'); }
  if (dir === 'like') { hapticLight(); }
  setTimeout(function () { decide(dir, item, null); }, 340);
}

function decide(dir, item, card) {
  var p = item.p;
  if (card) { card.style.transform = ''; setMarkOpacity(card, 0, 0); }
  if (state.viewed.indexOf(p.id) < 0) { state.viewed.push(p.id); }
  var mutual = dir === 'like' && p.likesYou;
  if (mutual && state.matches.indexOf(p.id) < 0) {
    state.matches.push(p.id);
    saveState(); updateBadge();
  }
  if (mutual) { showMatchOverlay(p); }
  renderFeed();
}
//__JS_MORE__

/* ---------- Оверлей взаимной симпатии ---------- */

var matchProfile = null;

function showMatchOverlay(p) {
  matchProfile = p;
  var common = commonInterests(p);
  var me = state.profile;
  var meAva = '<div class="overlay__ava" style="' + gradientStyle(['#F7A8B8', '#B48FD9']) + '">' +
    (me.photo ? '<img src="' + me.photo + '" alt="">' : '<span>' + me.name.charAt(0).toUpperCase() + '</span>') +
    '</div>';
  $('match-pair').innerHTML = meAva + photoHTML(p, 'overlay__ava') +
    '<span class="overlay__heart">' + HEART_SVG + '</span>';
  $('match-text').textContent = common.length
    ? 'Вы и ' + p.name + ' понравились друг другу. Общее: ' + common.slice(0, 3).join(', ')
    : 'Вы и ' + p.name + ' понравились друг другу';
  $('match-overlay').classList.add('show');
}

function hideMatchOverlay() {
  $('match-overlay').classList.remove('show');
}

/* ---------- Вкладка «Симпатии» ---------- */

function renderLikes() {
  var box = $('likes-list');
  var list = state.matches.map(function (id) {
    return PROFILES.filter(function (p) { return p.id === id; })[0];
  }).filter(Boolean);
  if (!list.length) {
    box.innerHTML = '<div class="empty">Пока нет взаимных симпатий. Ставьте лайки в анкетах</div>';
    return;
  }
  box.innerHTML = list.map(function (p) {
    var common = commonInterests(p);
    return '<div class="list-item">' +
      photoHTML(p, 'list-item__ava') +
      '<div><div class="list-item__name">' + p.name + ', ' + p.age + '</div>' +
      (common.length ? '<div class="list-item__int">' + common.join(', ') + '</div>' : '') +
      '</div>' +
      '<button class="list-item__msg" data-id="' + p.id + '" aria-label="Написать">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/></svg>' +
      '</button></div>';
  }).join('');
}

/* ---------- Вкладка «Профиль» ---------- */

function renderProfile() {
  var p = state.profile;
  $('profile-body').innerHTML =
    '<div class="profile-card">' +
      (p.photo
        ? '<div class="avatar"><img src="' + p.photo + '" alt=""></div>'
        : '<div class="avatar" style="' + gradientStyle(['#F7A8B8', '#B48FD9']) + '">' + p.name.charAt(0).toUpperCase() + '</div>') +
      '<div style="font-size:22px;font-weight:700">' + p.name + ', ' + p.age + '</div>' +
      '<div class="chips" style="margin-top:10px">' + chipList(p, p.interests) + '</div>' +
      (p.bio ? '<div class="profile-section-label">О себе</div>' +
        '<div class="card__bio" style="margin-top:4px">' + p.bio + '</div>' : '') +
    '</div>' +
    '<div class="cta-bar" style="padding:16px 0">' +
      '<button class="cta" id="edit-interests">Изменить интересы</button>' +
    '</div>' +
    '<div style="text-align:center;padding-bottom:16px">' +
      '<button class="btn-ghost" id="reset-demo">Сбросить демо</button>' +
    '</div>';
  $('edit-interests').onclick = function () { openReg('edit'); };
  $('reset-demo').onclick = function () {
    try { localStorage.removeItem(LS_PROFILE); localStorage.removeItem(LS_STATE); } catch (e) { /* демо */ }
    location.reload();
  };
}
/* ---------- Приветственный экран ---------- */

function renderWelcomeFan() {
  var ids = ['p01', 'p09', 'p05'];
  var clss = ['fan__ph fan__ph--l', 'fan__ph fan__ph--m', 'fan__ph fan__ph--r'];
  $('fan').innerHTML = ids.map(function (id, i) {
    var p = PROFILES.filter(function (x) { return x.id === id; })[0];
    return p ? photoHTML(p, clss[i]) : '';
  }).join('');
}

function bindWelcome() {
  $('btn-welcome-create').addEventListener('click', function () { openReg('new'); });
  $('btn-welcome-browse').addEventListener('click', function () {
    state.profile = {
      name: 'Вы', age: 27, gender: 'm', seeking: 'f',
      interests: ['Кофе', 'Кино', 'Путешествия', 'Горы', 'Книги'], bio: ''
    };
    saveState();
    showApp('feed');
  });
}

/* ---------- Таббар и инициализация ---------- */

function updateBadge() {
  var fresh = state.matches.length - state.badgeSeen;
  var dot = $('likes-dot');
  if (fresh > 0) { dot.textContent = String(fresh); dot.classList.add('show'); }
  else { dot.classList.remove('show'); }
}

function bindApp() {
  Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (t) {
    t.addEventListener('click', function () { showApp(t.getAttribute('data-tab')); });
  });

  $('btn-skip').addEventListener('click', function () {
    var item = topItem();
    if (item) { flyOut('skip', item); }
  });
  $('btn-like').addEventListener('click', function () {
    var item = topItem();
    if (item) { flyOut('like', item); }
  });
  $('btn-restart').addEventListener('click', function () {
    state.viewed = []; saveState(); renderFeed();
  });

  $('likes-list').addEventListener('click', function (e) {
    var b = e.target.closest('.list-item__msg'); if (!b) { return; }
    var p = PROFILES.filter(function (x) { return x.id === b.getAttribute('data-id'); })[0];
    if (p) { showToast('В рабочей версии здесь откроется чат с ' + p.nameIns); }
  });

  $('match-msg').addEventListener('click', function () {
    if (matchProfile) { showToast('В рабочей версии здесь откроется чат с ' + matchProfile.nameIns); }
  });
  $('match-next').addEventListener('click', hideMatchOverlay);
}

function topItem() {
  var card = $('stack').querySelector('.card.top');
  if (!card) { return null; }
  var id = card.getAttribute('data-id');
  var p = PROFILES.filter(function (x) { return x.id === id; })[0];
  return p ? { p: p, common: commonInterests(p) } : null;
}

function init() {
  try {
    if (tg) {
      if (tg.ready) { tg.ready(); }
      if (tg.expand) { tg.expand(); }
      if (tg.disableVerticalSwipes) { tg.disableVerticalSwipes(); }
      if (tg.setHeaderColor) { tg.setHeaderColor('bg_color'); }
    }
  } catch (e) { /* вне Telegram */ }

  loadState();
  buildRegChips();
  bindReg();
  bindApp();
  bindWelcome();

  if (state.profile) { showApp('feed'); }
  else { renderWelcomeFan(); showScreen('screen-welcome'); }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

})();
