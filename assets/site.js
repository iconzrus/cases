/* Портфолио: подсветка ветки схемы и жёлтый токен на хабе. Страница работает и без JS. */
(function () {
  'use strict';

  function centerIn(el, host) {
    var r = el.getBoundingClientRect();
    var h = host.getBoundingClientRect();
    return { x: r.left + r.width / 2 - h.left, y: r.top + r.height / 2 - h.top };
  }

  // Подсветка ветки при наведении и фокусе на задачу (дубль CSS-правил с :has)
  var boxes = document.querySelectorAll('.branches');
  Array.prototype.forEach.call(boxes, function (box) {
    var tasks = box.querySelectorAll('a.task');
    Array.prototype.forEach.call(tasks, function (task, i) {
      var path = box.querySelector('.br' + (i + 1));
      if (!path) { return; }
      var current = task.getAttribute('aria-current') === 'page';
      if (current) { path.classList.add('hot'); }
      task.addEventListener('mouseenter', function () { path.classList.add('hot'); });
      task.addEventListener('mouseleave', function () {
        if (!current) { path.classList.remove('hot'); }
      });
      task.addEventListener('focus', function () { path.classList.add('hot'); });
      task.addEventListener('blur', function () {
        if (!current) { path.classList.remove('hot'); }
      });
    });
  });

  // Токен: один проход по связи от интро к развилке; в покое стоит в центре развилки
  var flow = document.querySelector('.flow');
  var token = document.querySelector('.token');
  var intro = document.querySelector('.flow-intro');
  var gateway = document.querySelector('.gateway');
  if (!flow || !token || !intro || !gateway) { return; }

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (window.innerWidth < 1000) { return; }
  var fr = flow.getBoundingClientRect();
  var ir = intro.getBoundingClientRect();
  var gr = gateway.getBoundingClientRect();
  var y = gr.top + gr.height / 2 - fr.top;
  var to = { x: gr.left - fr.left - 14, y: y };
  var from = { x: ir.right - fr.left + 4, y: y };

  token.style.display = 'block';
  token.style.left = (to.x - 6) + 'px';
  token.style.top = (to.y - 6) + 'px';

  if (reduce) { return; }

  token.style.left = (from.x - 6) + 'px';
  token.style.top = (from.y - 6) + 'px';

  token.animate(
    [
      { transform: 'translate(0px, 0px)' },
      { transform: 'translate(' + (to.x - from.x) + 'px, ' + (to.y - from.y) + 'px)' }
    ],
    { duration: 1200, easing: 'ease-in-out', fill: 'forwards' }
  );
})();
