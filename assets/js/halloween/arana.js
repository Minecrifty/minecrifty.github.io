/* Arañas colgantes de Halloween: modelo (geometry.spider.v1.8) y textura oficiales de Mojang, de github.com/Mojang/bedrock-samples.
 * La araña se dibuja una sola vez y CSS la usa como imagen en .hw-aranas. */
(function () {
  "use strict";
  var assets = document.currentScript.src.replace(/js\/halloween\/arana\.js.*$/, "");
  var tex = new Image();
  tex.onload = function () {
    var cv = document.createElement("canvas"); cv.width = 300; cv.height = 240;
    var g = cv.getContext("2d"), partes = [], E = 8;
    g.imageSmoothingEnabled = false;
    var rad = Math.PI / 180, c = Math.cos(55 * rad), s = Math.sin(55 * rad);
    // de frente y colgando cabeza abajo
    function ver(p) { var x = -p[0], y = p[1] - 9, z = -p[2]; return [x, y * c - z * s, y * s + z * c]; }
    function caja(o, t, uv, mueve) {
      var x1 = o[0], y1 = o[1], z1 = o[2], x2 = x1 + t[0], y2 = y1 + t[1], z2 = z1 + t[2], w = t[0], h = t[1], d = t[2], u = uv[0], v = uv[1];
      var caras = [
        [[x2, y2, z1], [x1, y2, z1], [x2, y1, z1], u + d, v + d, w, h, 0],
        [[x1, y2, z2], [x2, y2, z2], [x1, y1, z2], u + 2 * d + w, v + d, w, h, 0.3],
        [[x1, y2, z1], [x1, y2, z2], [x1, y1, z1], u, v + d, d, h, 0.22],
        [[x2, y2, z2], [x2, y2, z1], [x2, y1, z2], u + d + w, v + d, d, h, 0.22],
        [[x1, y2, z2], [x2, y2, z2], [x1, y2, z1], u + d, v, w, d, 0]];
      var lista = [], prof = 0;
      caras.forEach(function (f) {
        var q = f.slice(0, 3).map(function (p) { return ver(mueve ? mueve(p) : p); });
        var m = q.map(function (p) { return [150 + p[0] * E, 110 - p[1] * E]; });
        prof += (q[1][2] + q[2][2]) / 10;
        if ((m[1][0] - m[0][0]) * (m[2][1] - m[0][1]) - (m[1][1] - m[0][1]) * (m[2][0] - m[0][0]) > 0) lista.push({ m: m, f: f });
      });
      partes.push({ caras: lista, z: prof });
    }
    caja([-5, 5, 3], [10, 8, 12], [0, 12]);   // abdomen
    caja([-3, 6, -3], [6, 6, 6], [0, 0]);     // tórax
    caja([-4, 5, -11], [8, 8, 8], [32, 4]);   // cabeza
    // 8 patas: abiertas en abanico y dobladas hacia abajo
    [[2, 45, 42], [1, 20, 32], [0, -20, 32], [-1, -45, 42]].forEach(function (l) {
      [-1, 1].forEach(function (lado) {
        var abre = l[1] * rad, baja = l[2] * rad;
        caja([0, -1, -1], [16, 2, 2], [18, 0], function (p) {
          var largo = p[0], y = p[1] * Math.cos(baja) - largo * Math.sin(baja), fuera = largo * Math.cos(baja) + p[1] * Math.sin(baja);
          return [lado * (3 + fuera * Math.cos(abre) - p[2] * Math.sin(abre)), 9 + y, l[0] + fuera * Math.sin(abre) + p[2] * Math.cos(abre)];
        });
      });
    });
    partes.sort(function (a, b) { return a.z - b.z; }).forEach(function (parte) {
      parte.caras.forEach(function (k) {
        var m = k.m, f = k.f;
        g.setTransform((m[1][0] - m[0][0]) / f[5], (m[1][1] - m[0][1]) / f[5], (m[2][0] - m[0][0]) / f[6], (m[2][1] - m[0][1]) / f[6], m[0][0], m[0][1]);
        g.drawImage(tex, f[3], f[4], f[5], f[6], 0, 0, f[5] + 0.03, f[6] + 0.03);
        if (f[7]) { g.fillStyle = "rgba(0,0,0," + f[7] + ")"; g.fillRect(0, 0, f[5], f[6]); }
      });
    });
    document.documentElement.style.setProperty("--arana", "url(" + cv.toDataURL() + ")");
    document.documentElement.classList.add("hay-arana");
  };
  tex.src = assets + "img/mob/spider.png";
})();
