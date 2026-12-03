"use strict";

/* ГрузПуть: калькулятор машины (порт v2 app.js: calculator + drawing only). */
(function () {
  var SCALE_X = 40;
  var SCALE_Y = 40;
  var BODY_LEFT = 44;
  var BODY_BOTTOM = 130;
  var WHEEL_BACK_OFFSET = 34;
  var DIM_OFFSET = 6;
  var BOX_SIZE = 18;
  var BOX_GAP = 4;
  var BOX_INSET = 6;

  var root = document.querySelector("[data-gp-calc]");
  if (!root) {
    return;
  }

  var config;
  try {
    config = JSON.parse(root.getAttribute("data-gp-calc"));
  } catch (e) {
    return;
  }

  var MACHINES = config.machines || {};
  var MOVER_RATE = Number(config.moverRate) || 600;
  var LIMITS = {
    hours: [
      Number(config.hoursMin) || 2,
      Number(config.hoursMax) || 24,
    ],
    movers: [
      Number(config.moversMin) || 0,
      Number(config.moversMax) || 4,
    ],
  };
  var ANCHOR = config.formAnchor || "zayavka";

  var state = { machine: "gazelle", hours: 2, movers: 0 };

  function fmt(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00A0") + "\u00A0₽";
  }

  function px(meters, scale) {
    return Math.round(meters * scale * 10) / 10;
  }

  function setAttr(id, name, value) {
    var el = root.querySelector("#" + id);
    if (el) {
      el.setAttribute(name, value);
    }
  }

  function renderDrawing() {
    var m = MACHINES[state.machine];
    if (!m) {
      return;
    }
    var w = px(m.length, SCALE_X);
    var h = px(m.height, SCALE_Y);
    var right = BODY_LEFT + w;
    var top = BODY_BOTTOM - h;

    var body = root.querySelector("#dwg-body");
    if (body) {
      body.setAttribute("x", BODY_LEFT);
      body.setAttribute("y", top);
      body.setAttribute("width", w);
      body.setAttribute("height", h);
      body.style.x = BODY_LEFT + "px";
      body.style.y = top + "px";
      body.style.width = w + "px";
      body.style.height = h + "px";
    }

    var rearX = right - WHEEL_BACK_OFFSET;
    var wheel = root.querySelector("#dwg-wheel-rear");
    var hub = root.querySelector("#dwg-hub-rear");
    if (wheel) {
      wheel.setAttribute("cx", rearX);
      wheel.style.cx = rearX + "px";
    }
    if (hub) {
      hub.setAttribute("cx", rearX);
      hub.style.cx = rearX + "px";
    }

    setAttr("dwg-ext-l", "x1", BODY_LEFT);
    setAttr("dwg-ext-l", "y1", top - 2);
    setAttr("dwg-ext-r", "x1", right);
    setAttr("dwg-ext-r", "y1", top - 2);
    setAttr("dwg-dim-top", "x1", BODY_LEFT);
    setAttr("dwg-dim-top", "x2", right);
    setAttr("dwg-tick-tl", "x1", BODY_LEFT - 3);
    setAttr("dwg-tick-tl", "x2", BODY_LEFT + 3);
    setAttr("dwg-tick-tr", "x1", right - 3);
    setAttr("dwg-tick-tr", "x2", right + 3);

    var lenLabel = root.querySelector("#dwg-len");
    if (lenLabel) {
      lenLabel.setAttribute("x", (BODY_LEFT + right) / 2);
      lenLabel.textContent = String(m.length).replace(".", ",") + " м";
    }

    var dimX = right + DIM_OFFSET;
    setAttr("dwg-ext-t", "x1", right);
    setAttr("dwg-ext-t", "y1", top);
    setAttr("dwg-ext-t", "y2", top);
    setAttr("dwg-ext-t", "x2", dimX + 1);
    setAttr("dwg-ext-b", "x1", right);
    setAttr("dwg-ext-b", "x2", dimX + 1);
    setAttr("dwg-dim-right", "x1", dimX);
    setAttr("dwg-dim-right", "x2", dimX);
    setAttr("dwg-dim-right", "y1", top);
    setAttr("dwg-tick-rt", "x1", dimX - 2.5);
    setAttr("dwg-tick-rt", "x2", dimX + 2.5);
    setAttr("dwg-tick-rt", "y1", top - 3.5);
    setAttr("dwg-tick-rt", "y2", top + 3.5);
    setAttr("dwg-tick-rb", "x1", dimX - 2.5);
    setAttr("dwg-tick-rb", "x2", dimX + 2.5);

    var heightLabel = root.querySelector("#dwg-height");
    if (heightLabel) {
      var midY = (top + BODY_BOTTOM) / 2;
      heightLabel.setAttribute("x", dimX + 7);
      heightLabel.setAttribute("y", midY);
      heightLabel.setAttribute(
        "transform",
        "rotate(-90 " + (dimX + 7) + " " + midY + ")"
      );
      heightLabel.textContent = String(m.height).replace(".", ",") + " м";
    }
  }

  function renderBoxes() {
    var m = MACHINES[state.machine];
    if (!m) {
      return;
    }
    var w = px(m.length, SCALE_X);
    var h = px(m.height, SCALE_Y);
    var innerW = w - BOX_INSET * 2;
    var innerH = h - BOX_INSET * 2;
    var step = BOX_SIZE + BOX_GAP;
    var cols = Math.max(1, Math.floor((innerW + BOX_GAP) / step));
    var rows = Math.max(1, Math.floor((innerH + BOX_GAP) / step));

    var group = root.querySelector("#dwg-boxes");
    if (!group) {
      return;
    }
    group.textContent = "";
    var NS = "http://www.w3.org/2000/svg";
    var i = 0;
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var rect = document.createElementNS(NS, "rect");
        rect.setAttribute("class", "dwg-box");
        rect.setAttribute("x", BODY_LEFT + BOX_INSET + c * step);
        rect.setAttribute("y", BODY_BOTTOM - h + BOX_INSET + r * step);
        rect.setAttribute("width", BOX_SIZE);
        rect.setAttribute("height", BOX_SIZE);
        rect.style.transitionDelay = i * 40 + "ms";
        group.appendChild(rect);
        i++;
      }
    }
    group.getBoundingClientRect();
  }

  function revealBoxes() {
    var boxes = root.querySelectorAll("#dwg-boxes .dwg-box");
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        boxes.forEach(function (box) {
          box.classList.add("is-shown");
        });
      });
    });
  }

  function updatePrice() {
    var m = MACHINES[state.machine];
    if (!m) {
      return;
    }
    var total = m.rate * state.hours + MOVER_RATE * state.movers * state.hours;
    var price = root.querySelector("#calc-price");
    if (price) {
      price.textContent = fmt(total);
    }
  }

  function renderAll() {
    renderDrawing();
    renderBoxes();
    revealBoxes();
    updatePrice();
    var m = MACHINES[state.machine];
    var volume = root.querySelector("#calc-volume");
    if (m && volume) {
      volume.textContent = m.volumeText;
    }
  }

  function setMachine(key) {
    if (!MACHINES[key] || key === state.machine) {
      return;
    }
    state.machine = key;
    root.querySelectorAll(".calc-seg").forEach(function (btn) {
      var active = btn.dataset.machine === key;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
    renderAll();
  }

  function changeStep(field, dir) {
    var limits = LIMITS[field];
    if (!limits) {
      return;
    }
    state[field] = Math.min(limits[1], Math.max(limits[0], state[field] + dir));
    var val = root.querySelector("#" + field + "-val");
    if (val) {
      val.textContent = state[field];
    }
    updatePrice();
  }

  function initCalculator() {
    root.querySelectorAll(".calc-seg").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setMachine(btn.dataset.machine);
      });
    });
    root.querySelectorAll(".stepper-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        changeStep(btn.dataset.step, Number(btn.dataset.dir));
      });
    });

    var orderBtn = root.querySelector("#calc-order");
    if (orderBtn) {
      orderBtn.addEventListener("click", function () {
        var m = MACHINES[state.machine];
        if (!m) {
          return;
        }
        var total = m.rate * state.hours + MOVER_RATE * state.movers * state.hours;
        var comment = document.querySelector(
          '.wpcf7 textarea[name="your-comment"]'
        );
        if (comment) {
          comment.value =
            "Машина: " + m.label + ", часов: " + state.hours +
            ", грузчиков: " + state.movers + ", примерно " + fmt(total);
        }
        var anchor = document.getElementById(ANCHOR);
        if (anchor) {
          anchor.scrollIntoView({ behavior: "smooth" });
        }
        var name = document.querySelector('.wpcf7 input[name="your-name"]');
        if (name) {
          name.focus({ preventScroll: true });
        }
      });
    }

    var localAnchor = document.getElementById(ANCHOR);
    if (localAnchor) {
      document.querySelectorAll('a[href$="#zayavka"]').forEach(function (a) {
        a.href = "#" + ANCHOR;
      });
    }

    renderAll();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initCalculator);
  } else {
    initCalculator();
  }
})();
