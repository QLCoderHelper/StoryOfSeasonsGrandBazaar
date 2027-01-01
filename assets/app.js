(function () {
  "use strict";

  var D = window.GAME_DATA;
  if (!D) return;

  var STORE = "sosgb.todo.v1";
  var state = { checked: {}, filter: "all", query: "", openAll: false };

  try {
    var raw = localStorage.getItem(STORE);
    if (raw) {
      var saved = JSON.parse(raw);
      if (saved && saved.checked) state.checked = saved.checked;
    }
  } catch (e) {}

  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify({ checked: state.checked, at: Date.now() }));
    } catch (e) {}
  }

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function detailKey(taskId, groupName, item, shared) {
    return (shared || taskId) + "::" + groupName + "::" + item;
  }

  /* ---------- build ---------- */
  var sectionsEl = $("#sections");
  var allTasks = [];
  var allItems = [];

  D.sections.forEach(function (sec) {
    var section = document.createElement("section");
    section.className = "section";
    section.dataset.section = sec.id;

    var head = document.createElement("div");
    head.className = "section-head";
    head.innerHTML =
      '<h2>' + esc(sec.title) + '</h2><span class="bar"></span>' +
      '<span class="count" data-count="' + sec.id + '"></span>';
    section.appendChild(head);

    if (sec.blurb) {
      var blurb = document.createElement("p");
      blurb.className = "section-blurb";
      blurb.textContent = sec.blurb;
      section.appendChild(blurb);
    }

    sec.tasks.forEach(function (task) {
      allTasks.push(task);
      section.appendChild(renderTask(task, sec));
    });

    sectionsEl.appendChild(section);
  });

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function renderTask(task, sec) {
    var card = document.createElement("article");
    card.className = "task";
    card.dataset.task = task.id;
    card.dataset.search = (task.title + " " + task.desc + " " + (task.tips || []).join(" ")).toLowerCase();

    var tierLabel = { platinum: "白金", gold: "金", silver: "银", bronze: "铜" }[task.tier] || "";

    var row = document.createElement("div");
    row.className = "task-row";

    var tier = document.createElement("span");
    tier.className = "tier tier--" + task.tier;
    tier.textContent = tierLabel;
    row.appendChild(tier);

    var label = document.createElement("label");
    label.className = "check";
    var cb = document.createElement("input");
    cb.type = "checkbox";
    cb.id = "cb-" + task.id;
    cb.dataset.id = task.id;
    cb.checked = !!state.checked[task.id];
    cb.setAttribute("aria-label", "标记完成：" + task.title);
    label.appendChild(cb);
    label.appendChild(document.createElement("span"));
    row.appendChild(label);

    var body = document.createElement("div");
    body.className = "task-body";

    var h = document.createElement("h2");
    h.className = "task-title";
    h.innerHTML =
      '<span class="task-no">#' + task.no + '</span>' + esc(task.title) +
      '<span class="pct">' + task.pct + "%</span>";
    body.appendChild(h);

    var desc = document.createElement("p");
    desc.className = "task-desc";
    desc.textContent = task.desc;
    body.appendChild(desc);

    if (task.tips && task.tips.length) {
      var ul = document.createElement("ul");
      ul.className = "tips";
      task.tips.forEach(function (t) {
        var li = document.createElement("li");
        li.textContent = t;
        ul.appendChild(li);
      });
      body.appendChild(ul);
    }

    if (task.detail) body.appendChild(renderDetail(task));

    row.appendChild(body);
    card.appendChild(row);

    cb.addEventListener("change", function () {
      if (cb.checked) state.checked[task.id] = true;
      else delete state.checked[task.id];
      save();
      update();
    });

    return card;
  }

  function renderDetail(task) {
    var wrap = document.createElement("div");
    var d = document.createElement("div");
    d.className = "detail";
    d.id = "detail-" + task.id;
    d.hidden = true;

    var note = document.createElement("p");
    note.className = "detail-note";
    note.textContent = task.detail.note || "";
    d.appendChild(note);

    task.detail.groups.forEach(function (group) {
      var g = document.createElement("div");
      g.className = "detail-group";

      var gh = document.createElement("div");
      gh.className = "detail-group-head";
      gh.innerHTML = esc(group.name) + '<span class="mini" data-group-count="' + task.id + "|" + esc(group.name) + '"></span>';
      g.appendChild(gh);

      var items = document.createElement("div");
      items.className = "detail-items";

      var shared = task.detail.shared || null;
      group.items.forEach(function (raw) {
        var name = typeof raw === "string" ? raw : raw.n;
        var cond = typeof raw === "string" ? "" : (raw.c || "");
        var key = detailKey(task.id, group.name, name, shared);
        allItems.push({ key: key, task: task.id, group: group.name, item: name, cond: cond });

        var lab = document.createElement("label");
        lab.className = cond ? "item has-cond" : "item";
        lab.dataset.search = (name + " " + cond).toLowerCase();
        var inp = document.createElement("input");
        inp.type = "checkbox";
        inp.dataset.key = key;
        inp.checked = !!state.checked[key];
        inp.addEventListener("change", function () {
          if (inp.checked) state.checked[key] = true;
          else delete state.checked[key];
          save();
          update();
        });
        var span = document.createElement("span");
        span.className = "item-name";
        span.textContent = name;
        lab.appendChild(inp);
        lab.appendChild(span);
        if (cond) {
          var cspan = document.createElement("span");
          cspan.className = "cond";
          cspan.textContent = cond;
          lab.appendChild(cspan);
        }
        items.appendChild(lab);
      });

      g.appendChild(items);
      d.appendChild(g);
    });

    var btn = document.createElement("button");
    btn.className = "detail-toggle";
    btn.type = "button";
    btn.dataset.toggle = task.id;
    btn.setAttribute("aria-expanded", "false");
    btn.innerHTML = '<span class="arrow">›</span><span class="label">明细清单</span>';

    btn.addEventListener("click", function () {
      var open = d.hidden;
      d.hidden = !open;
      btn.setAttribute("aria-expanded", String(open));
      btn.querySelector(".arrow").style.transform = open ? "rotate(90deg)" : "";
      btn.querySelector(".label").textContent = open ? "收起明细" : "明细清单";
    });

    wrap.appendChild(btn);
    wrap.appendChild(d);
    return wrap;
  }

  /* 旧版本 key（未分组共享时）迁移到新 key，避免升级后勾选丢失 */
  (function migrateLegacy() {
    var changed = false;
    allItems.forEach(function (i) {
      var legacy = i.task + "::" + i.group + "::" + i.item;
      if (legacy !== i.key && state.checked[legacy]) {
        if (!state.checked[i.key]) { state.checked[i.key] = true; changed = true; }
      }
    });
    if (changed) save();
  })();

  /* ---------- update ---------- */
  var RING_LEN = 2 * Math.PI * 52;

  function update() {
    var baseTotal = allTasks.length;
    var baseDone = allTasks.filter(function (t) { return state.checked[t.id]; }).length;

    // platinum
    var platinum = baseDone === baseTotal;
    var total = baseTotal + 1;
    var done = baseDone + (platinum ? 1 : 0);
    var pcb = $("#cb-t1");
    if (pcb) {
      pcb.checked = platinum;
      pcb.disabled = !platinum;
    }
    var pc = $('.task--platinum');
    if (pc) pc.classList.toggle("is-done", platinum);

    var pct = total ? done / total : 0;
    var ring = $("#ringFg");
    if (ring) {
      ring.style.strokeDasharray = RING_LEN;
      ring.style.strokeDashoffset = String(RING_LEN * (1 - pct));
      ring.style.stroke = pct >= 1 ? "var(--platinum)" : "var(--sage)";
    }
    var rl = $("#ringLabel");
    if (rl) rl.textContent = Math.round(pct * 100) + "%";
    var cm = $("#countMain");
    if (cm) cm.textContent = done + " / " + total;

    var seenKey = {};
    var dTotal = 0, dDone = 0;
    allItems.forEach(function (i) {
      if (seenKey[i.key]) return;
      seenKey[i.key] = 1; dTotal++;
      if (state.checked[i.key]) dDone++;
    });
    var cd = $("#countDetail");
    if (cd) cd.textContent = "明细 " + dDone + " / " + dTotal;

    // group counters
    $$("[data-group-count]").forEach(function (el) {
      var parts = el.dataset.groupCount.split("|");
      var tid = parts[0], gname = parts[1];
      var list = allItems.filter(function (i) { return i.task === tid && i.group === gname; });
      var gseen = {}, gn = 0, gc = 0;
      list.forEach(function (i) {
        if (gseen[i.key]) return;
        gseen[i.key] = 1; gn++;
        if (state.checked[i.key]) gc++;
      });
      el.textContent = gc + "/" + gn;
    });

    // per task class + detail completeness hint
    allTasks.forEach(function (t) {
      var card = $('.task[data-task="' + t.id + '"]');
      if (card) card.classList.toggle("is-done", !!state.checked[t.id]);
    });

    // section counters
    D.sections.forEach(function (sec) {
      var el = $('[data-count="' + sec.id + '"]');
      if (!el) return;
      var d = sec.tasks.filter(function (t) { return state.checked[t.id]; }).length;
      el.textContent = d + "/" + sec.tasks.length;
    });

    applyFilter();
  }

  function applyFilter() {
    var q = state.query.trim().toLowerCase();
    var visibleTotal = 0;

    D.sections.forEach(function (sec) {
      var sectionEl = $('[data-section="' + sec.id + '"]');
      var anyVisible = false;

      sec.tasks.forEach(function (t) {
        var card = $('.task[data-task="' + t.id + '"]');
        if (!card) return;
        var isDone = !!state.checked[t.id];
        var passFilter =
          state.filter === "all" ||
          (state.filter === "todo" && !isDone) ||
          (state.filter === "done" && isDone);

        var passQuery = true;
        if (q) {
          var hay = card.dataset.search || "";
          var itemHit = $$(".item", card).some(function (el) {
            return (el.dataset.search || "").indexOf(q) !== -1;
          });
          passQuery = hay.indexOf(q) !== -1 || itemHit;
          if (itemHit) {
            var det = $(".detail", card);
            var btn = $(".detail-toggle", card);
            if (det && det.hidden) {
              det.hidden = false;
              btn.setAttribute("aria-expanded", "true");
              btn.querySelector(".arrow").style.transform = "rotate(90deg)";
              btn.querySelector(".label").textContent = "收起明细";
            }
          }
        }

        var show = passFilter && passQuery;
        card.classList.toggle("is-hidden", !show);
        if (show) { anyVisible = true; visibleTotal++; }
      });

      if (sectionEl) sectionEl.style.display = anyVisible ? "" : "none";
    });

    // platinum band always visible unless filter says otherwise
    var band = $(".platinum-band");
    if (band) {
      var pDone = allTasks.length > 0 && allTasks.every(function (t) { return state.checked[t.id]; });
      var bandShow = !q && (state.filter === "all" || (state.filter === "done" && pDone) || (state.filter === "todo" && !pDone));
      band.style.display = bandShow ? "" : "none";
    }

    var empty = $(".empty");
    if (!empty) {
      empty = document.createElement("p");
      empty.className = "empty";
      empty.textContent = q ? "没有匹配「" + state.query + "」的内容" : "这里暂时没有条目";
      $("main").appendChild(empty);
    }
    empty.classList.toggle("is-on", visibleTotal === 0);
  }

  /* ---------- controls ---------- */
  $$(".chip").forEach(function (chip) {
    chip.addEventListener("click", function () {
      $$(".chip").forEach(function (c) {
        c.classList.remove("is-on");
        c.setAttribute("aria-selected", "false");
      });
      chip.classList.add("is-on");
      chip.setAttribute("aria-selected", "true");
      state.filter = chip.dataset.filter;
      applyFilter();
    });
  });

  var searchEl = $("#search");
  if (searchEl) {
    var timer = null;
    searchEl.addEventListener("input", function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        state.query = searchEl.value;
        applyFilter();
      }, 110);
    });
  }

  var toggleAll = $("#toggleAllDetail");
  if (toggleAll) {
    toggleAll.addEventListener("click", function () {
      state.openAll = !state.openAll;
      $$(".detail-toggle").forEach(function (btn) {
        var id = btn.dataset.toggle;
        var det = $("#detail-" + id);
        det.hidden = !state.openAll;
        btn.setAttribute("aria-expanded", String(state.openAll));
        btn.querySelector(".arrow").style.transform = state.openAll ? "rotate(90deg)" : "";
        btn.querySelector(".label").textContent = state.openAll ? "收起明细" : "明细清单";
      });
      toggleAll.textContent = state.openAll ? "收起全部明细" : "展开全部明细";
    });
  }

  var reset = $("#reset");
  if (reset) {
    reset.addEventListener("click", function () {
      if (!confirm("清空所有打卡进度？此操作不可撤销。")) return;
      state.checked = {};
      save();
      $$('input[type="checkbox"]').forEach(function (cb) { cb.checked = false; });
      update();
      toast("进度已清空");
    });
  }

  var toastTimer = null;
  function toast(msg) {
    var el = $("#toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("is-on"); }, 1800);
  }

  update();

  /* ---------- PWA ---------- */
  var localHost = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  if ("serviceWorker" in navigator && (location.protocol === "https:" || localHost)) {
    window.addEventListener("load", function () {
      var reg = function () {
        navigator.serviceWorker.register("sw.js").catch(function () {});
      };
      if ("requestIdleCallback" in window) requestIdleCallback(reg, { timeout: 2500 });
      else setTimeout(reg, 1200);
    });
  }
})();
