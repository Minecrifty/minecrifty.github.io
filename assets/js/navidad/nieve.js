/* Navidad: la nieve se acumula abajo y con el mouse o el dedo se arma un muñeco de nieve.
 * Modelo (geometry.snowgolem.v1.8) y texturas (gólem de nieve y zanahoria) de Mojang, de github.com/Mojang/bedrock-samples.
 * Arrastrar en la nieve = rodar una bola · soltarla sobre otra = apilar (hasta 3) · arrastrar zanahoria a la cabeza = nariz
 * Arrastrar la bola de arriba = quitarla o moverla · tocar un muñeco = girarlo */
(function () {
  "use strict";
  var html = document.documentElement;
  var assets = document.currentScript.src.replace(/js\/navidad\/nieve\.js.*$/, "");
  var tex = new Image(), zan = new Image();
  var cv, g, W = 0, H = 0, E = 5, mano = null, comerClick = false;
  var BOLAS = [{ y: 0.5, l: 11, uv: [0, 36], d: 12 }, { y: 11.5, l: 9, uv: [0, 16], d: 10 }, { y: 20.5, l: 7, uv: [0, 0], d: 8 }];
  var GIROS = [-0.55, 0, 0.55], MAX = 4;
  var est = { nieve: 8, munecos: [], zanahorias: [0.14, 0.33, 0.66, 0.86] }; // posiciones como fracción del ancho
  try { est = JSON.parse(sessionStorage.getItem("nieve")) || est; } catch (e) {}
  function guardar() { try { sessionStorage.setItem("nieve", JSON.stringify(est)); } catch (e) {} }

  function suelo() { return H - est.nieve * 0.7; }
  function altura(x) { return est.nieve * (1 + 0.16 * Math.sin(x / 47) + 0.1 * Math.sin(x / 19 + 2)); }

  /* ---------- Dibujo ---------- */
  // caja con textura estilo Minecraft; las medidas van en píxeles del modelo, con el pie del muñeco en (0, 0)
  function caja(caras, x, y, z, w, h, d, tw, th, td, u, v) {
    var x2 = x + w, y2 = y + h, z2 = z + d, x1 = x, z1 = z;
    caras.push(
      { p: [[x1, y2, z2], [x2, y2, z2], [x1, y, z2]], t: [u + td, v + td, tw, th], s: 0 },
      { p: [[x2, y2, z1], [x1, y2, z1], [x2, y, z1]], t: [u + td * 2 + tw, v + td, tw, th], s: 0.25 },
      { p: [[x1, y2, z1], [x1, y2, z2], [x1, y, z1]], t: [u, v + td, td, th], s: 0.18 },
      { p: [[x2, y2, z2], [x2, y2, z1], [x2, y, z2]], t: [u + td + tw, v + td, td, th], s: 0.18 },
      { p: [[x1, y2, z1], [x2, y2, z1], [x1, y2, z2]], t: [u + td, v, tw, td], s: 0 });
  }
  function proyectar(p, giro) {
    var c = Math.cos(giro), s = Math.sin(giro), x = p[0] * c + p[2] * s, z = -p[0] * s + p[2] * c;
    var k = 0.2, y = p[1];
    return [x, y * Math.cos(k) - z * Math.sin(k), y * Math.sin(k) + z * Math.cos(k)];
  }
  function muneco(px, py, n, giro, nariz, escala) {
    var caras = [], e = E * (escala || 1);
    for (var i = 0; i < n; i++) {
      var b = BOLAS[i];
      caja(caras, -b.l / 2, b.y, -b.l / 2, b.l, b.l, b.l, b.d, b.d, b.d, b.uv[0], b.uv[1]);
    }
    caras.forEach(function (c) { c.q = c.p.map(function (p) { return proyectar(p, giro); }); c.z = (c.q[1][2] + c.q[2][2]) / 2; });
    function cara(c) {
      var q = c.q.map(function (p) { return [px + p[0] * e, py - p[1] * e]; }), t = c.t;
      // se descartan las caras que miran hacia atrás
      if ((q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) <= 0) return;
      g.setTransform((q[1][0] - q[0][0]) / t[2], (q[1][1] - q[0][1]) / t[2], (q[2][0] - q[0][0]) / t[3], (q[2][1] - q[0][1]) / t[3], q[0][0], q[0][1]);
      g.drawImage(tex, t[0], t[1], t[2], t[3], 0, 0, t[2] + 0.04, t[3] + 0.04);
      if (c.s) { g.fillStyle = "rgba(30,45,80," + c.s + ")"; g.fillRect(0, 0, t[2], t[3]); }
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
    function brazo(lado) { // palo del modelo oficial (12×2×2, textura en 32,0)
      var a = [], c = Math.cos(giro), hombro = proyectar([lado * 4, 18.5, 0], giro);
      caja(a, 0, -0.75, -0.75, 11, 1.5, 1.5, 12, 2, 2, 32, 0);
      g.save();
      g.translate(px + hombro[0] * e, py - hombro[1] * e);
      g.scale(lado * c, 1); g.rotate(-0.38);
      g.drawImage(tex, 34, 2, 12, 2, 0, -0.9 * e, 11 * e, 1.8 * e);
      g.restore();
    }
    var atras = giro > 0 ? 1 : -1;
    var orden = caras.sort(function (a, b) { return a.z - b.z; });
    if (n > 1) brazo(atras);
    orden.forEach(cara);
    if (n > 1) brazo(-atras);
    if (nariz && n === 3) {
      var p = proyectar([0, 23.3, 3.6], giro), largo = 5.5 * e;
      g.save();
      g.translate(px + p[0] * e, py - p[1] * e);
      g.scale(giro < 0 ? -1 : 1, 1);
      // la punta del dibujo mira abajo-izquierda: se gira para que salga hacia un lado de la cara, sin las hojas
      g.rotate(-2.36 + 0.3);
      var u = largo / 9;
      g.drawImage(zan, 0, 6, 10, 10, -8 * u, -2 * u, 10 * u, 10 * u);
      g.restore();
    }
  }
  function zanahoria(x, y, t) { g.drawImage(zan, x - t / 2, y - t / 2, t, t); }

  function dibujar() {
    if (!g) return;
    g.clearRect(0, 0, W, H);
    est.munecos.forEach(function (m) { muneco(m.x * W, suelo(), m.n, GIROS[m.g], m.z); });
    g.fillStyle = "#eef4fb";
    for (var x = 0; x < W; x += 6) { var h = Math.round(altura(x) / 3) * 3; g.fillRect(x, H - h, 6, h); }
    g.fillStyle = "#cfdcec";
    for (var i = 0; i < W / 9; i++) g.fillRect((i * 67) % W, H - (i * 29) % Math.max(3, est.nieve * 0.7), 3, 3);
    est.zanahorias.forEach(function (f) { zanahoria(f * W, H - altura(f * W) * 0.8 - E * 2, E * 7); });
    if (mano) {
      if (mano.tipo === "zanahoria") zanahoria(mano.x, mano.y, E * 9);
      else if (mano.tipo === "bola") {
        var lado = BOLAS[nivel(mano.x)], esc = 0.3 + 0.7 * mano.tam;
        g.save();
        g.translate(mano.x, mano.y);
        var t = lado.l * E * esc;
        g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(-t / 2 + 6, -t / 2 + 8, t, t);
        g.rotate(mano.rueda);
        g.drawImage(tex, lado.uv[0] + lado.d, lado.uv[1] + lado.d, lado.d, lado.d, -t / 2, -t / 2, t, t);
        g.restore();
      }
    }
  }

  /* ---------- Jugar ---------- */
  function cercano(x, menos) {
    var mejor = null;
    est.munecos.forEach(function (m) {
      var d = Math.abs(m.x * W - x);
      if (m !== menos && d < 8 * E && (!mejor || d < Math.abs(mejor.x * W - x))) mejor = m;
    });
    return mejor;
  }
  function nivel(x) { var m = cercano(x); return m && m.n < 3 ? m.n : 0; }

  function agarrar(x, y) {
    var s = suelo(), i, m, b;
    for (i = 0; i < est.zanahorias.length; i++) {
      var zx = est.zanahorias[i] * W, zy = H - altura(zx) * 0.8 - E * 2;
      if (Math.abs(x - zx) < E * 4.5 && Math.abs(y - zy) < E * 4.5) { est.zanahorias.splice(i, 1); return { tipo: "zanahoria" }; }
    }
    for (i = est.munecos.length - 1; i >= 0; i--) {
      m = est.munecos[i];
      var dx = Math.abs(x - m.x * W), alto = (s - y) / E;
      if (m.z && dx < 8 * E && alto > 20 && alto < 28 && dx > 1.5 * E) { m.z = false; return { tipo: "zanahoria" }; }
      b = BOLAS[m.n - 1];
      if (dx < b.l * E * 0.65 && alto > b.y && alto < b.y + b.l + 1) return { tipo: "tocar", m: m };
      if (dx < 6 * E && alto > 0 && alto < b.y) return { tipo: "tocar", m: m, soloGirar: true };
    }
    if (y > H - altura(x) - 8) return { tipo: "bola", tam: 0, rueda: 0 };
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
      if (mano.soloGirar || Math.hypot(x - mano.x0, y - mano.y0) < 8) return;
      var m = mano.m;                     // se levanta la bola de arriba
      m.n--; if (m.n < 3 && m.z) { m.z = false; est.zanahorias.push(Math.min(0.95, m.x + 0.05)); }
      if (!m.n) est.munecos.splice(est.munecos.indexOf(m), 1);
      mano.tipo = "bola"; mano.tam = 1; mano.rueda = 0;
    }
    if (mano.tipo === "bola") { mano.tam = Math.min(1, mano.tam + d / 160); mano.rueda += (x - mano.x) / 40; }
    mano.x = x; mano.y = y;
    dibujar();
  }
  function soltar() {
    if (!mano) return;
    var a = mano, m = cercano(a.x); mano = null;
    if (a.tipo === "tocar") a.m.g = (a.m.g + 1) % GIROS.length;
    else if (a.tipo === "zanahoria") {
      var alto = (suelo() - a.y) / E;
      if (m && m.n === 3 && !m.z && alto > 17 && alto < 31) m.z = true;
      else est.zanahorias.push(Math.min(0.98, Math.max(0.02, a.x / W)));
    } else if (a.tam >= 0.5) {            // una bola muy chica se deshace
      if (m && m.n < 3) m.n++;
      else if (est.munecos.length < MAX) est.munecos.push({ x: Math.min(0.95, Math.max(0.05, a.x / W)), n: 1, g: 0, z: false });
    }
    guardar(); dibujar();
  }

  function apagado() { return html.classList.contains("sin-efectos") || html.classList.contains("auth-open") || html.classList.contains("lb-open"); }
  // la nieve está por encima de la página; solo se respetan los controles flotantes y las ventanas
  var LIBRE = ".site-header,.fx-toggle,input,select,textarea,iframe,[role=dialog]";
  function puede(t) { return !apagado() && tex.complete && zan.complete && !(t.closest && t.closest(LIBRE)); }

  function iniciar() {
    cv = document.createElement("canvas");
    cv.className = "xmas-suelo"; cv.setAttribute("aria-hidden", "true");
    document.body.appendChild(cv);
    g = cv.getContext("2d");
    var reset = document.createElement("button");
    reset.type = "button"; reset.className = "fx-toggle xmas-reset mono";
    function texto() { reset.textContent = html.lang === "en" ? "Drag the snow ☃ · Reset" : "Arrastra la nieve ☃ · Reiniciar"; }
    texto(); new MutationObserver(texto).observe(html, { attributes: true, attributeFilter: ["lang"] });
    reset.addEventListener("click", function () { est.munecos = []; est.zanahorias = [0.14, 0.33, 0.66, 0.86]; guardar(); dibujar(); });
    document.body.appendChild(reset);

    function medir() { W = cv.width = window.innerWidth; H = cv.height = window.innerHeight; E = W < 700 ? 4 : 6; g.imageSmoothingEnabled = false; dibujar(); }
    addEventListener("resize", medir); medir();

    // la nieve sube poco a poco
    setInterval(function () {
      if (document.hidden || apagado() || est.nieve >= 46) return;
      est.nieve += 1; guardar(); dibujar();
    }, 1200);

    addEventListener("pointerdown", function (e) {
      comerClick = false;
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
      if (comerClick && !e.target.closest(LIBRE)) { e.preventDefault(); e.stopPropagation(); }
      comerClick = false;
    }, true);
  }

  var faltan = 2;
  function listo() { if (!--faltan) dibujar(); }
  tex.onload = zan.onload = listo;
  tex.src = assets + "img/mob/snow_golem.png";
  zan.src = assets + "img/mob/carrot.png";
  iniciar();
})();
