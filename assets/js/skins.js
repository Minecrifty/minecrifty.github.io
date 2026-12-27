/* Galería privada de skins (/skins/). Los datos solo llegan si la cuenta está en la tabla "admins" (supabase/admin.sql). */
(function () {
  "use strict";
  var A = window.MCAuth;
  var grid = document.getElementById("sk-grid"), msg = document.getElementById("sk-msg"), login = document.getElementById("sk-login");
  if (!A || !grid) return;
  var loadedFor = null;
  var box_ = document.getElementById("sk-sort-box"), sort = document.getElementById("sk-sort");
  var cards = []; // en el orden en que llegan: del más reciente al más antiguo

  // nametag y usuario se comparan sin distinguir mayúsculas ni acentos; quien no tiene nametag va al final
  function texto(a, b) { return a.localeCompare(b, "es", { sensitivity: "base", numeric: true }); }
  function porNametag(a, b, dir) {
    var x = a.row.gamertag, y = b.row.gamertag;
    if (!x || !y) return (x ? 0 : 1) - (y ? 0 : 1);
    return texto(x, y) * dir;
  }
  var ORDEN = {
    nuevos: function (a, b) { return a.i - b.i; },
    viejos: function (a, b) { return b.i - a.i; },
    nametag: function (a, b) { return porNametag(a, b, 1); },
    "nametag-z": function (a, b) { return porNametag(a, b, -1); },
    usuario: function (a, b) { return texto(a.row.username || "", b.row.username || ""); },
    conskin: function (a, b) { return !!b.row.skin_url - !!a.row.skin_url || a.i - b.i; },
    sinskin: function (a, b) { return !!a.row.skin_url - !!b.row.skin_url || a.i - b.i; }
  };
  function ordenar() {
    cards.slice().sort(ORDEN[sort.value] || ORDEN.nuevos).forEach(function (c) { grid.appendChild(c.box); });
  }
  try { var guardado = localStorage.getItem("skOrden"); if (ORDEN[guardado]) sort.value = guardado; } catch (e) {}
  sort.addEventListener("change", function () {
    try { localStorage.setItem("skOrden", sort.value); } catch (e) {}
    ordenar();
  });
  function vaciar() { if (observer) observer.disconnect(); grid.textContent = ""; cards = []; box_.hidden = true; }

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
    return { tex: c, slim: slim };
  }

  /* ---------------- Modelo 3D en un solo canvas ----------------
     Antes cada jugador era un modelo CSS de ~70 capas con filtros y la página se trababa. Ahora se dibuja
     una imagen por jugador y solo se vuelve a dibujar al girarlo. */
  var U = 6, ANCHO = 132, ALTO = 220;                    // píxeles de pantalla por píxel de skin y tamaño del lienzo
  var RAD = Math.PI / 180, COS_X = Math.cos(-9 * RAD), SIN_X = Math.sin(-9 * RAD);
  var LUZ = [1, 0.85, 0.8, 0.88, 1.12, 0.6];             // frente, espalda, derecha, izquierda, arriba, abajo

  // Copias de la skin ya sombreadas (una por tipo de cara), para no aplicar filtros al dibujar
  function sombrear(tex) {
    return LUZ.map(function (k) {
      if (k === 1) return tex;
      var c = document.createElement("canvas");
      c.width = c.height = tex.width;
      var x = c.getContext("2d");
      x.drawImage(tex, 0, 0);
      x.globalCompositeOperation = "source-atop";
      x.fillStyle = k < 1 ? "rgba(0,0,0," + (1 - k) + ")" : "rgba(255,255,255," + (k - 1) / 2 + ")";
      x.fillRect(0, 0, c.width, c.height);
      return c;
    });
  }

  // Partes del cuerpo: posición, tamaño, origen en la skin de la capa base y de la exterior, y cuánto sobresale esta
  function partes(slim) {
    var a = slim ? 3 : 4;
    return [
      [4, 20, 4, 12, 4, 0, 16, 0, 32, 0.5],        // pierna derecha
      [8, 20, 4, 12, 4, 16, 48, 0, 48, 0.5],       // pierna izquierda
      [4, 8, 8, 12, 4, 16, 16, 16, 32, 0.5],       // cuerpo
      [4 - a, 8, a, 12, 4, 40, 16, 40, 32, 0.5],   // brazo derecho
      [12, 8, a, 12, 4, 32, 48, 48, 48, 0.5],      // brazo izquierdo
      [4, 0, 8, 8, 8, 0, 0, 32, 0, 1]              // cabeza
    ];
  }

  function pintar(cv, tonos, slim, giro) {
    var ctx = cv.getContext("2d"), k = cv.width / ANCHO, s = tonos[0].width / 64;
    var cos = Math.cos(giro * RAD), sin = Math.sin(giro * RAD);
    // gira un vector (primero en Y y luego la inclinación en X) y devuelve [x, y, profundidad]
    function rot(x, y, z) {
      var x1 = x * cos + z * sin, z1 = z * cos - x * sin;
      return [x1, y * COS_X - z1 * SIN_X, y * SIN_X + z1 * COS_X];
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.imageSmoothingEnabled = false;

    function prisma(cx, cy, w, h, d, ox, oy, infl) {
      var a = (w + infl) / 2, b = (h + infl) / 2, c = (d + infl) / 2, A2 = 2 * a, B2 = 2 * b, C2 = 2 * c;
      // normal, esquina superior izquierda, eje horizontal, eje vertical y zona de la skin de cada cara
      [
        [[0, 0, 1], [-a, -b, c], [A2, 0, 0], [0, B2, 0], ox + d, oy + d, w, h],
        [[0, 0, -1], [a, -b, -c], [-A2, 0, 0], [0, B2, 0], ox + 2 * d + w, oy + d, w, h],
        [[-1, 0, 0], [-a, -b, -c], [0, 0, C2], [0, B2, 0], ox, oy + d, d, h],
        [[1, 0, 0], [a, -b, c], [0, 0, -C2], [0, B2, 0], ox + d + w, oy + d, d, h],
        [[0, -1, 0], [-a, -b, -c], [A2, 0, 0], [0, 0, C2], ox + d, oy, w, d],
        [[0, 1, 0], [-a, b, c], [A2, 0, 0], [0, 0, -C2], ox + d + w, oy, w, d]
      ].forEach(function (f, i) {
        if (rot(f[0][0], f[0][1], f[0][2])[2] <= 0.001) return;   // cara que mira hacia atrás
        var o = rot(cx + f[1][0], cy + f[1][1], f[1][2]), u = rot(f[2][0], f[2][1], f[2][2]), v = rot(f[3][0], f[3][1], f[3][2]);
        var sw = f[6], sh = f[7];
        ctx.setTransform(u[0] * U * k / sw, u[1] * U * k / sw, v[0] * U * k / sh, v[1] * U * k / sh,
          (ANCHO / 2 + o[0] * U) * k, (ALTO / 2 + o[1] * U) * k);
        ctx.drawImage(tonos[i], f[4] * s, f[5] * s, sw * s, sh * s, 0, 0, sw + 0.04, sh + 0.04);
      });
    }

    partes(slim).map(function (p) {
      var cx = p[0] + p[2] / 2 - 8, cy = p[1] + p[3] / 2 - 16;
      return { p: p, x: cx, y: cy, z: rot(cx, cy, 0)[2] };
    }).sort(function (m, n) { return m.z - n.z; }).forEach(function (m) {   // de atrás hacia delante
      var p = m.p;
      prisma(m.x, m.y, p[2], p[3], p[4], p[5], p[6], 0);
      prisma(m.x, m.y, p[2], p[3], p[4], p[7], p[8], p[9]);
    });
  }

  function figura(stage, tex, slim) {
    var cv = el("canvas"), dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(ANCHO * dpr);
    cv.height = Math.round(ALTO * dpr);
    var tonos = sombrear(tex);
    pintar(cv, tonos, slim, 24);
    stage.appendChild(cv);

    var start = null, base = 24, angle = 24, pend = 0;
    stage.addEventListener("pointerdown", function (e) { start = e.clientX; stage.setPointerCapture(e.pointerId); });
    stage.addEventListener("pointermove", function (e) {
      if (start === null) return;
      angle = base + (e.clientX - start) * 1.2;
      if (!pend) pend = requestAnimationFrame(function () { pend = 0; pintar(cv, tonos, slim, angle); });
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
    cards.push({ box: box, row: row, i: cards.length });
    if (!row.skin_url) return;

    // La skin se pide solo cuando la tarjeta está por verse
    var cargar = function () { loadSkin(row, name, stage, btn); };
    if (!observer) return cargar();
    box.cargar = cargar;
    observer.observe(box);
  }

  var observer = "IntersectionObserver" in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      observer.unobserve(e.target);
      e.target.cargar();
    });
  }, { rootMargin: "300px 0px" }) : null;

  function loadSkin(row, name, stage, btn) {
    // Se descarga el archivo original una vez: sirve para el modelo y para el botón
    fetch(row.skin_url).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.blob();
    }).then(function (blob) {
      var url = URL.createObjectURL(blob), img = new Image();
      img.onload = function () {
        var skin = prepare(img);
        URL.revokeObjectURL(url);
        figura(stage, skin.tex, skin.slim);
        stage.setAttribute("role", "img");
        stage.setAttribute("aria-label", "Skin de " + name);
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
      vaciar();
      return status("Inicia sesión con tu cuenta de administrador.", true);
    }
    if (loadedFor === user.id) return;
    var uid = loadedFor = user.id;
    vaciar();
    status("Cargando…");
    A.client().rpc("es_admin").then(function (res) {
      if (res.error) throw res.error;
      if (res.data !== true) return status("Esta sección es privada.");
      return A.client().rpc("admin_skins").then(function (r) {
        if (r.error) throw r.error;
        if (!A.user() || A.user().id !== uid) return;
        vaciar();
        r.data.forEach(card);
        ordenar();
        box_.hidden = !r.data.length;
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
