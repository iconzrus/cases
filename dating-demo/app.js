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

/* ---------- Регистрация ---------- */

var reg = { gender: 'f', seeking: 'all', interests: [], photo: '' };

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
  var ok = name && age >= 18 && age <= 99 && reg.interests.length >= 3;
  $('reg-save').disabled = !ok;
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
  } else {
    reg.gender = 'f'; reg.seeking = 'all'; reg.interests = []; reg.photo = '';
    $('reg-name').value = ''; $('reg-age').value = ''; $('reg-bio').value = '';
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
    var name = $('reg-name').value.trim();
    a.textContent = name ? name.charAt(0).toUpperCase() : '';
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
    if (state.regMode === 'edit') { renderProfile(); showApp('profile'); }
    else { showApp('feed'); renderFeed(); }
  });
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
  // Демо-гарантия: первая карточка всегда взаимная симпатия
  if (list.length && !list[0].p.likesYou) {
    for (var i = 1; i < list.length; i++) {
      if (list[i].p.likesYou) {
        var tmp = list[0]; list[0] = list[i]; list[i] = tmp; break;
      }
    }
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
  return '<article class="card' + (under ? ' under' : ' top') + '" data-id="' + p.id + '">' +
    '<div class="card__photo" style="' + gradientStyle(p.colors) + '">' +
      (p.photo ? '<img src="' + p.photo + '" alt="">' : '<div class="card__letter">' + p.name.charAt(0).toUpperCase() + '</div>') +
      '<div class="card__shade"></div>' +
      '<div class="card__name">' + p.name + ', ' + p.age +
        '<div class="card__city">' + p.city + '</div></div>' +
      '<div class="swipe-mark" data-mark="like">НРАВИТСЯ</div>' +
      '<div class="swipe-mark skip" data-mark="skip">ДАЛЬШЕ</div>' +
    '</div>' +
    '<div class="card__body">' +
      '<div class="match-badge">' + item.common.length + ' общих интересов</div>' +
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
  var common = commonInterests(p).slice(0, 3);
  $('match-pair').innerHTML =
    letterAvatarHTML(state.profile, 'overlay__ava') +
    letterAvatarHTML(p, 'overlay__ava');
  $('match-text').textContent = 'Вам и ' + p.name + ' понравились одни и те же вещи: ' +
    (common.length ? common.join(', ') : 'у вас похожие вкусы');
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
    return '<div class="list-item">' +
      letterAvatarHTML(p, 'list-item__ava') +
      '<div><div class="list-item__name">' + p.name + ', ' + p.age + '</div>' +
      '<div class="list-item__int">' + p.interests.join(', ') + '</div></div>' +
      '<button class="list-item__msg" data-id="' + p.id + '" aria-label="Написать">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-8 8H5l-2 2V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8z"/></svg>' +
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
      (p.bio ? '<div class="card__bio" style="margin-top:10px">' + p.bio + '</div>' : '') +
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
    if (p) { showToast('В рабочей версии откроется чат с ' + p.name); }
  });

  $('match-msg').addEventListener('click', function () {
    if (matchProfile) { showToast('В рабочей версии откроется чат с ' + matchProfile.name); }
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
    if (tg) { if (tg.ready) { tg.ready(); } if (tg.expand) { tg.expand(); } }
  } catch (e) { /* вне Telegram */ }

  loadState();
  buildRegChips();
  bindReg();
  bindApp();

  if (state.profile) { showApp('feed'); }
  else { openReg('new'); }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

})();
