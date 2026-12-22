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
  var skin = new Image(), audio = null, grabado = null, reloj = 0;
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
      if (!grabado) grabado = crearGrito(audio);
    } catch (e) {}
  }
  function crearGrito(ac) {
    var sr = ac.sampleRate, dur = 1.5, n = Math.floor(sr * dur), buf = ac.createBuffer(1, n, sr), d = buf.getChannelData(0);
    var voces = [1, 1.06, 1.49, 0.5], fase = [0, 0, 0, 0], temblor = 0;
    for (var i = 0; i < n; i++) {
      var t = i / sr;
      if (i % 200 === 0) temblor = (Math.random() - 0.5) * 0.09; // voz quebrada
      var tono = (t < 0.12 ? 500 + t / 0.12 * 800 : 1300 - (t - 0.12) * 420) * (1 + temblor + 0.05 * Math.sin(t * 190));
      var v = 0;
      for (var j = 0; j < 4; j++) { fase[j] = (fase[j] + tono * voces[j] / sr) % 1; v += fase[j] * 2 - 1; }
      v = v * 0.35 + (Math.random() * 2 - 1) * (t < 0.08 ? 1.4 : 0.55); // golpe inicial + aire
      v *= 0.7 + 0.3 * Math.sin(t * 2 * Math.PI * 75);                  // aspereza
      var env = Math.min(1, t / 0.012) * Math.min(1, (dur - t) / 0.35);
      d[i] = Math.tanh(v * 3.5) * env;
    }
    return buf;
  }
  function grito() {
    if (!audio || !grabado || audio.state !== "running") return;
    var s = audio.createBufferSource(), medios = audio.createBiquadFilter(), vol = audio.createGain();
    s.buffer = grabado;
    medios.type = "peaking"; medios.frequency.value = 2800; medios.Q.value = 0.9; medios.gain.value = 9; // la zona que más sobresalta
    vol.gain.value = 0.6;
    var lim = audio.createDynamicsCompressor();
    lim.threshold.value = -8; lim.ratio.value = 12;
    s.connect(medios); medios.connect(vol); vol.connect(lim); lim.connect(audio.destination);
    s.start();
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

  var activo = false;
  function susto() {
    activo = true;
    var d = document.createElement("div"), cv = document.createElement("canvas"), t0 = performance.now(), raf = 0, antes = 0;
    d.className = "hw-susto"; d.setAttribute("aria-hidden", "true");
    cv.width = cv.height = 256;
    var g = cv.getContext("2d"); g.imageSmoothingEnabled = false;
    d.appendChild(cv); document.body.appendChild(d);
    function paso(now) {
      if (now - antes > 50) { pintar(g, now - t0); antes = now; }
      raf = requestAnimationFrame(paso);
    }
    paso(t0 + 1);
    grito();
    if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate([200, 50, 300]);
    function quitar() { cancelAnimationFrame(raf); d.remove(); activo = false; }
    d.addEventListener("click", quitar);
    setTimeout(quitar, 1500);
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
