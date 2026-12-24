/* Galería privada de skins (/skins/). Los datos solo llegan si la cuenta está en la tabla "admins" (supabase/admin.sql). */
(function () {
  "use strict";
  var A = window.MCAuth, C = window.MCChar;
  var grid = document.getElementById("sk-grid"), msg = document.getElementById("sk-msg"), login = document.getElementById("sk-login");
  if (!A || !C || !grid) return;
  var loadedFor = null;

  function status(text, askLogin) {
    msg.textContent = text;
    login.hidden = !askLogin;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  // Devuelve la skin lista para el modelo: convierte las 64×32 antiguas a 64×64 y detecta brazos delgados
  function prepare(img) {
    var w = img.naturalWidth, h = img.naturalHeight, s = w / 64, legacy = h * 2 === w;
    var c = document.createElement("canvas");
    c.width = c.height = w;
    var x = c.getContext("2d");
    x.drawImage(img, 0, 0);
    if (legacy) {
      // Si la zona del sombrero es totalmente opaca, Minecraft no la muestra
      var hat = x.getImageData(32 * s, 0, 32 * s, 16 * s).data, opaque = true;
      for (var i = 3; i < hat.length; i += 4) if (hat[i] < 255) { opaque = false; break; }
      if (opaque) x.clearRect(32 * s, 0, 32 * s, 16 * s);
      // La pierna y el brazo izquierdos son el espejo de los derechos
      var mirror = function (sx, sy, pw, ph, dx, dy) {
        x.save();
        x.translate((dx + pw) * s, dy * s);
        x.scale(-1, 1);
        x.drawImage(img, sx * s, sy * s, pw * s, ph * s, 0, 0, pw * s, ph * s);
        x.restore();
      };
      [[0, 16, 16, 48], [40, 16, 32, 48]].forEach(function (m) {
        var sx = m[0], sy = m[1], dx = m[2], dy = m[3];
        mirror(sx + 4, sy, 4, 4, dx + 4, dy);            // arriba
        mirror(sx + 8, sy, 4, 4, dx + 8, dy);            // abajo
        mirror(sx + 8, sy + 4, 4, 12, dx, dy + 4);       // lados (intercambiados)
        mirror(sx + 4, sy + 4, 4, 12, dx + 4, dy + 4);   // frente
        mirror(sx, sy + 4, 4, 12, dx + 8, dy + 4);
        mirror(sx + 12, sy + 4, 4, 12, dx + 12, dy + 4); // espalda
      });
    }
    var slim = !legacy && x.getImageData(Math.floor(54 * s), Math.floor(20 * s), 1, 1).data[3] === 0;
    return { url: c.toDataURL("image/png"), slim: slim };
  }

  function drag(stage, model) {
    var start = null, base = 24, angle = 24;
    stage.addEventListener("pointerdown", function (e) { start = e.clientX; stage.setPointerCapture(e.pointerId); });
    stage.addEventListener("pointermove", function (e) {
      if (start === null) return;
      angle = base + (e.clientX - start) * 1.2;
      model.style.setProperty("--ry", angle + "deg");
    });
    function end() { start = null; base = angle; }
    stage.addEventListener("pointerup", end);
    stage.addEventListener("pointercancel", end);
  }

  function save(blob, name) {
    var url = URL.createObjectURL(blob), a = el("a");
    a.href = url;
    a.download = name.replace(/[\\/:*?"<>|]/g, "_") + ".png";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
  }

  function card(row) {
    var name = row.gamertag || row.username;
    var box = el("article", "sk-card"), stage = el("div", "sk-stage");
    box.appendChild(stage);
    box.appendChild(el("h2", "sk-name", row.gamertag || "Sin nametag"));
    box.appendChild(el("p", "sk-user", row.username));
    var btn = el("button", "pf-btn", row.skin_url ? "Descargar" : "Sin skin");
    btn.type = "button";
    btn.disabled = true;
    box.appendChild(btn);
    grid.appendChild(box);
    if (!row.skin_url) return;

    // Se descarga el archivo original una vez: sirve para el modelo y para el botón
    fetch(row.skin_url).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.blob();
    }).then(function (blob) {
      var url = URL.createObjectURL(blob), img = new Image();
      img.onload = function () {
        var skin = prepare(img);
        URL.revokeObjectURL(url);
        var fig = C.figura(skin.url, skin.slim);
        stage.appendChild(fig.el);
        stage.setAttribute("role", "img");
        stage.setAttribute("aria-label", "Skin de " + name);
        drag(stage, fig.el);
        btn.disabled = false;
        btn.addEventListener("click", function () { save(blob, name); });
      };
      img.onerror = function () { URL.revokeObjectURL(url); btn.textContent = "Skin dañada"; };
      img.src = url;
    }).catch(function () { btn.textContent = "No se pudo cargar"; });
  }

  function load() {
    var user = A.user();
    if (!user) {
      loadedFor = null;
      grid.textContent = "";
      return status("Inicia sesión con tu cuenta de administrador.", true);
    }
    if (loadedFor === user.id) return;
    var uid = loadedFor = user.id;
    grid.textContent = "";
    status("Cargando…");
    A.client().rpc("es_admin").then(function (res) {
      if (res.error) throw res.error;
      if (res.data !== true) return status("Esta sección es privada.");
      return A.client().rpc("admin_skins").then(function (r) {
        if (r.error) throw r.error;
        if (!A.user() || A.user().id !== uid) return;
        grid.textContent = "";
        r.data.forEach(card);
        status(r.data.length === 1 ? "1 jugador" : r.data.length + " jugadores");
      });
    }).catch(function () {
      loadedFor = null;
      status("No se pudo cargar. ¿Ya ejecutaste supabase/admin.sql en Supabase?");
    });
  }

  document.addEventListener("authchange", load);
  if (!A.configured) return status("Las cuentas no están activadas.");
  var stored = false;
  try { stored = Object.keys(localStorage).some(function (k) { return /^sb-.+-auth-token/.test(k); }); } catch (e) {}
  if (stored) A.ready().catch(function () { status("No se pudo conectar. Recarga la página."); });
  else load();
})();
