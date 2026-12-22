/* Minecrifty Web — versión navideña. Se enciende sola del 1 al 31 de diciembre (fecha del visitante).
 * Para probarla en otra fecha agrega ?navidad=1 a la dirección; con ?navidad=0 se apaga (dura hasta cerrar la pestaña).
 * Va en el <head> para que los colores se apliquen antes de pintar la página. */
(function () {
  "use strict";
  var force = null;
  try {
    var q = /[?&]navidad=([01])/.exec(location.search);
    if (q) sessionStorage.setItem("xmas", q[1]);
    force = q ? q[1] : sessionStorage.getItem("xmas");
  } catch (e) {}
  if (!(force === "1" || (force !== "0" && new Date().getMonth() === 11))) return;   // 11 = diciembre

  var html = document.documentElement;
  html.classList.add("xmas");
  var self = document.currentScript.src;
  var assets = self.replace(/js\/xmas\.js.*$/, "");

  function lights() {
    var header = document.querySelector(".site-header");
    if (!header) return;
    var row = document.createElement("div");
    row.className = "xmas-lights";
    row.setAttribute("aria-hidden", "true");
    for (var i = 0; i < 80; i++) row.appendChild(document.createElement("i"));
    header.appendChild(row);
  }

  function snow() {
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var cv = document.createElement("canvas");
    cv.className = "xmas-snow";
    cv.setAttribute("aria-hidden", "true");
    document.body.appendChild(cv);
    var ctx = cv.getContext("2d"), flakes = [], w = 0, h = 0, last = 0;
    function make(anywhere) {
      var size = 2 + Math.floor(Math.random() * 3);   // copos cuadrados, estilo Minecraft
      return { x: Math.random() * w, y: anywhere ? Math.random() * h : -size, s: size, v: 14 + size * 9, p: Math.random() * 6.3 };
    }
    function resize() {
      w = cv.width = window.innerWidth; h = cv.height = window.innerHeight;
      var n = Math.min(110, Math.round(w / 13));
      flakes = [];
      for (var i = 0; i < n; i++) flakes.push(make(true));
    }
    function frame(now) {
      var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#fff";
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        f.y += f.v * dt; f.p += dt; f.x += Math.sin(f.p) * 12 * dt;
        if (f.y > h) f = flakes[i] = make(false);
        ctx.globalAlpha = 0.25 + f.s * 0.12;
        ctx.fillRect(Math.round(f.x), Math.round(f.y), f.s, f.s);
      }
      requestAnimationFrame(frame);
    }
    addEventListener("resize", resize);
    resize();
    requestAnimationFrame(frame);
  }

  document.addEventListener("DOMContentLoaded", function () {
    lights();
    snow();
    var wave = document.querySelector(".hero-art .wave");
    if (wave) wave.src = assets + "img/minecrifty-wave-navidad.webp";
    var hi = document.querySelector("[data-greeting]");
    if (hi) {
      var list = ["¡Feliz Navidad!", "Jo jo jo", "¡Felices fiestas!", "¿Ya pusiste el arbolito?"];
      // se espera a que main.js ponga su frase normal para reemplazarla
      setTimeout(function () { hi.textContent = list[Math.floor(Math.random() * list.length)]; }, 0);
    }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = "#0f1014";
  });
})();
