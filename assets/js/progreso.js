/* Progreso de CriftyVerse (/progreso/). Los objetivos viven en la base de datos (supabase/progreso.sql):
 * sin una cuenta de la tabla "admins" no se reciben ni se pueden cambiar. */
(function () {
  "use strict";
  var A = window.MCAuth;
  var gate = document.getElementById("pg-gate"), gateMsg = document.getElementById("pg-gate-msg");
  var login = document.getElementById("pg-login"), retry = document.getElementById("pg-retry");
  var panel = document.getElementById("pg-panel");
  if (!A || !panel) return;

  var REFRESH_MS = 15000;          // cada cuánto se traen los cambios de otros administradores
  var OPEN_KEY = "pgAbiertas";
  var uid = null;                  // cuenta para la que está pintado el panel
  var session = 0;                 // cambia al salir o cambiar de cuenta: invalida respuestas viejas
  var items = {}, cats = [], ui = null, error = "", loading = false;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  function showGate(text, opts) {
    opts = opts || {};
    session++;
    items = {}; cats = []; ui = null; error = ""; loading = false;
    panel.textContent = "";
    panel.hidden = true;
    gate.hidden = false;
    gateMsg.textContent = text;
    login.hidden = !opts.login;
    retry.hidden = !opts.retry;
    document.title = "Minecrifty";
  }

  function denied(e) { return !!e && (e.code === "42501" || e.message === "sin_permiso"); }
  function pending() { return Object.keys(items).filter(function (k) { return items[k].saving; }).length; }

  /* ---------------- Pintado ---------------- */
  function openSet() {
    try { return JSON.parse(localStorage.getItem(OPEN_KEY)) || []; } catch (e) { return []; }
  }

  function build(rows) {
    panel.textContent = "";
    items = {}; cats = [];
    var hero = el("section", "pg-hero");
    hero.innerHTML =
      '<h1>Progreso de CriftyVerse</h1><p class="pg-pct"><span></span><small>%</small></p><p class="pg-count"></p>' +
      '<div class="pg-bar" role="progressbar" aria-label="Progreso total" aria-valuemin="0" aria-valuemax="100"><div class="pg-fill"></div></div>' +
      '<p class="pg-done" hidden>✦ 100% completado. ¡CriftyVerse está listo!</p>';
    var status = el("div", "pg-status");
    var statusText = el("span");
    statusText.setAttribute("role", "status");
    var again = el("button", "pf-btn", "Reintentar");
    again.type = "button";
    again.addEventListener("click", function () { error = ""; refresh(); });
    status.appendChild(statusText);
    status.appendChild(again);
    panel.appendChild(hero);
    panel.appendChild(status);
    ui = {
      hero: hero, num: hero.querySelector(".pg-pct span"), count: hero.querySelector(".pg-count"),
      bar: hero.querySelector(".pg-bar"), fill: hero.querySelector(".pg-fill"), done: hero.querySelector(".pg-done"),
      status: status, statusText: statusText, again: again
    };

    var open = openSet(), byOrder = {};
    rows.forEach(function (row) {
      var cat = byOrder[row.categoria_orden];
      if (!cat) {
        var box = el("details", "pg-cat");
        box.open = open.indexOf(row.categoria_orden) >= 0;
        var head = el("summary"), badge = el("span", "pg-badge"), mini = el("span", "pg-mini"), fill = el("i");
        head.appendChild(el("h2", "", row.categoria));
        head.appendChild(badge);
        mini.appendChild(fill);
        head.appendChild(mini);
        var list = el("ul", "pg-list");
        box.appendChild(head);
        box.appendChild(list);
        box.addEventListener("toggle", function () {
          var n = row.categoria_orden, now = openSet().filter(function (x) { return x !== n; });
          if (box.open) now.push(n);
          try { localStorage.setItem(OPEN_KEY, JSON.stringify(now)); } catch (e) {}
        });
        panel.appendChild(box);
        cat = byOrder[row.categoria_orden] = { box: box, list: list, badge: badge, fill: fill, ids: [] };
        cats.push(cat);
      }
      var li = el("li"), label = el("label", "pg-item"), check = el("input");
      check.type = "checkbox";
      label.appendChild(check);
      label.appendChild(el("span", "", row.texto));
      li.appendChild(label);
      cat.list.appendChild(li);
      cat.ids.push(row.id);
      // value: lo que se ve; saved: lo confirmado por la base de datos; rev: cambia con cada edición o guardado
      var it = items[row.id] = { value: row.hecho, saved: row.hecho, saving: false, rev: 0, check: check, label: label };
      check.addEventListener("change", function () {
        it.value = check.checked;
        it.rev++;
        error = "";
        paint();
        save(row.id, it);
      });
    });
    gate.hidden = true;
    panel.hidden = false;
    document.title = "Progreso de CriftyVerse — Minecrifty";
    paint();
  }

  function paint() {
    var total = 0, done = 0;
    cats.forEach(function (cat) {
      var n = 0;
      cat.ids.forEach(function (id) {
        var it = items[id];
        it.check.checked = it.value;
        it.label.classList.toggle("is-saving", it.saving);
        if (it.value) n++;
      });
      var full = n === cat.ids.length;
      cat.box.classList.toggle("is-complete", full);
      cat.badge.textContent = (full ? "✓ Completa " : "Pendiente ") + n + "/" + cat.ids.length;
      cat.fill.style.width = (n / cat.ids.length * 100) + "%";
      total += cat.ids.length;
      done += n;
    });
    var exact = total ? done / total * 100 : 0;
    var pct = Math.floor(exact);   // hacia abajo: nunca dice 100 % si falta algo
    var complete = total > 0 && done === total;
    ui.num.textContent = pct;
    ui.count.textContent = done + " / " + total + " objetivos completados";
    ui.fill.style.width = exact + "%";
    ui.bar.setAttribute("aria-valuenow", pct);
    ui.done.hidden = !complete;
    ui.hero.classList.toggle("is-complete", complete);
    var saving = pending();
    ui.status.classList.toggle("is-error", !!error);
    ui.statusText.textContent = error || (saving ? "Guardando…" : "Todos los cambios están guardados");
    ui.again.hidden = !error;
  }

  /* ---------------- Guardado: una petición a la vez por objetivo, gana el último clic ---------------- */
  function save(id, it) {
    if (it.saving || it.value === it.saved) return;
    var sent = it.value, mine = session;
    it.saving = true;
    paint();
    A.client().rpc("verse_marcar", { p_id: id, p_hecho: sent }).then(function (res) {
      if (res.error) throw res.error;
      if (mine !== session) return;
      it.saving = false;
      it.saved = sent;
      it.rev++;
      paint();
      save(id, it);   // por si se volvió a pulsar mientras se guardaba
    }).catch(function (e) {
      if (mine !== session) return;
      if (denied(e)) return showGate("Esta página no está disponible para tu cuenta.");
      it.saving = false;
      it.value = it.saved;   // la casilla vuelve a lo que hay de verdad en la base de datos
      it.rev++;
      error = "No se guardó un cambio. Revisa tu conexión y vuelve a marcarlo.";
      paint();
    });
  }

  /* ---------------- Carga y sincronización ---------------- */
  function refresh() {
    if (!uid || loading) return;
    var mine = session, first = !ui, revs = {};
    Object.keys(items).forEach(function (k) { revs[k] = items[k].rev; });
    loading = true;
    A.client().rpc("verse_lista").then(function (res) {
      if (res.error) throw res.error;
      if (mine !== session) return;
      loading = false;
      var rows = res.data || [];
      if (!rows.length) return showGate("No hay objetivos. Ejecuta supabase/progreso.sql en Supabase.", { retry: true });
      if (first) return build(rows);
      rows.forEach(function (row) {
        var it = items[row.id];
        // no se pisa un objetivo que se editó mientras llegaba esta respuesta
        if (it && !it.saving && it.rev === revs[row.id]) it.value = it.saved = row.hecho;
      });
      paint();
    }).catch(function (e) {
      if (mine !== session) return;
      loading = false;
      if (denied(e)) return showGate("Esta página no está disponible para tu cuenta.");
      if (first) return showGate("No se pudo cargar. Revisa tu conexión (o ejecuta supabase/progreso.sql).", { retry: true });
      error = "Sin conexión: puede que no estés viendo los últimos cambios.";
      paint();
    });
  }

  function onAuth() {
    var user = A.user();
    if (!user) {
      uid = null;
      return showGate("Inicia sesión para continuar.", { login: true });
    }
    if (uid === user.id && (ui || loading)) return;   // renovación de la sesión: no hay que repintar
    uid = user.id;
    showGate("Comprobando acceso…");
    refresh();
  }

  retry.addEventListener("click", function () { showGate("Comprobando acceso…"); refresh(); });
  setInterval(function () { if (!document.hidden && ui) refresh(); }, REFRESH_MS);
  document.addEventListener("visibilitychange", function () { if (!document.hidden && ui) refresh(); });
  window.addEventListener("beforeunload", function (e) {
    if (!pending()) return;
    e.preventDefault();
    e.returnValue = "";
  });

  document.addEventListener("authchange", onAuth);
  if (!A.configured) return showGate("Las cuentas no están activadas.");
  var stored = false;
  try { stored = Object.keys(localStorage).some(function (k) { return /^sb-.+-auth-token/.test(k); }); } catch (e) {}
  if (stored) A.ready().catch(function () { showGate("No se pudo conectar. Recarga la página."); });
  else onAuth();
})();
