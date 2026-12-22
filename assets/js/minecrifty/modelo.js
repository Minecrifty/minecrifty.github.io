/* MODELO: las piezas del personaje, en píxeles de Minecraft (y hacia arriba, z hacia el frente).
 * pivote = punto de giro · desde = esquina de la caja respecto al pivote · tam = [ancho, alto, fondo]
 * uv = zona de la skin (capa base) · capa = zona de la capa exterior · grosor = cuánto sobresale esa capa */
window.MC3D_MODELO = {
  cabeza:   { pivote: [0, 24, 0], desde: [-4, 0, -4],   tam: [8, 8, 8],  uv: [0, 0],   capa: [32, 0],  grosor: 0.6 },
  cuerpo:   { pivote: [0, 12, 0], desde: [-4, 0, -2],   tam: [8, 12, 4], uv: [16, 16], capa: [16, 32], grosor: 0.3 },
  brazoDer: { pivote: [-5, 22, 0], desde: [-3, -10, -2], tam: [4, 12, 4], uv: [40, 16], capa: [40, 32], grosor: 0.3 },
  brazoIzq: { pivote: [5, 22, 0], desde: [-1, -10, -2], tam: [4, 12, 4], uv: [32, 48], capa: [48, 48], grosor: 0.3 },
  piernaDer:{ pivote: [-2, 12, 0], desde: [-2, -12, -2], tam: [4, 12, 4], uv: [0, 16],  capa: [0, 32],  grosor: 0.3 },
  piernaIzq:{ pivote: [2, 12, 0], desde: [-2, -12, -2], tam: [4, 12, 4], uv: [16, 48], capa: [0, 48],  grosor: 0.3 }
};

/* GORRO: cajas de un solo color que van pegadas a la cabeza: [desde, tamaño, color] */
window.MC3D_GORRO = [
  [[-5, 7.8, -5],     [10, 1.8, 10],  "#f2f4f8"],
  [[-4.3, 9.6, -4.3], [8.6, 1.6, 8.6], "#d62430"],
  [[-3, 11.2, -3.5],  [7, 1.6, 6.5],  "#d62430"],
  [[-1, 12.8, -2.5],  [6, 1.4, 4.5],  "#d62430"],
  [[4, 11, -1.5],     [2, 1.8, 3],    "#d62430"],
  [[3.8, 8.9, -2],    [3, 2.3, 4],    "#f2f4f8"]
];
