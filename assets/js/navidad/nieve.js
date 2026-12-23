/* Navidad: la nieve se acumula abajo y con el mouse o el dedo se arma un muñeco de nieve.
 * Modelo (geometry.snowgolem.v1.8) y texturas (gólem de nieve y zanahoria) de Mojang, de github.com/Mojang/bedrock-samples.
 * Arrastrar en la nieve = rodar una bola · soltarla sobre otra = apilar (hasta 3) · arrastrar zanahoria a la cabeza = nariz
 * Arrastrar la bola de arriba = quitarla o moverla · tocar un muñeco = girarlo */
(function () {
  "use strict";
  var html = document.documentElement;
  var assets = document.currentScript.src.replace(/js\/navidad\/nieve\.js.*$/, "");
  var tex = new Image(), zan = new Image();
  var cv, g, W = 0, H = 0, E = 6, mano = null, comerClick = false, trozos = [], panel, aviso, limpio;
  var LADOS = [11, 9.5, 8.2, 7.2, 6.4, 5.8], MAX_BOLAS = 6, MAX = 4, COSTO = 4, GIROS = [-0.55, 0, 0.55];
  var COLORES = ["#d62430", "#2f9e5b", "#2f6fe0", "#f0c020"];
  function inicial() {
    return { nieve: 24, munecos: [], suelo: [] };
  }
  var est = inicial(), hoyos = [];
  try { est = JSON.parse(sessionStorage.getItem("nieve2")) || est; } catch (e) {}
  // en el suelo solo queda lo que alguien tiró desde Cosméticos (cos)
  est.suelo = (est.suelo || []).filter(function (it) { return it.cos; });
  function guardar() {
    try { sessionStorage.setItem("nieve2", JSON.stringify(est)); } catch (e) {}
    if (cargado && est.sync !== JSON.stringify(mios())) { clearTimeout(espera); espera = setTimeout(subir, 600); }
  }

  /* ---------- Nombre y guardado en la cuenta (Supabase, tabla "munecos") ----------
     m.guardado = pertenece a la cuenta. El resto solo dura mientras no se salga de la página. */
  var cargado = null, carga = null, espera = 0, etiquetas = [], tocada = null, dlg = null, actual = null;
  var PENDIENTE = "nieve.pendiente";
  function A() { return window.MCAuth && window.MCAuth.configured ? window.MCAuth : null; }
  function tr(es, en) { return html.lang === "en" ? en : es; }
  function mios() { return est.munecos.filter(function (m) { return m.guardado; }); }
  function limpiar(d) {
    return (Array.isArray(d) ? d : []).filter(function (m) { return m && Array.isArray(m.bolas) && m.bolas.length && m.bolas.length <= MAX_BOLAS && isFinite(m.x); })
      .slice(0, MAX).map(function (m) { m.g = GIROS[m.g] != null ? m.g : 0; m.nombre = String(m.nombre || "").slice(0, 16); m.guardado = true; return m; });
  }
  function salir() { // se cerró sesión: sus muñecos ya no se muestran
    cargado = carga = null; clearTimeout(espera);
    if (!est.dueno) return;
    est.munecos = est.munecos.filter(function (m) { return !m.guardado; });
    delete est.dueno; delete est.sync; guardar(); dibujar();
  }
  function entrar() {
    var u = A() && A().user();
    if (!u) return Promise.reject(new Error("sin sesión"));
    if (carga && carga.uid === u.id) return carga;
    if (est.dueno && est.dueno !== u.id) salir();
    var p = A().client().from("munecos").select("datos").eq("user_id", u.id).maybeSingle().then(function (res) {
      if (res.error) throw res.error;
      if (carga !== p) throw new Error("sesión cambiada");
      // si quedaron cambios sin subir en esta pestaña, mandan esos
      var sinSubir = est.dueno === u.id && est.sync !== JSON.stringify(mios());
      if (!sinSubir) {
        var nube = limpiar(res.data && res.data.datos);
        est.sync = JSON.stringify(nube);
        est.munecos = nube.concat(est.munecos.filter(function (m) { return !m.guardado; })).slice(0, MAX);
      }
      est.dueno = u.id; cargado = u.id;
      recuperar(); guardar(); dibujar();
    });
    p.uid = u.id; carga = p;
    p.catch(function (e) { if (carga === p) carga = null; console.error("[muñeco]", e); });
    return p;
  }
  function subir() {
    var u = A() && A().user();
    if (!u || cargado !== u.id) return Promise.reject(new Error("sin sesión"));
    clearTimeout(espera);
    var texto = JSON.stringify(mios());
    return A().client().from("munecos").upsert({ user_id: u.id, datos: JSON.parse(texto) }).then(function (res) {
      if (res.error) { console.error("[muñeco]", res.error); decir("No se pudo guardar en tu cuenta", "Couldn't save to your account"); throw res.error; }
      if (cargado === u.id) { est.sync = texto; try { sessionStorage.setItem("nieve2", JSON.stringify(est)); } catch (e) {} }
    });
  }
  // muñeco que esperaba a que la persona se registrara o iniciara sesión (máximo 24 h)
  function recuperar() {
    var p = null;
    try { p = JSON.parse(localStorage.getItem(PENDIENTE)); } catch (e) {}
    if (!p) return;
    var m = Date.now() - p.t < 864e5 && limpiar([p.m])[0];
    if (m) {
      est.munecos = est.munecos.filter(function (o) { return o.id !== m.id; });
      if (mios().length >= MAX) return decir("Ya tienes 4 muñecos guardados", "You already have 4 saved");
      est.munecos = mios().concat(m, est.munecos.filter(function (o) { return !o.guardado; })).slice(0, MAX);
      decir("¡Muñeco guardado en tu cuenta!", "Snowman saved to your account!");
    }
    quitarPendiente();
  }
  function quitarPendiente() { try { localStorage.removeItem(PENDIENTE); } catch (e) {} }

  function crearDialogo() {
    dlg = document.createElement("dialog"); dlg.className = "xmas-nombre mono";
    dlg.innerHTML = '<form method="dialog"><label><span></span><input maxlength="16" autocomplete="off" spellcheck="false"></label><p></p>' +
      '<button type="button" data-a="guardar"></button><button type="button" data-a="signup"></button><button type="button" data-a="login"></button>' +
      '<button type="button" data-a="perder"></button><button type="button" data-a="borrar"></button><button type="button" data-a="cerrar"></button></form>';
    document.body.appendChild(dlg);
    dlg.querySelector("form").addEventListener("submit", function (e) { e.preventDefault(); dlg.querySelector("button:not([hidden])").click(); });
    dlg.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (b) accion(b.dataset.a);
    });
  }
  function abrirNombre(m) {
    if (!dlg) crearDialogo();
    actual = m;
    var dentro = document.documentElement.classList.contains("has-user"), cuenta = !!A();
    var textos = { guardar: tr("Guardar en mi cuenta", "Save to my account"), signup: tr("Registrarme y guardarlo", "Sign up and save it"),
      login: tr("Ya tengo cuenta", "I have an account"), perder: tr("Perderlo al salir", "Lose it when I leave"),
      borrar: tr("Borrar muñeco guardado", "Delete saved snowman"), cerrar: tr("Cancelar", "Cancel") };
    var ver = { guardar: cuenta && dentro, signup: cuenta && !dentro, login: cuenta && !dentro, perder: !dentro, borrar: dentro && m.guardado, cerrar: true };
    dlg.querySelectorAll("button").forEach(function (b) { b.textContent = textos[b.dataset.a]; b.hidden = !ver[b.dataset.a]; });
    dlg.querySelector("span").textContent = tr("Nombre del muñeco", "Snowman's name");
    dlg.querySelector("p").textContent = dentro ? "" : tr("Sin cuenta, el muñeco solo dura hasta que salgas de la página y no se puede recuperar.", "Without an account, the snowman lasts only until you leave and can't be recovered.");
    dlg.querySelector("input").value = m.nombre || "";
    dlg.showModal(); dlg.querySelector("input").focus();
  }
  function accion(a) {
    var m = actual, nombre = dlg.querySelector("input").value.trim().slice(0, 16), aviso2 = dlg.querySelector("p");
    if (a === "cerrar") return dlg.close();
    if (a !== "perder" && a !== "borrar" && !nombre) { aviso2.textContent = tr("Escribe un nombre primero.", "Type a name first."); return; }
    if (a === "borrar") {
      est.munecos = est.munecos.filter(function (o) { return o.id !== m.id; });
      dlg.close(); guardar(); dibujar(); return;
    }
    if (nombre) m.nombre = nombre;
    if (a === "guardar") {
      aviso2.textContent = tr("Guardando…", "Saving…");
      var id = m.id;
      A().ready().then(sesion).then(entrar).then(function () {
        var o = est.munecos.filter(function (x) { return x.id === id; })[0] || m;
        if (!o.guardado && mios().length >= MAX) throw new Error("lleno");
        if (est.munecos.indexOf(o) < 0) est.munecos = mios().concat(o, est.munecos.filter(function (x) { return !x.guardado; })).slice(0, MAX);
        o.nombre = nombre; o.guardado = true; guardar(); dibujar();
        return subir();
      }).then(function () { dlg.close(); decir("¡Guardado en tu cuenta!", "Saved to your account!"); })
        .catch(function (e) { aviso2.textContent = e.message === "lleno" ? tr("Ya tienes 4 muñecos guardados.", "You already have 4 saved.") : tr("No se pudo guardar. Inténtalo otra vez.", "Couldn't save. Try again."); });
      return;
    }
    if (a === "perder") quitarPendiente();
    else try { localStorage.setItem(PENDIENTE, JSON.stringify({ m: m, t: Date.now() })); } catch (e) {}
    dlg.close(); guardar(); dibujar();
    if (a !== "perder") A().open(a);
  }
  function sesion() { // al volver a la página, la sesión puede tardar un momento en restaurarse
    if (A().user()) return;
    return new Promise(function (ok) { document.addEventListener("authchange", ok, { once: true }); setTimeout(ok, 4000); });
  }
  function etiqueta(m) { // nametag estilo Minecraft
    if (!m.nombre && m.bolas.length < 2) return;
    var texto = m.nombre || tr("+ Nombre", "+ Name"), t = W < 700 ? 15 : 20;
    g.save();
    g.font = t + "px 'Pixelify Sans', monospace"; g.textAlign = "center"; g.textBaseline = "middle";
    var w = g.measureText(texto).width + 10, h = t + 6;
    var x = Math.round(Math.min(W - w / 2, Math.max(w / 2, m.x * W)));
    var y = Math.round(Math.max(90, base() - (abajo(m.bolas.length) + (m.sombrero != null ? 6 : 1)) * E - h));
    g.fillStyle = "rgba(0,0,0,.4)"; g.fillRect(x - w / 2, y - h / 2, w, h);
    g.fillStyle = m.nombre ? "#fff" : "rgba(255,255,255,.7)"; g.fillText(texto, x, y + 1);
    g.restore();
    etiquetas.push({ m: m, x: x, y: y, w: w, h: h });
  }
  function etiquetaEn(x, y) {
    var e = etiquetas.filter(function (e) { return Math.abs(x - e.x) <= e.w / 2 && Math.abs(y - e.y) <= e.h / 2 + 4; }).pop();
    return e && e.m;
  }

  function altura(x) {
    var h = est.nieve * (1 + 0.16 * Math.sin(x / 47) + 0.1 * Math.sin(x / 19 + 2));
    hoyos.forEach(function (o) { var d = Math.abs(x - o.x) / 60; if (d < 1) h -= o.p * (1 - d * d); });
    return Math.max(4, h);
  }
  function base() { return H - 14; }
  function abajo(n) { for (var y = 0.3, i = 0; i < n; i++) y += LADOS[i] - 0.2; return y; }

  /* ---------- Dibujo ---------- */
  function proyectar(p, giro) {
    var c = Math.cos(giro), s = Math.sin(giro), x = p[0] * c + p[2] * s, z = -p[0] * s + p[2] * c;
    return [x, p[1] * 0.98 - z * 0.2, p[1] * 0.2 + z * 0.98];
  }
  // cara de 3 esquinas (arriba-izq, arriba-der, abajo-izq): con textura [u, v, ancho, alto] o de un color
  function plano(o, p, relleno, sombra) {
    var q = p.map(function (v) { var r = proyectar(v, o.giro); return [o.x + r[0] * o.e, o.y - r[1] * o.e]; });
    var ax = q[1][0] - q[0][0], ay = q[1][1] - q[0][1], bx = q[2][0] - q[0][0], by = q[2][1] - q[0][1];
    if (ax * by - ay * bx <= 0) return;                 // mira hacia atrás
    var t = typeof relleno === "string" ? null : relleno, w = t ? t[2] : 1, h = t ? t[3] : 1;
    g.save();
    g.transform(ax / w, ay / w, bx / h, by / h, q[0][0], q[0][1]);
    if (t) g.drawImage(limpio, t[0], t[1], w, h, 0, 0, w * 1.005, h * 1.005);
    else { g.fillStyle = relleno; g.fillRect(0, 0, w, h); }
    if (sombra) { g.fillStyle = "rgba(20,35,70," + sombra + ")"; g.fillRect(0, 0, w, h); }
    g.restore();
  }
  function caja(o, x, y, z, w, h, d, color, uv) {
    var x2 = x + w, y2 = y + h, z2 = z + d, n = uv && uv[2], u = uv && uv[0], v = uv && uv[1];
    function r(a, b) { return uv ? [a, b, n, n] : color; }
    plano(o, [[x, y2, z2], [x2, y2, z2], [x, y, z2]], r(u + n, v + n), 0);
    plano(o, [[x2, y2, z], [x, y2, z], [x2, y, z]], r(u + 3 * n, v + n), 0.3);
    plano(o, [[x, y2, z], [x, y2, z2], [x, y, z]], r(u, v + n), 0.2);
    plano(o, [[x2, y2, z2], [x2, y2, z], [x2, y, z2]], r(u + 2 * n, v + n), 0.2);
    plano(o, [[x, y2, z], [x2, y2, z], [x, y2, z2]], r(u + n, v), 0);
  }
  function punto(o, x, y, z, t, color) { plano(o, [[x, y + t, z], [x + t, y + t, z], [x, y, z]], color); }
  // palito: 0 corto y liso, 1 con una ramita, 2 largo con tres dedos
  function palo(x, y, dir, v, e, ang) {
    var largo = [8, 11, 14][v];
    function tramo(px, a, l, gr) { g.save(); g.translate(px, 0); g.rotate(a); g.drawImage(tex, 34, 2, 12, 2, 0, -gr / 2 * e, l * e, gr * e); g.restore(); }
    g.save(); g.translate(x, y); g.scale(dir, 1); g.rotate(ang);
    tramo(0, 0, largo, [1.8, 1.4, 1.2][v]);
    if (v === 1) tramo(6.5 * e, -0.8, 4, 1);
    if (v === 2) { tramo(10 * e, -0.7, 4, 0.8); tramo(10 * e, 0.7, 4, 0.8); tramo(5 * e, -1, 3, 0.8); }
    g.restore();
  }
  function sombrero(o, y, l, v) {
    var a = l + 2.4, c = l * 0.72;
    caja(o, -a / 2, y, -a / 2, a, 0.9, a, "#17171c");
    caja(o, -c / 2, y + 0.9, -c / 2, c, 4.6, c, "#22222a");
    caja(o, -c / 2 - 0.15, y + 0.9, -c / 2 - 0.15, c + 0.3, 1.3, c + 0.3, COLORES[v]);
  }
  function bufanda(o, y, l, v) {
    var a = l + 0.8;
    caja(o, -a / 2, y - 0.9, -a / 2, a, 1.7, a, COLORES[v]);
    caja(o, l * 0.12, y - 4.6, a / 2 - 0.4, 1.9, 4, 0.8, COLORES[v]);
    plano(o, [[l * 0.12, y - 3.4, a / 2 + 0.45], [l * 0.12 + 1.9, y - 3.4, a / 2 + 0.45], [l * 0.12, y - 4, a / 2 + 0.45]], "#fff");
  }
  function nariz(x, y, e, dir) {
    var u = 5.5 * e / 9;
    g.save(); g.translate(x, y); g.scale(dir, 1); g.rotate(-2.06);
    g.drawImage(zan, 0, 6, 10, 10, -8 * u, -2 * u, 10 * u, 10 * u);
    g.restore();
  }
  function cara(o, y, l) { // ojos y boca del gólem oficial (cabeza, cara de 8×8 en 8,8)
    var k = l / 8, d = tex.ojos;
    d.forEach(function (p) { punto(o, -l / 2 + p[0] * k, y + l - (p[1] + 1) * k, l / 2 + 0.05, k, "#14141a"); });
  }
  function muneco(m) {
    var o = { x: m.x * W, y: base(), e: E, giro: GIROS[m.g] }, atras = o.giro > 0 ? 1 : -1, n = m.bolas.length;
    function brazos(lado) {
      m.bolas.forEach(function (b, i) {
        var v = lado < 0 ? b.izq : b.der;
        if (v == null) return;
        var p = proyectar([lado * LADOS[i] * 0.42, abajo(i) + LADOS[i] * 0.6, 0], o.giro);
        palo(o.x + p[0] * E, o.y - p[1] * E, lado * Math.cos(o.giro), v, E, -0.38);
      });
    }
    brazos(atras);
    m.bolas.forEach(function (b, i) {
      var l = LADOS[i], y = abajo(i), d = i ? 10 : 12;
      caja(o, -l / 2, y, -l / 2, l, l, l, null, [0, i ? 16 : 36, d]);
      if (b.botones) [0.22, 0.44, 0.66].forEach(function (f) { punto(o, -0.55, y + l * f, l / 2 + 0.05, 1.1, "#1b1b22"); });
      if (i === n - 1) {
        if (m.cara) cara(o, y, l);
        if (m.nariz) { var p = proyectar([0, y + l * 0.45, l / 2], o.giro); nariz(o.x + p[0] * E, o.y - p[1] * E, E, o.giro < 0 ? -1 : 1); }
      }
      if (b.bufanda != null) bufanda(o, y + l, l, b.bufanda);
    });
    if (m.sombrero != null) sombrero(o, abajo(n) + 0.1, LADOS[n - 1], m.sombrero);
    brazos(-atras);
  }
  function objeto(it, x, y, e) {
    var o = { x: x, y: y, e: e, giro: -0.4 };
    if (it.t === "palo") palo(x - [4, 5.5, 7][it.v] * e, y, 1, it.v, e, 0);
    else if (it.t === "zanahoria") g.drawImage(zan, x - 4 * e, y - 4 * e, 8 * e, 8 * e);
    else if (it.t === "sombrero") sombrero(o, -3, 7, it.v);
    else if (it.t === "bufanda") bufanda(o, 2, 7, it.v);
    else if (it.t === "botones") [-3, -0.6, 1.8].forEach(function (k) { g.fillStyle = "#1b1b22"; g.fillRect(x - e, y + k * e, 2 * e, 2 * e); g.fillStyle = "#777"; g.fillRect(x - e, y + k * e, 2 * e, e / 2); });
    else if (it.t === "cara") tex.ojos.forEach(function (p) { g.fillStyle = "#14141a"; g.fillRect(x + (p[0] - 4) * e, y + (p[1] - 4) * e, e, e); });
  }

  function dibujar() {
    if (!g) return;
    g.clearRect(0, 0, W, H);
    est.munecos.forEach(muneco);
    g.fillStyle = "#eef4fb";
    for (var x = 0; x < W; x += 6) { var h = Math.round(altura(x) / 3) * 3; g.fillRect(x, H - h, 6, h); }
    est.suelo.forEach(function (it) { objeto(it, it.x * W, ySuelo(it.x * W), E * 0.75); });
    trozos.forEach(function (p) { g.fillStyle = "#eef4fb"; g.fillRect(p.x, p.y, p.s, p.s); });
    etiquetas = []; est.munecos.forEach(etiqueta);
    if (!mano) return;
    if (mano.tipo === "item") objeto(mano.it, mano.x, mano.y, E);
    else if (mano.tipo === "bola") {
      var m = cercano(mano.x), t = LADOS[Math.min(5, m ? m.bolas.length : 0)] * E * (0.3 + 0.7 * mano.tam);
      g.save(); g.translate(mano.x, mano.y); g.rotate(mano.rueda);
      g.drawImage(limpio, 10, 26, 10, 10, -t / 2, -t / 2, t, t);
      g.restore();
    }
  }
  function ySuelo(x) { return H - Math.max(10, altura(x) * 0.8) - E; }

  /* ---------- Jugar ---------- */
  function cercano(x) {
    var mejor = null;
    est.munecos.forEach(function (m) { var d = Math.abs(m.x * W - x); if (d < 9 * E && (!mejor || d < Math.abs(mejor.x * W - x))) mejor = m; });
    return mejor;
  }
  function bolaEn(m, y) {
    var a = (base() - y) / E, i = 0;
    while (i < m.bolas.length - 1 && a > abajo(i + 1)) i++;
    return i;
  }
  function alSuelo(it, x) {
    if (!it.cos || (it.t !== "palo" && it.t !== "zanahoria")) return;
    est.suelo.push({ cos: true, t: it.t, v: it.v, x: Math.min(0.97, Math.max(0.03, x / W)) });
    if (est.suelo.length > 14) est.suelo.shift();
  }
  function poner(it, m, x, y) { // devuelve false si no se pudo
    var i = bolaEn(m, y), n = m.bolas.length, alto = (base() - y) / E;
    if (alto < -3 || alto > abajo(n) + 10) return false;
    if (it.t === "cara") m.cara = true;
    else if (it.t === "zanahoria") { if (m.nariz) return false; m.nariz = true; }
    else if (it.t === "sombrero") m.sombrero = it.v;
    else if (it.t === "botones") m.bolas[i].botones = true;
    else if (it.t === "bufanda") m.bolas[n > 1 ? Math.min(i, n - 2) : 0].bufanda = it.v;
    else {
      var k = x < m.x * W ? "izq" : "der";
      if (m.bolas[i][k] != null) alSuelo({ t: "palo", v: m.bolas[i][k] }, x);
      m.bolas[i][k] = it.v;
    }
    return true;
  }
  function romper(m) {
    var alto = abajo(m.bolas.length) * E;
    for (var i = 0; i < 90; i++) trozos.push({ x: m.x * W + (Math.random() - 0.5) * 10 * E, y: base() - Math.random() * alto, vx: (Math.random() - 0.5) * 7, vy: -Math.random() * 6, s: 4 + Math.random() * 9 });
    m.bolas.forEach(function (b) { if (b.izq != null) alSuelo({ t: "palo", v: b.izq }, m.x * W - 60); if (b.der != null) alSuelo({ t: "palo", v: b.der }, m.x * W + 60); });
    if (m.nariz) alSuelo({ t: "zanahoria" }, m.x * W + 30);
    est.munecos.splice(est.munecos.indexOf(m), 1);
    est.nieve = Math.min(46, est.nieve + 12);
    decir("¡El muñeco se rompió!", "The snowman broke!");
    (function caer() {
      trozos.forEach(function (p) { p.vy += 0.45; p.x += p.vx; p.y += p.vy; });
      trozos = trozos.filter(function (p) { return p.y < H; });
      dibujar();
      if (trozos.length) requestAnimationFrame(caer);
    })();
  }
  function decir(es, en) {
    aviso.textContent = html.lang === "en" ? en : es; aviso.hidden = false;
    clearTimeout(aviso.t); aviso.t = setTimeout(function () { aviso.hidden = true; }, 2200);
  }

  function agarrar(x, y) {
    var i, m;
    for (i = est.suelo.length - 1; i >= 0; i--) {
      var it = est.suelo[i];
      if (Math.abs(x - it.x * W) < E * 5 && Math.abs(y - ySuelo(it.x * W)) < E * 3) { est.suelo.splice(i, 1); return { tipo: "item", it: it }; }
    }
    for (i = est.munecos.length - 1; i >= 0; i--) {
      m = est.munecos[i];
      var dx = x - m.x * W, alto = (base() - y) / E, n = m.bolas.length, cima = abajo(n);
      if (Math.abs(dx) > 18 * E || alto < 0 || alto > cima + 7) continue;
      var k = bolaEn(m, y), b = m.bolas[k], l = LADOS[k], lado = dx < 0 ? "izq" : "der", h = alto - abajo(k), ax = Math.abs(dx) / E, pieza = null;
      if (alto > cima && m.sombrero != null) pieza = { t: "sombrero", v: m.sombrero, q: function () { m.sombrero = null; } };
      else if (ax > l * 0.6) { if (b[lado] == null) continue; pieza = { t: "palo", v: b[lado], q: function () { b[lado] = null; } }; }
      else if (alto > cima) continue;
      else if (m.nariz && k === n - 1 && ax < 3 && Math.abs(h - l * 0.45) < 1.6) pieza = { t: "zanahoria", q: function () { m.nariz = false; } };
      else if (b.bufanda != null && h > l - 2) pieza = { t: "bufanda", v: b.bufanda, q: function () { b.bufanda = null; } };
      else if (b.botones && ax < 1.2) pieza = { t: "botones", q: function () { b.botones = false; } };
      return { tipo: "tocar", m: m, pieza: pieza, arriba: k === n - 1 };
    }
    if (y > H - altura(x) - 8) {
      if (est.nieve < 8) { decir("Espera a que caiga más nieve", "Wait for more snow"); return null; }
      return { tipo: "bola", tam: 0, rueda: 0, bola: {}, nueva: true };
    }
    return null;
  }
  function empezar(x, y) {
    if (mano) return false;
    var a = agarrar(x, y);
    if (!a) return false;
    a.x = a.x0 = x; a.y = a.y0 = y;
    mano = a; dibujar();
    return true;
  }
  function mover(x, y) {
    if (!mano) return;
    var d = Math.hypot(x - mano.x, y - mano.y);
    if (mano.tipo === "tocar") {
      if (Math.hypot(x - mano.x0, y - mano.y0) < 8) return;
      var m = mano.m;
      if (mano.pieza) { mano.pieza.q(); mano.tipo = "item"; mano.it = mano.pieza; }
      else if (mano.arriba && !(m.guardado && m.bolas.length === 1)) {   // se levanta la bola de arriba con sus adornos
        mano.bola = m.bolas.pop(); mano.tipo = "bola"; mano.tam = 1; mano.rueda = 0;
        if (!m.bolas.length) { if (m.nariz) alSuelo({ t: "zanahoria" }, m.x * W); est.munecos.splice(est.munecos.indexOf(m), 1); }
      } else return;
    }
    if (mano.tipo === "bola") { mano.tam = Math.min(1, mano.tam + d / 160); mano.rueda += (x - mano.x) / 40; }
    mano.x = x; mano.y = y;
    dibujar();
  }
  function soltar() {
    if (!mano) return;
    var a = mano, m = cercano(a.x); mano = null;
    if (panel) panel.classList.remove("arrastrando");
    if (a.tipo === "tocar") a.m.g = (a.m.g + 1) % GIROS.length;
    else if (a.tipo === "item") {
      // un toque en el panel lo pone en el último muñeco
      if (a.delPanel && Math.hypot(a.x - a.x0, a.y - a.y0) < 8) {
        m = est.munecos[est.munecos.length - 1];
        if (m) poner(a.it, m, m.x * W + (m.bolas[0].der == null ? 1 : -1), base() - (abajo(Math.max(0, m.bolas.length - 2)) + 3) * E);
        else decir("Primero haz un muñeco", "Build a snowman first");
      } else if (!m || !poner(a.it, m, a.x, a.y)) alSuelo(a.it, a.x);
    } else if (a.tam >= 0.5) {
      var usada = true;
      if (m && m.guardado && m.bolas.length >= MAX_BOLAS) { decir("Tu muñeco guardado ya no admite más bolas", "Your saved snowman is full"); dibujar(); return; }
      if (m && m.bolas.length >= MAX_BOLAS) { if (a.nueva) est.nieve -= COSTO; dibujar(); romper(m); guardar(); return; }
      if (m) m.bolas.push(a.bola);
      else if (est.munecos.length < MAX) est.munecos.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), x: Math.min(0.94, Math.max(0.06, a.x / W)), g: 0, bolas: [a.bola] });
      else { usada = false; decir("Máximo 4 muñecos", "4 snowmen max"); }
      if (usada && a.nueva) { est.nieve = Math.max(4, est.nieve - COSTO); hoyos.push({ x: a.x0, p: est.nieve * 0.7 }); }
    }
    guardar(); dibujar();
  }

  function apagado() { return html.classList.contains("sin-efectos") || html.classList.contains("auth-open") || html.classList.contains("lb-open"); }
  var LIBRE = ".site-header,.fx-toggle,.xmas-panel,dialog,input,select,textarea,iframe,[role=dialog]";
  function puede(t) { return !apagado() && limpio && zan.complete && !(t.closest && t.closest(LIBRE)); }

  /* ---------- Armar a toques (pensado para celular): actúa sobre el último muñeco ---------- */
  function armar(que) {
    var m = est.munecos[est.munecos.length - 1];
    if (que === "nuevo") {
      if (est.munecos.length >= MAX) return decir("Máximo 4 muñecos", "4 snowmen max");
      var x = [0.5, 0.32, 0.68, 0.14, 0.86].filter(function (p) { return est.munecos.every(function (o) { return Math.abs(o.x - p) > 0.12; }); })[0] || 0.9;
      est.munecos.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), x: x, g: 1, bolas: [{}, {}, {}], cara: true, nariz: true });
    } else if (!m) return decir("Primero haz un muñeco", "Build a snowman first");
    else if (que === "mas") {
      if (m.bolas.length >= MAX_BOLAS) return decir("Ya no admite más bolas", "It can't take more balls");
      m.bolas.push({});
    } else if (m.bolas.length > 1) m.bolas.pop();
    else if (!m.guardado) est.munecos.pop();
    else return decir("Bórralo tocando su nombre", "Tap its name to delete it");
    guardar(); dibujar();
  }

  /* ---------- Panel de cosméticos ---------- */
  function crearPanel() {
    var abrir = document.createElement("button");
    abrir.type = "button"; abrir.className = "fx-toggle xmas-abrir mono";
    panel = document.createElement("div"); panel.className = "xmas-panel"; panel.hidden = true;
    var grupos = [["Cara", "Face", [{ t: "cara" }, { t: "zanahoria" }, { t: "botones" }]],
      ["Sombrero", "Hat", [0, 1, 2, 3].map(function (v) { return { t: "sombrero", v: v }; })],
      ["Bufanda", "Scarf", [0, 1, 2, 3].map(function (v) { return { t: "bufanda", v: v }; })],
      ["Palitos", "Sticks", [0, 1, 2].map(function (v) { return { t: "palo", v: v }; })]];
    grupos.forEach(function (gr) {
      var t = document.createElement("p"); t.dataset.es = gr[0]; t.dataset.en = gr[1]; panel.appendChild(t);
      var fila = document.createElement("div"); panel.appendChild(fila);
      gr[2].forEach(function (it) {
        var b = document.createElement("button"), c = document.createElement("canvas"), antes = g;
        b.type = "button"; b.setAttribute("aria-label", gr[0] + (it.v != null ? " " + (it.v + 1) : ""));
        b.dataset.item = it.t + (it.v != null ? it.v : "");
        c.width = c.height = 48; g = c.getContext("2d"); g.imageSmoothingEnabled = false;
        objeto(it, 24, 24, it.t === "palo" ? 2.6 : it.t === "sombrero" ? 3.6 : it.t === "bufanda" ? 4 : 5);
        g = antes; b.appendChild(c); fila.appendChild(b);
        b.addEventListener("pointerdown", function (e) {
          if (e.button || mano) return;
          e.preventDefault();
          mano = { tipo: "item", it: { t: it.t, v: it.v, cos: true }, delPanel: true, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY };
          panel.classList.add("arrastrando");
        });
        b.addEventListener("click", function (e) { // teclado
          if (e.detail) return;
          mano = { tipo: "item", it: { t: it.t, v: it.v, cos: true }, delPanel: true, x: 0, y: 0, x0: 0, y0: 0 }; soltar();
        });
      });
    });
    var acciones = document.createElement("div"); acciones.className = "xmas-acciones";
    [["nuevo", "☃ Hacer muñeco", "☃ Build snowman"], ["mas", "+ Bola", "+ Ball"], ["menos", "− Bola", "− Ball"]].forEach(function (a) {
      var b = document.createElement("button"); b.type = "button"; b.className = "xmas-reinicio"; b.dataset.es = a[1]; b.dataset.en = a[2];
      b.addEventListener("click", function () { armar(a[0]); });
      acciones.appendChild(b);
    });
    panel.prepend(acciones);
    var reset = document.createElement("button"); reset.type = "button"; reset.className = "xmas-reinicio";
    reset.addEventListener("click", function () { var quedan = mios(), dueno = est.dueno, sync = est.sync; est = inicial(); est.munecos = quedan; est.dueno = dueno; est.sync = sync; hoyos = []; guardar(); dibujar(); });
    var nombrar = document.createElement("button"); nombrar.type = "button"; nombrar.className = "xmas-reinicio";
    nombrar.addEventListener("click", function () {
      var m = est.munecos[est.munecos.length - 1];
      if (m) abrirNombre(m); else decir("Primero haz un muñeco", "Build a snowman first");
    });
    panel.append(nombrar, reset);
    aviso = document.createElement("p"); aviso.className = "xmas-aviso mono"; aviso.hidden = true; aviso.setAttribute("role", "status");
    function textos() {
      var en = html.lang === "en";
      abrir.textContent = matchMedia("(max-width: 700px)").matches ? (en ? "☃ Build a snowman" : "☃ Crear muñeco") : (en ? "☃ Cosmetics" : "☃ Cosméticos");
      reset.textContent = en ? "Reset" : "Reiniciar";
      nombrar.textContent = en ? "Name snowman" : "Poner nombre";
      dibujar();
      panel.querySelectorAll("p, .xmas-acciones button").forEach(function (p) { p.textContent = p.dataset[en ? "en" : "es"]; });
    }
    textos(); addEventListener("resize", textos); new MutationObserver(textos).observe(html, { attributes: true, attributeFilter: ["lang"] });
    abrir.addEventListener("click", function () { panel.hidden = !panel.hidden; });
    document.body.append(abrir, panel, aviso);
  }

  function preparar() { // copia de la textura sin botones, y los píxeles de ojos y boca
    var c = document.createElement("canvas"); c.width = c.height = 64;
    var x = c.getContext("2d"); x.drawImage(tex, 0, 0);
    var img = x.getImageData(0, 0, 64, 64), d = img.data;
    function oscuro(i) { return d[i + 3] && d[i] + d[i + 1] + d[i + 2] < 450; }
    tex.ojos = [];
    for (var j = 0; j < 64; j++) for (var k = 0; k < 64; k++) {
      var i = (j * 64 + k) * 4;
      if (!oscuro(i)) continue;
      if (k >= 8 && k < 16 && j >= 8 && j < 16) tex.ojos.push([k - 8, j - 8]);
      if (j >= 16) { d[i] = 238; d[i + 1] = 248; d[i + 2] = 250; }
    }
    x.putImageData(img, 0, 0); limpio = c;
  }

  function iniciar() {
    preparar(); crearPanel();
    cv = document.createElement("canvas");
    cv.className = "xmas-suelo"; cv.setAttribute("aria-hidden", "true");
    document.body.appendChild(cv);
    g = cv.getContext("2d");
    function medir() { W = cv.width = window.innerWidth; H = cv.height = window.innerHeight; E = W < 700 ? 3.6 : 5.5; g.imageSmoothingEnabled = false; dibujar(); }
    addEventListener("resize", medir); medir();

    est.munecos.forEach(function (m, i) { if (!m.id) m.id = "v" + i + Date.now(); });
    var fuente = document.createElement("link"); fuente.rel = "stylesheet";
    fuente.href = "https://fonts.googleapis.com/css2?family=Pixelify+Sans&display=swap";
    fuente.onload = function () { if (document.fonts) document.fonts.load("20px 'Pixelify Sans'").then(dibujar); };
    document.head.appendChild(fuente);
    document.addEventListener("authchange", function (e) { if (e.detail.user) entrar(); else salir(); });
    if (A() && A().user()) entrar();

    setInterval(function () { // vuelve a nevar: sube el nivel y se rellenan los hoyos
      if (document.hidden || apagado() || (est.nieve >= 46 && !hoyos.length)) return;
      est.nieve = Math.min(46, est.nieve + 1);
      hoyos.forEach(function (o) { o.p -= 2; }); hoyos = hoyos.filter(function (o) { return o.p > 0; });
      guardar(); dibujar();
    }, 1500);
    addEventListener("pointerdown", function (e) {
      comerClick = false;
      tocada = !e.button && puede(e.target) && etiquetaEn(e.clientX, e.clientY);
      if (tocada) return;
      if (e.button || !puede(e.target) || !empezar(e.clientX, e.clientY)) return;
      comerClick = mano.tipo === "tocar" && !mano.soloGirar; // un toque simple sobre un enlace tapado por la nieve sigue funcionando
    });
    addEventListener("pointermove", function (e) {
      if (mano && Math.hypot(e.clientX - mano.x0, e.clientY - mano.y0) > 8) comerClick = true;
      mover(e.clientX, e.clientY);
    });
    addEventListener("pointerup", soltar);
    addEventListener("pointercancel", soltar);
    // en pantallas táctiles: si el dedo empieza sobre la nieve o una pieza, la página no se desplaza
    addEventListener("touchmove", function (e) {
      if (mano && e.cancelable) e.preventDefault();
    }, { passive: false });
    addEventListener("mousedown", function (e) { if (mano) e.preventDefault(); });
    addEventListener("dragstart", function (e) { if (mano) e.preventDefault(); });
    addEventListener("click", function (e) {
      if (tocada) { e.preventDefault(); e.stopPropagation(); var m = tocada; tocada = null; abrirNombre(m); return; }
      if (comerClick && !e.target.closest(LIBRE)) { e.preventDefault(); e.stopPropagation(); }
      comerClick = false;
    }, true);
  }

  var faltan = 2;
  function listo() { if (!--faltan) iniciar(); }
  tex.onload = zan.onload = listo;
  tex.src = assets + "img/mob/snow_golem.png";
  zan.src = assets + "img/mob/carrot.png";
})();
