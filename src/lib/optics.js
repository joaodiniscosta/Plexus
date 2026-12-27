// Polarised light through glass, worked out one wavelength at a time.
const STEP = 25;
const WAVES = Array.from({ length: 13 }, (_, i) => 400 + i * STEP);
const lobe = (x, mean, a, b) => Math.exp(-0.5 * ((x - mean) * (x < mean ? a : b)) ** 2);
// The eye's response (Wyman, Sloan and Shirley, 2013), then XYZ to linear sRGB.
const eye = (w) => [
  1.056 * lobe(w, 599.8, 0.0264, 0.0323) + 0.362 * lobe(w, 442, 0.0624, 0.0374) - 0.065 * lobe(w, 501.1, 0.049, 0.0382),
  0.821 * lobe(w, 568.8, 0.0213, 0.0247) + 0.286 * lobe(w, 530.9, 0.0613, 0.0322),
  1.217 * lobe(w, 437, 0.0845, 0.0278) + 0.681 * lobe(w, 459, 0.0385, 0.0725),
];
const linear = ([x, y, z]) => [
  3.2406 * x - 1.5372 * y - 0.4986 * z,
  -0.9689 * x + 1.8758 * y + 0.0415 * z,
  0.0557 * x - 0.204 * y + 1.057 * z,
];
const raw = WAVES.map((w) => linear(eye(w)));
const white = [0, 1, 2].map((c) => raw.reduce((sum, w) => sum + w[c], 0));

/** For each wavelength: its length in nanometres and its share of red, green and blue. White light adds up to 1, 1, 1. */
export const SPECTRUM = WAVES.map((w, i) => [w, ...raw[i].map((v, c) => v / white[c])]);

const encode = (v) => {
  const x = Math.min(1, Math.max(0, v));
  return x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
};

/**
 * The colour of light that crosses a polariser at `p` degrees, some layers of
 * glass and a second polariser at `a` degrees. Each layer is [angle, delay].
 */
export function colourOf(layers, a = 90, p = 0) {
  const rad = Math.PI / 180;
  const out = [0, 0, 0];
  for (const [w, r, g, b] of SPECTRUM) {
    let e = [Math.cos(p * rad), Math.sin(p * rad), 0, 0]; // x and y, real then imaginary
    for (const [angle, delay] of layers) {
      const half = (Math.PI * delay) / w;
      const [c, s] = [Math.cos(half), Math.sin(half)];
      const [cc, ss] = [Math.cos(2 * angle * rad), Math.sin(2 * angle * rad)];
      const [x, y, u, v] = e;
      e = [
        c * x + s * (cc * u + ss * v),
        c * y + s * (ss * u - cc * v),
        c * u - s * (cc * x + ss * y),
        c * v - s * (ss * x - cc * y),
      ];
    }
    const [ax, ay] = [Math.cos(a * rad), Math.sin(a * rad)];
    const power = (e[0] * ax + e[1] * ay) ** 2 + (e[2] * ax + e[3] * ay) ** 2;
    out[0] += power * r;
    out[1] += power * g;
    out[2] += power * b;
  }
  return out;
}
export const toCss = (rgb) => `rgb(${rgb.map((v) => Math.round(encode(v) * 255)).join(" ")})`;
