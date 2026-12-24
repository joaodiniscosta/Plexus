// A disc as a still picture.
import { toHex, write } from "./glass";
import { colourOf, toCss } from "./optics";
import { createScope } from "./scope";

const RAD = Math.PI / 180;
export const REST = 11.25; // with the polarisers here, no mark is ever completely dark

let shared; // one hidden drawing surface does every still
export function drawPlate(canvas, bytes, dark, tilt = [0.09, -0.07]) {
  if (shared === undefined) { shared = { canvas: document.createElement("canvas") }; shared.scope = createScope(shared.canvas); }
  const { scope, canvas: from } = shared;
  if (!scope) return false;
  const size = canvas.width;
  if (from.width !== size) from.width = from.height = size;
  scope.load(0, bytes, true);
  scope.draw({
    x: size / 2, y: size / 2, radius: size * 0.485, polariser: REST * RAD, analyser: (REST + (dark ? 90 : 0)) * RAD, dark: dark ? 1 : 0,
    discs: [{ tiltX: tilt[0], tiltY: tilt[1] }],
  });
  canvas.getContext("2d").drawImage(from, 0, 0);
  return true;
}

/** The same disc as a drawing, for paper and for screens without WebGL. The marks alone hold the whole fingerprint. */
export function plateSvg(bytes, dark = true) {
  const id = `m${toHex(bytes).slice(0, 8)}`;
  const seen = new Map();
  const marks = write(bytes).map(({ x, y, angle, delay }) => {
    const key = `${angle}-${delay}`;
    if (!seen.has(key)) seen.set(key, toCss(colourOf([[angle, delay]], REST + (dark ? 90 : 0), REST)));
    return `<use href="#${id}" transform="translate(${(x * 100).toFixed(2)} ${(-y * 100).toFixed(2)}) rotate(${-angle})" stroke="${seen.get(key)}"/>`;
  }).join("");
  const bars = [-5.7, -2.85, 0, 2.85, 5.7].map((y) => { const w = Math.sqrt(7.3 ** 2 - y ** 2); return `M${(-w).toFixed(2)} ${y}h${(2 * w).toFixed(2)}`; }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-103 -103 206 206"><defs><path id="${id}" d="${bars}" stroke-width="1.9" fill="none"/></defs><circle r="101" fill="${dark ? "#000" : "#fff"}" stroke="${dark ? "#8a8f92" : "#6d7275"}" stroke-width="1.2"/>${marks}</svg>`;
}
