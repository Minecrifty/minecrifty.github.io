/* Murciélago de Minecraft Bedrock: modelo (geometry.bat_v2) y textura de Mojang, de github.com/Mojang/bedrock-samples.
 * Se dibuja una vez en varios cuadros de aleteo. También hace la transición entre páginas en Halloween. */
(function () {
  "use strict";
  var html = document.documentElement;
  if (!html.classList.contains("halloween")) return;
  var assets = document.currentScript.src.replace(/js\/halloween\/murcielago\.js.*$/, "");

  // [origen, tamaño, uv, giro del ala, giro de la punta]; las alas giran en x = ±1.5 y las puntas en x = ±3.5
  var CAJAS = [
    [[-1.5, 2, -1], [3, 5, 2], [0, 0]], [[-1.5, 0, 0], [3, 2, 0], [16, 16]],
    [[-2, 7, -1], [4, 3, 2], [0, 7]], [[-4, 8, 0], [3, 5, 0], [1, 15]], [[1, 8, 0], [3, 5, 0], [8, 15]],
    [[-3.5, 2, 0], [2, 7, 0], [12, 0], -1], [[-9.5, 1, 0], [6, 8, 0], [16, 0], -1, true],
    [[1.5, 2, 0], [2, 7, 0], [12, 7], 1], [[3.5, 1, 0], [6, 8, 0], [16, 8], 1, true]
  ];
  var N = 8, W = 160, H = 120, E = 7, cuadros = [];

  function girarY(p, a, cx) {
    var x = p[0] - cx, c = Math.cos(a), s = Math.sin(a);
    return [cx + x * c + p[2] * s, p[1], -x * s + p[2] * c];
  }
  function cuadro(tex, fase) {
    var cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    var g = cv.getContext("2d"), caras = [], a = Math.sin(fase) * 0.48;
    g.imageSmoothingEnabled = false;
    CAJAS.forEach(function (c) {
      var o = c[0], s = c[1], u = c[2][0], v = c[2][1], x = o[0], y = o[1], z = o[2], w = s[0], h = s[1], d = s[2], lado = c[3];
      function pos(p) {
        if (lado) {
          if (c[4]) p = girarY(p, -lado * a * 0.6, lado * 3.5);
          p = girarY(p, -lado * a, lado * 1.5);
        }
        p = girarY(p, 0.3, 0);                       // se ve un poco de lado
        var k = 0.18, yy = p[1] - 7;                 // y un poco desde arriba
        return [p[0], yy * Math.cos(k) - p[2] * Math.sin(k), yy * Math.sin(k) + p[2] * Math.cos(k)];
      }
      // esquinas arriba-izq, arriba-der, abajo-izq y zona de textura
      var lista = [[[x, y + h, z + d], [x + w, y + h, z + d], [x, y, z + d], u + d, v + d, w, h, 1]];
      if (d) lista.push([[x, y + h, z], [x, y + h, z + d], [x, y, z], u, v + d, d, h, 0.75],
                        [[x, y + h, z], [x + w, y + h, z], [x, y + h, z + d], u + d, v, w, d, 1.15]);
      lista.forEach(function (f) {
        var p = f.slice(0, 3).map(pos);
        caras.push({ p: p, f: f, z: (p[1][2] + p[2][2]) / 2 });
      });
    });
    caras.sort(function (m, n) { return m.z - n.z; }).forEach(function (c) {
      var f = c.f, q = c.p.map(function (p) { return [W / 2 + p[0] * E, H / 2 - p[1] * E]; });
      g.setTransform((q[1][0] - q[0][0]) / f[5], (q[1][1] - q[0][1]) / f[5], (q[2][0] - q[0][0]) / f[6], (q[2][1] - q[0][1]) / f[6], q[0][0], q[0][1]);
      g.drawImage(tex, f[3], f[4], f[5], f[6], 0, 0, f[5], f[6]);
    });
    return cv;
  }

  var tex = new Image();
  tex.onload = function () { for (var i = 0; i < N; i++) cuadros.push(cuadro(tex, i / N * 2 * Math.PI)); };
  tex.src = assets + "img/mob/bat.png";

  function dibujar(ctx, x, y, ancho, t) {
    if (!cuadros.length) return;
    var f = cuadros[Math.floor(((t * 1.8) % 1 + 1) % 1 * N)];
    ctx.drawImage(f, x - ancho / 2, y - ancho * H / W / 2, ancho, ancho * H / W);
  }
  window.MCBat = { dibujar: dibujar };

  /* ---------- Transición: una nube de murciélagos tapa la pantalla y se va en la página nueva ---------- */
  var activo = false;
  function sinMovimiento() {
    return html.classList.contains("sin-efectos") || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  }
  function nube(entrando, alTerminar) {
    var cv = document.createElement("canvas"); cv.className = "hw-paso"; cv.setAttribute("aria-hidden", "true");
    var w = cv.width = window.innerWidth, h = cv.height = window.innerHeight, ctx = cv.getContext("2d");
    var bats = [], dur = 650, t0 = null;
    for (var i = 0; i < 45; i++) bats.push({ x: Math.random() * w, y: Math.random() * h, s: 110 + Math.random() * 200, p: Math.random(), dx: Math.random() - 0.5 });
    function paso(now) {
      if (t0 === null) t0 = now;
      var k = Math.min(1, (now - t0) / dur), lejos = entrando ? 1 - k : k; // lejos: 1 = fuera de la pantalla
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "rgba(23,13,38," + (1 - lejos) + ")"; ctx.fillRect(0, 0, w, h);
      ctx.imageSmoothingEnabled = false;
      bats.forEach(function (b) { dibujar(ctx, b.x + b.dx * w * lejos, b.y + (entrando ? 1 : -1) * lejos * (h + b.s), b.s, b.p + now / 500); });
      if (k < 1) requestAnimationFrame(paso);
      else if (alTerminar) alTerminar(cv);
      else cv.remove();
    }
    document.body.appendChild(cv);
    paso(performance.now());
  }

  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || activo || sinMovimiento()) return;
    if ((a.target && a.target !== "_self") || a.hasAttribute("download")) return;
    var u = new URL(a.href, location.href);
    if (u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search)) return;
    e.preventDefault(); activo = true;
    nube(true, function () {
      try { sessionStorage.setItem("murcis", "1"); } catch (err) {}
      location.href = u.href;
    });
  });

  document.addEventListener("DOMContentLoaded", function () {
    var viene = false;
    try { viene = sessionStorage.getItem("murcis") === "1"; sessionStorage.removeItem("murcis"); } catch (e) {}
    if (viene && !sinMovimiento()) (tex.complete && cuadros.length) ? nube(false) : tex.addEventListener("load", function () { nube(false); });
  });
  // al volver con el botón "atrás" no debe quedarse la nube
  window.addEventListener("pageshow", function (e) {
    if (!e.persisted) return;
    activo = false;
    [].forEach.call(document.querySelectorAll(".hw-paso"), function (n) { n.remove(); });
  });
})();
