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
  if (fiesta === 3) return;
  var noche = fiesta === 2;   // Halloween
  html.classList.add(noche ? "halloween" : "xmas");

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

  // Halloween: hojas secas que caen y algunos murciélagos que cruzan
  function murcielagos(cv) {
    var ctx = cv.getContext("2d"), w = 0, h = 0, last = 0, hojas = [], bats = [];
    var FORMA = ["X.........X", "XX..X.X..XX", "XXXXXXXXXXX", "X.XXXXXXX.X", "....X.X...."];
    function hoja(dondeSea) {
      return { x: Math.random() * w, y: dondeSea ? Math.random() * h : -6, s: 3 + Math.floor(Math.random() * 3), v: 20 + Math.random() * 30, p: Math.random() * 6.3,
        c: ["#ff8a1f", "#c9560c", "#8a4b1d"][Math.floor(Math.random() * 3)] };
    }
    function bat() { return { x: -40 - Math.random() * w, y: 90 + Math.random() * h * 0.6, v: 50 + Math.random() * 50, s: 2 + Math.floor(Math.random() * 2), p: Math.random() * 6.3 }; }
    function resize() {
      w = cv.width = window.innerWidth; h = cv.height = window.innerHeight;
      hojas = []; bats = [];
      for (var i = 0; i < Math.min(40, Math.round(w / 32)); i++) hojas.push(hoja(true));
      for (var j = 0; j < (w < 700 ? 3 : 5); j++) { var b = bat(); b.x = Math.random() * w; bats.push(b); }
    }
    function frame(now) {
      requestAnimationFrame(frame);
      var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      if (html.classList.contains("sin-efectos")) return;
      ctx.clearRect(0, 0, w, h);
      hojas.forEach(function (f, i) {
        f.y += f.v * dt; f.p += dt * 1.5; f.x += Math.sin(f.p) * 25 * dt;
        if (f.y > h) f = hojas[i] = hoja(false);
        ctx.globalAlpha = 0.7; ctx.fillStyle = f.c; ctx.fillRect(Math.round(f.x), Math.round(f.y), f.s, f.s);
      });
      ctx.globalAlpha = 0.85; ctx.fillStyle = "#8d5bd6";
      bats.forEach(function (b, i) {
        b.x += b.v * dt; b.p += dt * 9;
        if (b.x > w + 40) b = bats[i] = bat();
        var ala = Math.sin(b.p) * 1.5;
        FORMA.forEach(function (fila, y) {
          for (var x = 0; x < fila.length; x++) if (fila[x] === "X")
            ctx.fillRect(Math.round(b.x + x * b.s), Math.round(b.y + y * b.s + Math.sin(b.p / 4) * 8 + (Math.abs(x - 5) / 5) * ala * b.s), b.s, b.s);
        });
      });
    }
    addEventListener("resize", resize);
    resize();
    requestAnimationFrame(frame);
  }

  function snow() {
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var cv = document.createElement("canvas");
    cv.className = "xmas-snow";
    cv.setAttribute("aria-hidden", "true");
    document.body.appendChild(cv);
    if (noche) { murcielagos(cv); return; }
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
    if (wave && !noche) wave.src = assets + "img/minecrifty-wave-navidad.webp";
    var hi = document.querySelector("[data-greeting]");
    if (hi) {
      var list = noche ? ["¡Feliz Halloween!", "¡Bu!", "¿Dulce o truco?", "Cuidado con los creepers"] : ["¡Feliz Navidad!", "Jo jo jo", "¡Felices fiestas!", "¿Ya pusiste el arbolito?"];
      // se espera a que main.js ponga su frase normal para reemplazarla
      setTimeout(function () { hi.textContent = list[Math.floor(Math.random() * list.length)]; }, 0);
    }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = "#0f1014";
  });
})();
