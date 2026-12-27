import { createHash, randomBytes } from "node:crypto";
import { expect, test } from "vitest";
import { certificateHtml } from "../src/lib/certificate";
import { ANGLES, DELAYS, MARKS, digitsOf, fromHex, markAt, placeOf, read, toHex, write } from "../src/lib/glass";
import { ofFile, ofText } from "../src/lib/fingerprint";
import { colourOf } from "../src/lib/optics";
import { SHAPES, wordPath } from "../src/lib/word";

const sha = (data) => createHash("sha256").update(data).digest("hex");
const layers = (bytes, sign = 1) => write(bytes).map((m) => [m.angle, m.delay * sign]);

test("the fingerprint can be read back from the glass", () => {
  for (let i = 0; i < 2000; i++) {
    const bytes = [...randomBytes(32)];
    expect(read(write(bytes))).toEqual(bytes);
  }
  for (const edge of [0, 255, 27, 228]) expect(read(write(Array(32).fill(edge)))).toEqual(Array(32).fill(edge));
});

test("two fingerprints one bit apart differ in exactly one mark", () => {
  const a = [...randomBytes(32)];
  for (let bit = 0; bit < 256; bit++) {
    const b = a.slice();
    b[bit >> 3] ^= 1 << (bit & 7);
    const other = write(b);
    expect(write(a).filter((m, i) => m.digit !== other[i].digit)).toHaveLength(1);
  }
});

test("marks don't touch, stay on the disc and are found by their place", () => {
  const spots = Array.from({ length: MARKS }, (_, i) => placeOf(i));
  spots.forEach((p, i) => {
    expect(Math.hypot(p.x, p.y)).toBeLessThan(0.9);
    expect(markAt(p.x + 0.03, p.y - 0.03)).toBe(i);
    for (const q of spots.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(0.142);
  });
  expect(markAt(0.9, 0.9)).toBe(-1);
});

test("with nothing between them, crossed polarisers are black and parallel ones white", () => {
  for (const p of [0, 11.25, 200]) {
    colourOf([], p + 90, p).forEach((v) => expect(v).toBeCloseTo(0, 9));
    colourOf([], p, p).forEach((v) => expect(v).toBeCloseTo(1, 9));
  }
});

test("the same disc laid on itself cancels out, and another one doesn't", () => {
  const a = ofText("The rent is 650 euros a month.");
  const b = ofText("The rent is 651 euros a month.");
  const [below, same, other] = [layers(a), layers(a, -1), layers(b, -1)];
  let light = 0;
  below.forEach((mark, i) => {
    for (const p of [0, 11.25, 30]) {
      colourOf([mark, same[i]], p + 90, p).forEach((v) => expect(v).toBeCloseTo(0, 9));
      colourOf([mark, same[i]], p, p).forEach((v) => expect(v).toBeCloseTo(1, 9));
    }
    if (digitsOf(a)[i] !== digitsOf(b)[i]) light += Math.max(...colourOf([mark, other[i]], 101.25, 11.25));
  });
  expect(light).toBeGreaterThan(10);
});

// OKLab, where equal distances look equally different.
function seen(rgb) {
  const [r, g, b] = rgb.map((v) => Math.min(1, Math.max(0, v)));
  const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b);
  const m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b);
  const s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b);
  return [
    0.2105 * l + 0.7936 * m - 0.0041 * s,
    1.978 * l - 2.4286 * m + 0.4506 * s,
    0.026 * l + 0.7828 * m - 0.8087 * s,
  ];
}

test("the four colours are easy to tell apart, on black and on white", () => {
  for (const analyser of [90, 0]) {
    const colours = DELAYS.map((d) => seen(colourOf([[45, d]], analyser)));
    colours.forEach((a, i) =>
      colours.slice(i + 1).forEach((b) => expect(Math.hypot(...a.map((v, c) => v - b[c]))).toBeGreaterThan(0.2)),
    );
  }
  expect(new Set(ANGLES).size).toBe(4);
});

test("the word fills any box it is given", () => {
  for (const [w, h] of [
    [350, 115],
    [1354, 243],
    [900, 900 / SHAPES[1]],
    [300, 300 / SHAPES[0]],
  ]) {
    const n = wordPath(w, h)
      .match(/-?[\d.]+/g)
      .map(Number);
    const xs = n.filter((_, i) => i % 2 === 0);
    expect(Math.min(...xs)).toBeCloseTo(0, 1);
    expect(Math.max(...xs)).toBeCloseTo(w, 0);
  }
});

test("a certificate escapes what people wrote and draws all 64 marks", () => {
  const html = certificateHtml({
    record: { hash: ofText("x"), issuer: "you", time: 0, note: "<img src=x>", block: 5 },
    name: 'a"<b>.txt',
    info: {},
  });
  expect(html).not.toMatch(/<img|<b>/);
  expect(html.match(/<use /g)).toHaveLength(64);
});

test("fingerprints are standard SHA-256, for text and for files of any size", async () => {
  expect(toHex(ofText("São 650 € por mês"))).toBe(sha("São 650 € por mês"));
  for (const size of [0, 1, 1 << 20, (1 << 20) + 1, 9_500_000]) {
    const data = randomBytes(size);
    const steps = [];
    expect(toHex(await ofFile(new File([data], "x"), (p) => steps.push(p)))).toBe(sha(data));
    if (size) expect(steps.at(-1)).toBe(1);
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
  }
  expect(fromHex("0x00ff10")).toEqual([0, 255, 16]);
});
