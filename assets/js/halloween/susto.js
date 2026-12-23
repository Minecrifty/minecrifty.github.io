/* Halloween: la cara de Minecrifty salta a pantalla completa con un grito.
 * El primer susto sale entre 4 y 9 s después de entrar y luego cada 30 s aprox. (aunque cambies de página).
 * Los navegadores no dejan sonar nada antes de que el visitante haga clic: por eso hay una pantalla de entrada.
 * No sale con "Quitar efectos y sustos" ni si el visitante pide menos movimiento. ?susto=1 lo prueba a los 3 s. */
(function () {
  "use strict";
  var html = document.documentElement;
  if (!html.classList.contains("halloween")) return;
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var assets = document.currentScript.src.replace(/js\/halloween\/susto\.js.*$/, "");
  var skin = new Image(), audio = null, gritos = {}, reloj = 0;
  skin.src = assets + "img/skin/halloween/normal.png";

  function leer(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function guardar(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }

  /* ---------- Sonido (se genera aquí, no necesita archivo) ---------- */
  function desbloquear() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audio) audio = new AC();
      if (audio.state !== "running") audio.resume();
    } catch (e) {}
  }
  var azar = function () { return Math.random() * 2 - 1; };
  var sierra = function (f, t) { return ((f * t) % 1) * 2 - 1; };
  // cada sonido: [duración, función(segundo) → muestra]
  var SONIDOS = {
    cara: [1.5, function (t) { var f = t < 0.12 ? 500 + t * 6600 : 1300 - (t - 0.12) * 420; f += 40 * Math.sin(t * 190);
      return (sierra(f, t) + sierra(f * 1.06, t) + sierra(f * 1.49, t)) * 0.4 + azar() * 0.6; }],
    creeper: [1.6, function (t) { return t < 0.65 ? azar() * (0.15 + t) * (Math.sin(t * 40) > -0.6 ? 1 : 0.3)   // siseo
      : (azar() * 1.5 + Math.sin(2 * Math.PI * (90 - t * 40) * t) * 2) * Math.exp(-(t - 0.65) * 3); }],       // explosión
    enderman: [1.5, function (t) { var f = 210 + 160 * Math.sin(t * 23); return (sierra(f, t) + sierra(f * 1.03, t) * 0.8 + azar() * 0.5) * (Math.sin(t * 95) > -0.3 ? 1 : 0.2); }],
    ghast: [1.6, function (t) { var f = 900 + 500 * Math.sin(t * 4.5) + 60 * Math.sin(t * 55); return Math.sin(2 * Math.PI * f * t) * 0.8 + sierra(f * 0.5, t) * 0.4 + azar() * 0.15; }],
    arana: [1.3, function (t) { return (azar() * 1.2 + sierra(130, t)) * (Math.sin(t * 2 * Math.PI * 28) > 0 ? 1 : 0.15); }],
    murcielagos: [1.5, function (t) { var f = 2600 + 900 * Math.sin(t * 61) + 500 * Math.sin(t * 17); return Math.sin(2 * Math.PI * f * t) * (Math.sin(t * 75) > 0 ? 0.7 : 0.1) + azar() * 0.25; }]
  };
  function sintetizar(nombre) {
    if (gritos[nombre]) return gritos[nombre];
    var dur = SONIDOS[nombre][0], fn = SONIDOS[nombre][1], sr = audio.sampleRate, n = Math.floor(sr * dur), buf = audio.createBuffer(1, n, sr), d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) { var t = i / sr; d[i] = Math.tanh(fn(t) * 2.8) * Math.min(1, t / 0.012) * Math.min(1, (dur - t) / 0.3); }
    return (gritos[nombre] = buf);
  }
  function grito(nombre) {
    if (!audio || audio.state !== "running") return;
    var src = audio.createBufferSource(), vol = audio.createGain(), lim = audio.createDynamicsCompressor();
    src.buffer = sintetizar(nombre);
    vol.gain.value = 0.6; lim.threshold.value = -8; lim.ratio.value = 12;
    src.connect(vol); vol.connect(lim); lim.connect(audio.destination);
    src.start();
  }
  addEventListener("pointerdown", desbloquear);
  addEventListener("keydown", desbloquear);

  /* ---------- La cara ---------- */
  function pintar(g, t) {
    var abre = Math.min(1, t / 160), i;
    g.clearRect(0, 0, 256, 256);
    g.drawImage(skin, 8, 8, 8, 8, 0, 0, 256, 256);
    g.drawImage(skin, 40, 8, 8, 8, 0, 0, 256, 256);
    g.fillStyle = "rgba(25,0,35,.35)"; g.fillRect(0, 0, 256, 256);
    // cuencas negras con pupilas rojas que tiemblan
    [32, 160].forEach(function (x) {
      g.fillStyle = "#050007"; g.fillRect(x - 8, 112, 80, 64);
      var dx = Math.round(Math.random() * 2) * 4;
      g.fillStyle = "#ff1a1a"; g.fillRect(x + 16 + dx, 128, 32, 32);
      g.fillStyle = "#fff4c2"; g.fillRect(x + 24 + dx, 136, 8, 8);
      g.fillStyle = "#a80000"; g.fillRect(x + 8, 176, 12, 24 + abre * 40);
    });
    // boca que se abre, con colmillos
    var alto = 20 + abre * 56, y = 256 - alto;
    g.fillStyle = "#0a0004"; g.fillRect(48, y, 160, alto);
    g.fillStyle = "#7a0010"; g.fillRect(88, 256 - alto * 0.3, 80, alto * 0.3);
    g.fillStyle = "#f5ecd7";
    for (i = 0; i < 6; i++) {
      var x = 52 + i * 26;
      g.fillRect(x, y, 18, i % 5 === 0 ? 28 : 16);
      g.fillRect(x, 244, 18, 12);
    }
    // cortes de glitch
    if (Math.random() < 0.4) {
      var cy = Math.floor(Math.random() * 14) * 16;
      g.drawImage(g.canvas, 0, cy, 256, 16, (Math.random() - 0.5) * 48, cy, 256, 16);
    }
  }

  var mobs = {};
  ["creeper", "enderman", "ghast_shooting"].forEach(function (n) { mobs[n] = new Image(); mobs[n].src = assets + "img/mob/" + n + ".png"; });
  var arana = new Image();

  function cabeza(g, img, u, v, n, t) { // cara frontal de la textura oficial
    var k = img.width / (n === 16 ? 64 : 64), temblor = Math.sin(t / 18) * 4;
    g.drawImage(img, u * k, v * k, n * k, n * k, temblor, 0, 256, 256);
  }
  var PINTAR = {
    cara: pintar,
    creeper: function (g, t) {
      g.clearRect(0, 0, 256, 256); cabeza(g, mobs.creeper, 8, 8, 8, t);
      if (t < 650 && Math.floor(t / 130) % 2) { g.fillStyle = "rgba(255,255,255,.55)"; g.fillRect(0, 0, 256, 256); } // parpadeo antes de explotar
      if (t > 650) for (var i = 0; i < 40; i++) { var c = 20 + Math.random() * 70; g.fillStyle = ["#fff", "#ddd", "#ffb02e", "#777"][i % 4]; g.fillRect(Math.random() * 256 - c / 2, Math.random() * 256 - c / 2, c, c); }
    },
    enderman: function (g, t) {
      g.clearRect(0, 0, 256, 256); cabeza(g, mobs.enderman, 8, 8, 8, t * 3);
      for (var i = 0; i < 24; i++) { g.fillStyle = i % 2 ? "#e879ff" : "#9b30d9"; g.fillRect(Math.random() * 256, Math.random() * 256, 7, 7); }
    },
    ghast: function (g, t) { g.clearRect(0, 0, 256, 256); cabeza(g, mobs.ghast_shooting, 16, 16, 16, t / 2); },
    arana: function (g) { g.clearRect(0, 0, 256, 256); if (arana.complete && arana.naturalWidth) g.drawImage(arana, -22, 8, 300, 240); },
    murcielagos: function (g, t) {
      g.clearRect(0, 0, 256, 256);
      if (window.MCBat) for (var i = 0; i < 9; i++) window.MCBat.dibujar(g, 128 + Math.sin(i * 2.4) * (50 + t / 20), 128 + Math.cos(i * 2.4) * (50 + t / 25), 55 + t / 30 + i * 4, t / 250 + i / 9);
    }
  };
  function siguiente() { // en orden al azar y sin repetir hasta que salgan todos
    var q = /[?&]tipo=(\w+)/.exec(location.search);
    if (q && PINTAR[q[1]]) return q[1];
    var bolsa = (leer("susto-bolsa") || "").split(",").filter(function (n) { return PINTAR[n]; });
    if (!bolsa.length) bolsa = Object.keys(PINTAR).sort(function () { return Math.random() - 0.5; });
    var n = bolsa.pop();
    guardar("susto-bolsa", bolsa.join(","));
    return n;
  }

  var activo = false;
  function susto() {
    activo = true;
    var d = document.createElement("div"), cv = document.createElement("canvas"), t0 = performance.now(), raf = 0, antes = 0;
    var tipo = siguiente(), dibuja = PINTAR[tipo];
    var v = getComputedStyle(html).getPropertyValue("--arana");
    if (v) arana.src = v.trim().replace(/^url\(["']?|["']?\)$/g, "");
    d.className = "hw-susto hw-s-" + tipo; d.setAttribute("aria-hidden", "true");
    cv.width = cv.height = 256;
    var g = cv.getContext("2d"); g.imageSmoothingEnabled = false;
    d.appendChild(cv); document.body.appendChild(d);
    function paso(now) {
      if (now - antes > 50) { dibuja(g, now - t0); antes = now; }
      raf = requestAnimationFrame(paso);
    }
    paso(t0 + 1);
    grito(tipo);
    if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate([200, 50, 300]);
    function quitar() { cancelAnimationFrame(raf); d.remove(); activo = false; }
    d.addEventListener("click", quitar);
    setTimeout(quitar, 1600);
  }

  /* ---------- Cuándo sale ---------- */
  function ocupado() {
    var el = document.activeElement, c = html.classList;
    return document.hidden || activo || c.contains("sin-efectos") || c.contains("auth-open") || c.contains("lb-open") || c.contains("hw-pasando") ||
      !!document.fullscreenElement || !skin.complete || !skin.naturalWidth || (el && /^(INPUT|TEXTAREA|SELECT|IFRAME)$/.test(el.tagName));
  }
  function programar(seg) { guardar("susto-sig", Date.now() + seg * 1000); esperar(seg); }
  function esperar(seg) {
    clearTimeout(reloj);
    reloj = setTimeout(function () {
      if (ocupado()) return esperar(3); // si no es buen momento, reintenta en 3 s
      susto();
      programar(27 + Math.random() * 6);
    }, seg * 1000);
  }
  function arrancar() {
    if (/[?&]susto=1/.test(location.search)) return programar(3);
    var sig = +leer("susto-sig");
    if (sig) esperar(Math.max(3, (sig - Date.now()) / 1000));
    else programar(4 + Math.random() * 5);
  }

  /* ---------- Pantalla de entrada (una vez por visita): su clic activa el sonido ---------- */
  function entrada() {
    var en = html.lang === "en", d = document.createElement("div");
    d.className = "hw-entrada"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true");
    d.innerHTML = "<p>" + (en ? "Do you dare to enter?" : "¿Te atreves a entrar?") + "</p><small>" +
      (en ? "Contains jump scares with loud sound" : "Contiene sustos con sonido fuerte") + "</small>" +
      '<button type="button" class="si">' + (en ? "Enter" : "Entrar") + '</button>' +
      '<button type="button" class="no">' + (en ? "Enter without scares" : "Entrar sin sustos") + "</button>";
    document.body.appendChild(d);
    d.querySelector(".si").focus();
    d.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      d.remove();
      guardar("susto-ok", b.className);
      if (b.className === "si") { desbloquear(); arrancar(); }
    });
  }

  var eleccion = leer("susto-ok");
  if (eleccion === "no") return;
  if (eleccion === "si" || html.classList.contains("sin-efectos")) { desbloquear(); arrancar(); }
  else entrada();
})();
