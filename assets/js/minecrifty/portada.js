/* Pone en la portada el mismo personaje del panel de cuentas (char.js), con la skin y la pose de pose.js.
 * Si algo falla, se queda la imagen fija de siempre. */
(function () {
  "use strict";
  var img = document.querySelector(".hero-art .wave"), C = window.MC3D_CONFIG;
  if (!img || !C || !window.MCChar || !window.MCChar.figura) return;
  var assets = document.currentScript.src.replace(/js\/minecrifty\/portada\.js.*$/, "");
  var clases = document.documentElement.classList;
  var fiesta = clases.contains("xmas") || clases.contains("halloween");
  var url = assets + (clases.contains("xmas") ? C.skinNavidad : clases.contains("halloween") ? C.skinHalloween : C.skin);

  // pose.js usa "y hacia arriba"; en CSS la y va hacia abajo, por eso se invierten x y z
  function giro(r) { return "rotateZ(" + -r[2] + "deg) rotateY(" + r[1] + "deg) rotateX(" + -r[0] + "deg)"; }

  var skin = new Image();
  skin.onload = function () {
    var caja = document.createElement("div");
    caja.className = "wave";
    caja.style.aspectRatio = "811 / 1000";
    caja.style.perspective = "calc(var(--u) * 90)";
    caja.setAttribute("role", "img");
    caja.setAttribute("aria-label", img.getAttribute("alt") || "Minecrifty saludando");
    caja.setAttribute("data-i18n-attr", "aria-label:home.art.alt");

    var f = window.MCChar.figura(url);
    // se corre un poco para centrarlo: sentado y con el brazo levantado no queda simétrico
    f.el.style.transform = "translate(calc(var(--u) * 2), calc(var(--u) * 3)) rotateX(" + -C.inclinacion + "deg) rotateY(" + C.giro + "deg)";
    Object.keys(f.piezas).forEach(function (k) { f.piezas[k].style.transform = giro(C.pose[k] || [0, 0, 0]); });
    caja.appendChild(f.el);
    img.replaceWith(caja);

    function medir() { caja.style.setProperty("--u", (caja.clientWidth / 29) + "px"); }
    medir();
    window.addEventListener("resize", medir);

    var s = C.saludo || {}, pieza = f.piezas[s.pieza];
    if (!fiesta && pieza && s.amplitud && s.segundos && pieza.animate && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      var r = C.pose[s.pieza] || [0, 0, 0];
      pieza.animate(
        [{ transform: giro([r[0], r[1], r[2] - s.amplitud]) }, { transform: giro([r[0], r[1], r[2] + s.amplitud]) }],
        { duration: s.segundos * 500, iterations: Infinity, direction: "alternate", easing: "ease-in-out" });
    }
  };
  skin.src = url;
})();
