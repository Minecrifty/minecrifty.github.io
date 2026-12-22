/* Dibuja el Minecrifty de la portada con WebGL a partir de modelo.js, pose.js y la skin.
 * Si algo falla, se queda la imagen fija de siempre. */
(function () {
  "use strict";
  var img = document.querySelector(".hero-art .wave"), M = window.MC3D_MODELO, C = window.MC3D_CONFIG;
  if (!img || !M || !C) return;
  var assets = document.currentScript.src.replace(/js\/minecrifty\/render\.js.*$/, "");
  var xmas = document.documentElement.classList.contains("xmas");
  var skin = new Image();
  skin.onload = function () { try { init(); } catch (e) { console.warn("Minecrifty 3D:", e); } };
  skin.src = assets + (xmas ? C.skinNavidad : C.skin);

  function rot(p, r) { // grados: primero x, luego y, luego z
    var x = p[0], y = p[1], z = p[2], k = Math.PI / 180, a, c, s, t;
    a = r[0] * k; c = Math.cos(a); s = Math.sin(a); t = y * c - z * s; z = y * s + z * c; y = t;
    a = r[1] * k; c = Math.cos(a); s = Math.sin(a); t = x * c + z * s; z = -x * s + z * c; x = t;
    a = r[2] * k; c = Math.cos(a); s = Math.sin(a); t = x * c - y * s; y = x * s + y * c; x = t;
    return [x, y, z];
  }
  function add(a, b, k) { return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }

  /* Las 6 caras de una caja: esquina superior izquierda, derecha, abajo, normal, medidas y zona de la skin */
  function faces(o, s, uv) {
    var x0 = o[0], y0 = o[1], z0 = o[2], w = s[0], h = s[1], d = s[2];
    return function (tw, th, td) {
      var x1 = x0 + w, y1 = y0 + h, z1 = z0 + d, u = uv[0], v = uv[1];
      return [
        [[x0, y1, z1], [1, 0, 0],  [0, -1, 0], [0, 0, 1],  w, h, u + td, v + td, tw, th],
        [[x1, y1, z0], [-1, 0, 0], [0, -1, 0], [0, 0, -1], w, h, u + 2 * td + tw, v + td, tw, th],
        [[x0, y1, z0], [0, 0, 1],  [0, -1, 0], [-1, 0, 0], d, h, u, v + td, td, th],
        [[x1, y1, z1], [0, 0, -1], [0, -1, 0], [1, 0, 0],  d, h, u + td + tw, v + td, td, th],
        [[x0, y1, z0], [1, 0, 0],  [0, 0, 1],  [0, 1, 0],  w, d, u + td, v, tw, td],
        [[x0, y0, z0], [1, 0, 0],  [0, 0, 1],  [0, -1, 0], w, d, u + td + tw, v, tw, td]
      ];
    };
  }

  /* Malla de cada pieza: caja base + capa exterior con relieve (un cubito por píxel visible) */
  function mesh(p, data) {
    var v = [], t = p.tam;
    function quad(a, b, c, d, n, uvs) {
      [0, 1, 2, 0, 2, 3].forEach(function (i) { v.push({ p: [a, b, c, d][i], n: n, t: uvs[i] }); });
    }
    faces(p.desde, t, p.uv)(t[0], t[1], t[2]).forEach(function (f) {
      var a = f[0], b = add(a, f[1], f[4]), c = add(b, f[2], f[5]), d = add(a, f[2], f[5]);
      var u0 = f[6] / 64, v0 = f[7] / 64, u1 = (f[6] + f[8]) / 64, v1 = (f[7] + f[9]) / 64;
      quad(a, b, c, d, f[3], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
    });
    var g = p.grosor, big = [t[0] + 2 * g, t[1] + 2 * g, t[2] + 2 * g];
    faces([p.desde[0] - g, p.desde[1] - g, p.desde[2] - g], big, p.capa)(t[0], t[1], t[2]).forEach(function (f) {
      var cw = f[4] / f[8], ch = f[5] / f[9];
      for (var j = 0; j < f[9]; j++) for (var i = 0; i < f[8]; i++) {
        var px = f[6] + i, py = f[7] + j;
        if (data[(py * 64 + px) * 4 + 3] < 128) continue;
        var uv = [(px + 0.5) / 64, (py + 0.5) / 64], U = [uv, uv, uv, uv];
        var a = add(add(f[0], f[1], i * cw), f[2], j * ch), b = add(a, f[1], cw), c = add(b, f[2], ch), d = add(a, f[2], ch);
        quad(a, b, c, d, f[3], U);
        [[a, b, f[2], -1], [b, c, f[1], 1], [c, d, f[2], 1], [d, a, f[1], -1]].forEach(function (e) {
          var n = [e[2][0] * e[3], e[2][1] * e[3], e[2][2] * e[3]];
          quad(e[0], e[1], add(e[1], f[3], -g), add(e[0], f[3], -g), n, U);
        });
      }
    });
    return v;
  }

  function init() {
    var cv = document.createElement("canvas");
    var gl = cv.getContext("webgl", { antialias: true });
    if (!gl) return;
    var c2 = document.createElement("canvas"); c2.width = c2.height = 64;
    var x2 = c2.getContext("2d"); x2.drawImage(skin, 0, 0);
    // los colores del gorro se guardan en píxeles sin uso de la skin (fila 0, desde x = 0)
    var hat = xmas && C.gorroNavidad ? window.MC3D_GORRO || [] : [];
    hat.forEach(function (b, i) { x2.fillStyle = b[2]; x2.fillRect(i, 0, 1, 1); });
    var data = x2.getImageData(0, 0, 64, 64).data;

    function shader(type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    var prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, "attribute vec3 p;attribute vec2 t;attribute float l;varying vec2 vt;varying float vl;void main(){vt=t;vl=l;gl_Position=vec4(p.xy,p.z,1.0);}"));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, "precision mediump float;uniform sampler2D s;varying vec2 vt;varying float vl;void main(){vec4 c=texture2D(s,vt);if(c.a<0.5)discard;gl_FragColor=vec4(c.rgb*vl,1.0);}"));
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c2);
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); });
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); });
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    [["p", 3, 0], ["t", 2, 12], ["l", 1, 20]].forEach(function (a) {
      var i = gl.getAttribLocation(prog, a[0]); gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, a[1], gl.FLOAT, false, 24, a[2]);
    });
    gl.enable(gl.DEPTH_TEST);

    var parts = Object.keys(M).map(function (k) { return { name: k, v: mesh(M[k], data) }; });
    hat.forEach(function (b, i) {
      var head = parts.filter(function (p) { return p.name === "cabeza"; })[0], uv = [(i + 0.5) / 64, 0.5 / 64];
      faces(b[0], b[1], [0, 0])(1, 1, 1).forEach(function (f) {
        var a = f[0], p1 = add(a, f[1], f[4]), c = add(p1, f[2], f[5]), d = add(a, f[2], f[5]);
        [a, p1, c, a, c, d].forEach(function (p) { head.v.push({ p: p, n: f[3], t: uv }); });
      });
    });
    var total = parts.reduce(function (n, p) { return n + p.v.length; }, 0);
    var buf = new Float32Array(total * 6), fit = null;
    var light = [-0.35, 0.6, 0.72], CAM = 90;

    function draw(sec) {
      var i = 0, pts = [], S = C.saludo || {};
      parts.forEach(function (part) {
        var r = (C.pose[part.name] || [0, 0, 0]).slice(), piv = M[part.name].pivote;
        if (S.pieza === part.name && S.segundos) r[2] += Math.sin(sec * 2 * Math.PI / S.segundos) * S.amplitud;
        part.v.forEach(function (q) {
          var w = add(rot(q.p, r), piv, 1); w[1] -= 14;
          w = rot(rot(w, [0, C.giro, 0]), [C.inclinacion, 0, 0]);
          var n = rot(rot(rot(q.n, r), [0, C.giro, 0]), [C.inclinacion, 0, 0]);
          var k = CAM / (CAM - w[2]);
          pts.push([w[0] * k, w[1] * k, -w[2] / CAM, q.t, 0.55 + 0.5 * Math.max(0, n[0] * light[0] + n[1] * light[1] + n[2] * light[2])]);
        });
      });
      if (!fit) { // encuadre calculado una vez, con margen para el saludo
        var xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
        var lo = function (a) { return a.reduce(function (m, x) { return Math.min(m, x); }); };
        var hi = function (a) { return a.reduce(function (m, x) { return Math.max(m, x); }); };
        fit = { x: (lo(xs) + hi(xs)) / 2, y: (lo(ys) + hi(ys)) / 2, w: hi(xs) - lo(xs), h: hi(ys) - lo(ys) };
      }
      var scale = Math.min(cv.width / fit.w, cv.height / fit.h) * 0.9;
      pts.forEach(function (p) {
        buf[i++] = (p[0] - fit.x) * scale * 2 / cv.width; buf[i++] = (p[1] - fit.y) * scale * 2 / cv.height; buf[i++] = p[2];
        buf[i++] = p[3][0]; buf[i++] = p[3][1]; buf[i++] = p[4];
      });
      gl.viewport(0, 0, cv.width, cv.height);
      gl.bufferData(gl.ARRAY_BUFFER, buf, gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, total);
    }

    cv.className = "wave";
    cv.width = 811; cv.height = 1000;
    cv.setAttribute("role", "img");
    cv.setAttribute("aria-label", img.getAttribute("alt") || "Minecrifty saludando");
    cv.setAttribute("data-i18n-attr", "aria-label:home.art.alt");
    draw(0);
    img.replaceWith(cv);

    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var visible = true, lastT = 0;
    if (window.IntersectionObserver) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(cv);
    requestAnimationFrame(function frame(now) {
      requestAnimationFrame(frame);
      if (!visible || now - lastT < 33 || document.documentElement.classList.contains("auth-open")) return; // ~30 fps
      lastT = now; draw(now / 1000);
    });
  }
})();
