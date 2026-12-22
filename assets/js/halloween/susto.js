/* Halloween, solo en la portada: de vez en cuando la cara de Minecrifty aparece en toda la pantalla durante 1 segundo.
 * No sale con "Quitar efectos y sustos" ni si el visitante pide menos movimiento. ?susto=1 lo prueba a los 3 s. */
(function () {
  "use strict";
  var html = document.documentElement;
  if (!html.classList.contains("halloween") || !document.querySelector(".hero-art")) return;
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var assets = document.currentScript.src.replace(/js\/halloween\/susto\.js.*$/, "");
  var skin = new Image(), audio = null;
  skin.src = assets + "img/skin/halloween/normal.png";

  // los navegadores solo dejan sonar después de que el visitante toca o teclea algo
  function desbloquear() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!audio && AC) audio = new AC();
      if (audio && audio.state === "suspended") audio.resume();
    } catch (e) {}
  }
  addEventListener("pointerdown", desbloquear);
  addEventListener("keydown", desbloquear);

  function grito() {
    if (!audio || audio.state !== "running") return;
    var t = audio.currentTime, vol = audio.createGain();
    vol.gain.setValueAtTime(0.0001, t);
    vol.gain.exponentialRampToValueAtTime(0.22, t + 0.03);
    vol.gain.exponentialRampToValueAtTime(0.0001, t + 1);
    vol.connect(audio.destination);
    [620, 655, 931].forEach(function (f) {
      var o = audio.createOscillator(), vib = audio.createOscillator(), prof = audio.createGain();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 2, t + 0.18);
      o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 1);
      vib.frequency.value = 28; prof.gain.value = 45;
      vib.connect(prof); prof.connect(o.frequency); o.connect(vol);
      o.start(t); vib.start(t); o.stop(t + 1); vib.stop(t + 1);
    });
  }

  function cara() {
    var cv = document.createElement("canvas"); cv.width = cv.height = 64;
    var g = cv.getContext("2d"); g.imageSmoothingEnabled = false;
    g.drawImage(skin, 8, 8, 8, 8, 0, 0, 64, 64);
    g.drawImage(skin, 40, 8, 8, 8, 0, 0, 64, 64);
    // ojos encendidos y boca abierta
    g.fillStyle = "#ff7a00"; g.fillRect(8, 32, 16, 16); g.fillRect(40, 32, 16, 16);
    g.fillStyle = "#fff4c2"; g.fillRect(16, 40, 8, 8); g.fillRect(40, 40, 8, 8);
    g.fillStyle = "#120008"; g.fillRect(16, 50, 32, 14);
    g.fillStyle = "#fff"; [16, 28, 40].forEach(function (x) { g.fillRect(x, 50, 8, 4); });
    return cv;
  }

  function ocupado() {
    var el = document.activeElement;
    return document.hidden || html.classList.contains("sin-efectos") || html.classList.contains("auth-open") || (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
  }
  function susto() {
    if (ocupado() || !skin.complete || !skin.naturalWidth) return;
    var d = document.createElement("div");
    d.className = "hw-susto";
    d.setAttribute("aria-hidden", "true");
    d.appendChild(cara());
    d.addEventListener("click", function () { d.remove(); });
    document.body.appendChild(d);
    grito();
    setTimeout(function () { d.remove(); }, 1000);
  }
  function programar(min, max) {
    setTimeout(function () { susto(); programar(60, 150); }, (min + Math.random() * (max - min)) * 1000);
  }
  if (/[?&]susto=1/.test(location.search)) programar(3, 3); else programar(20, 45);
})();
