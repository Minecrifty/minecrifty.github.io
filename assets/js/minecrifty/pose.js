/* SKIN y POSE: este es el archivo para personalizar. */
window.MC3D_CONFIG = {
  // Skins PNG de 64×64 (rutas desde assets/)
  skin: "img/skin/normal.png",
  skinNavidad: "img/skin/navidad/normal.png",

  // Giros en grados [x, y, z] de cada pieza
  // x negativo = hacia delante · z = hacia los lados (en el brazo derecho, negativo lo levanta)
  pose: {
    cabeza:    [0, 6, -4],
    cuerpo:    [0, 0, 0],
    brazoDer:  [0, 0, -118],
    brazoIzq:  [-18, 0, 28],
    piernaDer: [-72, -24, 0],
    piernaIzq: [-80, 8, 0]
  },

  gorroNavidad: true,   // gorro 3D en diciembre (false = solo lo que trae la skin)

  giro: -20,        // hacia dónde mira todo el personaje
  inclinacion: 8,   // cámara: positivo lo ve desde arriba

  // Saludo: pieza que se mueve, amplitud en grados y segundos por vaivén (amplitud 0 = quieto)
  saludo: { pieza: "brazoDer", amplitud: 12, segundos: 1.4 }
};
