/* Minecrifty Web — festividades. Se encienden solas según la fecha del visitante:
 *   1 = Navidad (1 al 31 de diciembre) · 2 = Halloween (1 de octubre al 3 de noviembre) · 3 = ninguna
 * Para probar una, agrega ?festividad=1, 2 o 3 a la dirección (dura hasta cerrar la pestaña).
 * Va en el <head> para que los colores se apliquen antes de pintar la página. */
(function () {
  "use strict";
  var force = null;
  try {
    var q = /[?&]festividad=([123])(?!\d)/.exec(location.search);
    if (q) sessionStorage.setItem("festividad", q[1]);
    force = q ? q[1] : sessionStorage.getItem("festividad");
  } catch (e) {}
  var hoy = new Date(), mes = hoy.getMonth();   // 0 = enero
  var fiesta = +force || (mes === 11 ? 1 : (mes === 9 || (mes === 10 && hoy.getDate() <= 3)) ? 2 : 3);

  var html = document.documentElement;
  if (fiesta === 2) html.classList.add("halloween");   // la decoración de Halloween está pendiente
  if (fiesta !== 1) return;
  html.classList.add("xmas");

  var sinEfectos = false;
  try { sinEfectos = localStorage.getItem("sinEfectos") === "1"; } catch (e) {}
  if (sinEfectos) html.classList.add("sin-efectos");

  function boton() {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "fx-toggle mono";
    function pintar() {
      var off = html.classList.contains("sin-efectos"), en = html.lang === "en";
      b.textContent = off ? (en ? "Turn effects on" : "Activar efectos") : (en ? "Turn effects off" : "Quitar efectos");
    }
    b.addEventListener("click", function () {
      var off = html.classList.toggle("sin-efectos");
      try { localStorage.setItem("sinEfectos", off ? "1" : "0"); } catch (e) {}
      pintar();
    });
    new MutationObserver(pintar).observe(html, { attributes: true, attributeFilter: ["lang"] });
    pintar();
    document.body.appendChild(b);
  }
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
      if (html.classList.contains("sin-efectos")) { requestAnimationFrame(frame); return; }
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
    boton();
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
