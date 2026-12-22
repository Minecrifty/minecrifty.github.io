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

  /* ---------- Transición: una oleada de murciélagos sube, tapa la pantalla y sigue de largo en la página nueva ---------- */
  var activo = false, FONDO = "23,13,38", ESCALA = 0.5; // el lienzo va a media resolución: 4 veces menos píxeles
  function sinMovimiento() {
    return html.classList.contains("sin-efectos") || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  }
  function destapar() { html.classList.remove("hw-llega", "hw-pasando"); }
  function nube(entrando, alTerminar) {
    var cv = document.createElement("canvas"); cv.className = "hw-paso"; cv.setAttribute("aria-hidden", "true");
    var w = window.innerWidth, h = window.innerHeight;
    cv.width = Math.ceil(w * ESCALA); cv.height = Math.ceil(h * ESCALA);
    var ctx = cv.getContext("2d"), dur = entrando ? 380 : 480, t = 0, antes = null;
    ctx.setTransform(ESCALA, 0, 0, ESCALA, 0, 0);
    ctx.imageSmoothingEnabled = false;
    // repartidos en cuadrícula (con desorden) para que no queden huecos ni montones
    var bats = [], base = Math.max(120, Math.min(230, w / 5)), col = Math.ceil(w / (base * 0.8)), fil = Math.ceil(h * 1.2 / (base * 0.65));
    for (var f = 0; f < fil; f++) for (var c = 0; c < col; c++) bats.push({
      x: (c + 0.5 + (Math.random() - 0.5) * 0.8 + (f % 2) * 0.3 - 0.15) * w / col,
      y: -0.1 * h + (f + 0.5 + (Math.random() - 0.5) * 0.7) * h * 1.2 / fil,
      s: base * (0.75 + Math.random() * 0.6), p: Math.random(), v: 1 + Math.random() * 0.35, o: (Math.random() - 0.5) * 40
    });
    bats.sort(function (m, n) { return m.s - n.s; }); // los grandes van delante

    function cortina(e) { // fondo morado que sube junto con la oleada
      var borde = h * 0.35, g;
      if (entrando) {
        var arriba = h - e * (h + borde);
        g = ctx.createLinearGradient(0, arriba, 0, arriba + borde);
        g.addColorStop(0, "rgba(" + FONDO + ",0)"); g.addColorStop(1, "rgb(" + FONDO + ")");
        ctx.fillStyle = g; ctx.fillRect(0, arriba, w, borde);
        ctx.fillStyle = "rgb(" + FONDO + ")"; ctx.fillRect(0, arriba + borde - 1, w, Math.max(0, h - arriba - borde + 1));
      } else {
        var abajo = h - e * (h + borde);
        g = ctx.createLinearGradient(0, abajo, 0, abajo + borde);
        g.addColorStop(0, "rgb(" + FONDO + ")"); g.addColorStop(1, "rgba(" + FONDO + ",0)");
        ctx.fillStyle = g; ctx.fillRect(0, abajo, w, borde);
        ctx.fillStyle = "rgb(" + FONDO + ")"; ctx.fillRect(0, 0, w, Math.max(0, abajo + 1));
      }
    }
    function pintar() {
      var k = t / dur, e = entrando ? k * k : 1 - (1 - k) * (1 - k); // acelera al salir y frena al llegar
      ctx.clearRect(0, 0, w, h);
      cortina(e);
      for (var i = 0; i < bats.length; i++) {
        var b = bats[i], y = b.y + (entrando ? (1 - e) * 1.25 : -e * 1.4) * h * b.v;
        if (y < -b.s || y > h + b.s) continue; // no dibujar lo que no se ve
        dibujar(ctx, b.x + b.o * (entrando ? 1 - e : -e) * 3, y, b.s, b.p + t / 450);
      }
    }
    function paso(now) {
      // se avanza máximo 34 ms por cuadro: si la página va cargando, no da saltos
      if (antes !== null) t = Math.min(dur, t + Math.min(34, now - antes));
      antes = now;
      pintar();
      if (t < dur) requestAnimationFrame(paso);
      else if (alTerminar) alTerminar();
      else { cv.remove(); destapar(); }
    }
    document.body.appendChild(cv);
    html.classList.add("hw-pasando");
    pintar();
    if (!entrando) html.classList.remove("hw-llega"); // el lienzo ya tapa la pantalla
    requestAnimationFrame(paso);
  }

  function precargar(url) {
    var l = document.createElement("link"); l.rel = "prefetch"; l.href = url; document.head.appendChild(l);
  }

  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || sinMovimiento() || !cuadros.length) return;
    if ((a.target && a.target !== "_self") || a.hasAttribute("download")) return;
    var u = new URL(a.href, location.href);
    if (u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search)) return;
    e.preventDefault();
    if (activo) return;
    activo = true;
    precargar(u.href); // la página nueva se va descargando mientras pasan los murciélagos
    nube(true, function () {
      try { sessionStorage.setItem("murcis", "1"); } catch (err) {}
      location.href = u.href;
    });
  });

  // Al llegar: se tapa la pantalla desde el primer momento, para que no parpadee la página antes de la oleada
  var viene = false;
  try { viene = sessionStorage.getItem("murcis") === "1"; sessionStorage.removeItem("murcis"); } catch (e) {}
  if (viene && !sinMovimiento()) {
    html.classList.add("hw-llega");
    var seguro = setTimeout(destapar, 2000); // por si la textura no carga
    var listo = function () {
      if (!document.body || !cuadros.length || !html.classList.contains("hw-llega")) return;
      clearTimeout(seguro); nube(false);
    };
    document.addEventListener("DOMContentLoaded", listo);
    tex.addEventListener("load", listo);
  }
  // al volver con el botón "atrás" no debe quedarse la nube
  window.addEventListener("pageshow", function (e) {
    if (!e.persisted) return;
    activo = false;
    destapar();
    [].forEach.call(document.querySelectorAll(".hw-paso"), function (n) { n.remove(); });
  });
})();
