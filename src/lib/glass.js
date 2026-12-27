// A SHA-256 fingerprint written in glass.
//
// Optical memory in silica glass stores data as tiny gratings. Each one turns
// polarised light by an angle and delays it by a distance, and the delay is
// what gives it a colour. Here the 64 hexadecimal digits of a fingerprint are
// 64 marks along a spiral, from the middle out. In every digit the top 2 bits
// are the angle and the low 2 bits are the delay. Nothing is lost on the way:
// `read` gets the fingerprint back from the marks.

export const MARKS = 64;
export const ANGLES = [0, 22.5, 45, 67.5]; // degrees
export const DELAYS = [620, 880, 980, 1240]; // nanometres, chosen so that their colours differ as much as possible on black and on white
export const TURN = 0.196; // distance between two turns of the spiral, where the disc has radius 1
const LEAD = 0.35;

export const toHex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
export const fromHex = (hex) => (hex.replace(/^0x/, "").match(/../g) || []).map((h) => parseInt(h, 16));
export const digitsOf = (bytes) => Array.from(bytes).flatMap((b) => [b >> 4, b & 15]);

/** Where mark `i` sits on the disc. */
export function placeOf(i) {
  const theta = Math.sqrt(4 * Math.PI * (i + LEAD));
  const r = (TURN * theta) / (2 * Math.PI);
  return { x: r * Math.cos(theta), y: r * Math.sin(theta) };
}

/** The 64 marks of a fingerprint. */
export const write = (bytes) =>
  digitsOf(bytes).map((digit, i) => ({ ...placeOf(i), digit, angle: ANGLES[digit >> 2], delay: DELAYS[digit & 3] }));

/** Reads the 32 bytes back from the marks. */
export function read(marks) {
  const digits = marks.map((m) => (ANGLES.indexOf(m.angle) << 2) | DELAYS.indexOf(m.delay));
  return Array.from({ length: digits.length / 2 }, (_, i) => (digits[i * 2] << 4) | digits[i * 2 + 1]);
}

/** The mark nearest to a point of the disc, or -1 outside it. */
export function markAt(x, y) {
  if (Math.hypot(x, y) > 1) return -1;
  let best = -1;
  let near = Infinity;
  for (let i = 0; i < MARKS; i++) {
    const p = placeOf(i);
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < near) {
      near = d;
      best = i;
    }
  }
  return best;
}
