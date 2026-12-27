// Draws discs of glass between two polarisers, in WebGL.
import { ANGLES, DELAYS, MARKS, TURN, placeOf, write } from "./glass";
import { SPECTRUM } from "./optics";

const FIELD = 144; // the glass between marks is worked out on a grid this fine
const NEAR = 10; // and depends on this many marks

// For every point of the grid, the nearest marks and how much each one matters.
let plot;
function survey() {
  const marks = new Uint8Array(FIELD * FIELD * NEAR);
  const share = new Float32Array(FIELD * FIELD * NEAR);
  const spots = Array.from({ length: MARKS }, (_, i) => placeOf(i));
  const far = new Float64Array(NEAR);
  const who = new Uint8Array(NEAR);
  for (let n = 0; n < FIELD * FIELD; n++) {
    const x = (((n % FIELD) + 0.5) / FIELD) * 2.2 - 1.1;
    const y = ((Math.floor(n / FIELD) + 0.5) / FIELD) * 2.2 - 1.1;
    far.fill(Infinity);
    for (let i = 0; i < MARKS; i++) {
      // keeps the nearest ones, in order
      const d = (spots[i].x - x) ** 2 + (spots[i].y - y) ** 2;
      if (d >= far[NEAR - 1]) continue;
      let k = NEAR - 1;
      for (; k > 0 && far[k - 1] > d; k--) {
        far[k] = far[k - 1];
        who[k] = who[k - 1];
      }
      far[k] = d;
      who[k] = i;
    }
    let sum = 0;
    for (let k = 0; k < NEAR; k++) {
      // the last one weighs nothing, so there are no steps
      const w = Math.exp((far[0] - far[k]) / 0.0118) * (1 - far[k] / far[NEAR - 1]);
      marks[n * NEAR + k] = who[k];
      share[n * NEAR + k] = w;
      sum += w;
    }
    for (let k = 0; k < NEAR; k++) share[n * NEAR + k] /= sum;
  }
  return { marks, share };
}

/** Delay and direction all over the disc, running smoothly from mark to mark. */
function fieldOf(bytes) {
  plot ||= survey();
  const out = new Float32Array(FIELD * FIELD * 4);
  const marks = write(bytes).map(({ delay, angle }) => [
    delay / 1000,
    Math.cos((angle * Math.PI) / 90),
    Math.sin((angle * Math.PI) / 90),
  ]);
  for (let n = 0; n < FIELD * FIELD; n++) {
    for (let k = n * NEAR; k < (n + 1) * NEAR; k++) {
      const mark = marks[plot.marks[k]];
      const w = plot.share[k];
      out[n * 4] += w * mark[0];
      out[n * 4 + 1] += w * mark[1];
      out[n * 4 + 2] += w * mark[2];
    }
  }
  return out;
}

// The same few discs are drawn many times while they arrive.
const known = new Map();
function fieldFor(bytes) {
  const key = bytes.join();
  if (!known.has(key)) {
    if (known.size > 16) known.delete(known.keys().next().value);
    known.set(key, fieldOf(bytes));
  }
  return known.get(key);
}

const BLANK = new Float32Array(FIELD * FIELD * 4).map((_, i) => (i % 4 === 1 ? 1 : 0));
export const DONE = 84; // past the last mark, so the glass around it is finished too

const VERTEX = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const N = SPECTRUM.length;
const floats = (list) => list.map((v) => v.toFixed(6)).join(",");
const FRAGMENT = `#version 300 es
precision highp float;
precision highp usampler2D;
const float PI = 3.14159265;
const float TURN = ${TURN};
const float DELAYS[4] = float[4](${floats(DELAYS)});
const float ANGLES[4] = float[4](${floats(ANGLES.map((d) => (d * Math.PI) / 180))});
uniform vec3 view;       // where the middle is and how long one unit is, in pixels
uniform vec2 filters;    // polariser and analyser, in radians
uniform vec4 wordAt;     // the box of the word, in pixels
uniform int count;
uniform vec4 where[2];   // x, y, how far the writing has got, laser
uniform vec3 lean[2];    // tilt x, tilt y, sign of the delay
uniform uvec4 digits[4]; // the fingerprint on each disc
uniform vec2 wiped;      // 1 where the laser is clearing a disc
uniform vec2 flare;      // the ring of light when two discs cancel out, and the light that runs round a sealed one
uniform vec2 ink;        // 1 on a dark ground, 0 on a light one; then how much of the word is there
uniform sampler2D now0, was0, now1, was1, word;
uniform vec4 spectrum[${N}];
out vec4 colour;

int digitAt(int disc, int i){
  uint group = digits[disc * 2 + i / 32][(i % 32) / 8];
  return int((group >> uint((7 - i % 8) * 4)) & 15u);
}
vec2 placeOf(float i){ float t = sqrt(4. * PI * (i + .35)); return TURN * t / (2. * PI) * vec2(cos(t), sin(t)); }
float along(vec2 q){ // how far along the spiral, in marks
  float a = atan(q.y, q.x); if (a < 0.) a += 2. * PI;
  float t = a + 2. * PI * max(0., round(length(q) / TURN - a / (2. * PI)));
  return t * t / (4. * PI) - .35;
}
vec3 field(int disc, vec2 q, float at, float progress){
  vec2 uv = q / 2.2 + .5;
  vec3 a = disc == 0 ? texture(now0, uv).xyz : texture(now1, uv).xyz;
  vec3 b = disc == 0 ? texture(was0, uv).xyz : texture(was1, uv).xyz;
  return mix(b, a, smoothstep(at - .4, at + 1.1, progress));
}
float lamps(vec3 d){ // two long soft boxes and a small one, in front of the glass
  float l = smoothstep(.12, .0, abs(d.x + d.y * .35 - .46)) * smoothstep(-.9, -.1, d.y);
  l += .55 * smoothstep(.05, .0, abs(d.x + d.y * .35 - .2));
  return l + .8 * smoothstep(.3, .0, abs(d.y - .72)) * smoothstep(.9, .1, abs(d.x + .3));
}
void main(){
  vec2 px = (gl_FragCoord.xy - view.xy) / view.z;
  float soft = 1.5 / view.z;
  vec3 layer[3]; // the word and two discs: delay, then the axis as the cosine and sine of twice its angle
  layer[0] = layer[1] = layer[2] = vec3(0., 1., 0.);
  vec2 shift = vec2(0.);
  float front = 0., pass = 1., glow = 0.; vec3 laser = vec3(0.);
  for (int n = 0; n < count; n++){
    vec2 o = px - where[n].xy;
    float r = length(o);
    if (r > 1.6) continue;
    vec2 tilt = lean[n].xy;
    // The disc leans a little, so what we see of it is squeezed along the lean.
    vec2 q = o * (1. + dot(tilt, tilt) * .5) * (1. + dot(o, tilt) * .22);
    r = length(q);
    vec2 outward = q / max(r, 1e-4);
    glow += flare.x * exp(-abs(r - .99) * (r > .99 ? 9. : 26.));
    if (flare.y > 0. && n == 0){
      float behind = fract((atan(outward.y, outward.x) / (2. * PI)) - flare.y * 1.6 + 2.);
      glow += exp(-abs(r - .985) * 34.) * smoothstep(.55, 1., behind) * smoothstep(1., .75, flare.y);
    }
    float cover = smoothstep(1. + soft, 1. - soft, r);
    if (cover <= 0.) continue;
    float edge = smoothstep(.925, 1., r), bevel = edge * edge; // the rounded edge bends light hard
    vec3 normal = normalize(vec3(-tilt + outward * bevel * 2.6, 1.));
    vec2 bend = -normal.xy * .035 - outward * bevel * .42;
    vec2 s = q + bend;
    shift += bend * cover;
    float progress = where[n].z, at = along(s);
    vec3 f = field(n, s, at, progress);
    // The marks: round windows of straight grating lines.
    float lines = 0.;
    for (int j = 0; j < 2; j++){
      float i = clamp(floor(at) + float(j), 0., 63.);
      vec2 d = s - placeOf(i);
      float m = smoothstep(.071 + soft, .071 - soft, length(d)) * (wiped[n] > .5 ? step(progress, i) : step(i, progress)) * smoothstep(.975, .955, r);
      if (m > 0.){
        int v = digitAt(n, int(i));
        float a = ANGLES[v >> 2];
        float line = dot(d, vec2(-sin(a), cos(a)));
        float w = soft * .75;
        float bar = smoothstep(.0088 + w, .0088 - w, abs(fract(line / .0284 + .5) - .5) * .0284);
        bar = mix(1., bar, smoothstep(.012, .006, w));
        f = mix(f, vec3(DELAYS[v & 3] / 1000., cos(2. * a), sin(2. * a)), m * bar);
        lines += m * (1. - bar);
      }
    }
    layer[n + 1] = vec3(f.x * 1000. * lean[n].z * cover, f.yz / (length(f.yz) + 1e-5));
    pass *= 1. - cover * (.04 + .3 * lines * (.35 + .65 * ink.x) + .35 * smoothstep(.955, .985, r) * smoothstep(1.02, .99, r));
    vec3 mirror = reflect(vec3(0., 0., -1.), normal);
    float fresnel = .04 + .96 * pow(1. - max(normal.z, 0.), 5.);
    front += cover * (lamps(mirror + vec3(px * .22, 0.)) * (fresnel * 1.2 + edge * .28) + .2 * smoothstep(.022, .0, abs(r - .985)));
    if (where[n].w > 0.){
      vec2 d = q - placeOf(clamp(progress, 0., 63.));
      float l = length(d);
      laser += where[n].w * (vec3(.75, .9, 1.) * (.0009 / (l * l + .0003)) + vec3(.2, .5, 1.) * .012 / (l + .05));
    }
  }
  // The word is a film that turns light of every colour by a quarter: white on black, black on white.
  vec2 at = (gl_FragCoord.xy + shift * view.z - wordAt.xy) / wordAt.zw;
  if (ink.y > 0. && at.x > 0. && at.x < 1. && at.y > 0. && at.y < 1.){
    float quarter = 2. * filters.x + PI / 2.;
    layer[0] = vec3(texture(word, vec2(at.x, 1. - at.y)).a * ink.y, cos(quarter), sin(quarter));
  }
  vec2 A = vec2(cos(filters.y), sin(filters.y));
  vec3 through = vec3(0.);
  for (int k = 0; k < ${N}; k++){
    vec4 e = vec4(cos(filters.x), sin(filters.x), 0., 0.);
    for (int n = 0; n <= count; n++){
      float h = PI * (n == 0 ? layer[0].x * .5 : layer[n].x / spectrum[k].x);
      float c = cos(h), s = sin(h); vec2 x = layer[n].yz;
      e = vec4(c * e.x + s * (x.x * e.z + x.y * e.w), c * e.y + s * (x.y * e.z - x.x * e.w),
               c * e.z - s * (x.x * e.x + x.y * e.y), c * e.w - s * (x.y * e.x - x.x * e.y));
    }
    float a = dot(e.xy, A), b = dot(e.zw, A);
    through += (a * a + b * b) * spectrum[k].yzw;
  }
  vec3 c = max(through, 0.) * pass + front * vec3(.93, .98, 1.) + laser;
  c = clamp(mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c)), 0., 1.);
  c = mix(c, vec3(ink.x), clamp(glow, 0., 1.));
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5;
  colour = vec4(c + grain / 255., 1.);
}`;

export function createScope(canvas) {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    powerPreference: "high-performance",
    preserveDrawingBuffer: false,
  });
  if (!gl) return null;
  const compile = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(program, 0, "p");
  gl.vertexAttribPointer(gl.getAttribLocation(program, "p"), 2, gl.FLOAT, false, 0, 0);
  const at = (name) => gl.getUniformLocation(program, name);
  const u = Object.fromEntries(
    ["view", "filters", "wordAt", "count", "where", "lean", "digits", "wiped", "flare", "ink", "spectrum"].map((n) => [
      n,
      at(n),
    ]),
  );
  gl.uniform4fv(u.spectrum, SPECTRUM.flat());
  const textures = ["now0", "was0", "now1", "was1", "word"].map((name, i) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [key, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, key, v);
    gl.uniform1i(at(name), i);
    return t;
  });
  const pickTexture = (i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, textures[i]);
  };
  const fields = [BLANK, BLANK, BLANK, BLANK];
  const upload = (i) => {
    pickTexture(i);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, FIELD, FIELD, 0, gl.RGBA, gl.FLOAT, fields[i]);
  };
  fields.forEach((_, i) => upload(i));
  const words = new Uint32Array(16);
  const wiped = [1, 1];
  let lettered = 0;

  return {
    /**
     * Puts a fingerprint on disc 0 or 1. The laser writes it over what was
     * there, or over clear glass if `blank`. No fingerprint is clear glass.
     */
    load(disc, bytes, blank = false) {
      fields[disc * 2 + 1] = blank ? BLANK : fields[disc * 2];
      fields[disc * 2] = bytes ? fieldFor(bytes) : BLANK;
      upload(disc * 2);
      upload(disc * 2 + 1);
      wiped[disc] = bytes ? 0 : 1;
      gl.uniform2fv(u.wiped, wiped);
      if (!bytes) return;
      for (let w = 0; w < 8; w++)
        words[disc * 8 + w] =
          ((bytes[w * 4] << 24) | (bytes[w * 4 + 1] << 16) | (bytes[w * 4 + 2] << 8) | bytes[w * 4 + 3]) >>> 0;
      gl.uniform4uiv(u.digits, words);
    },
    /** A canvas with the word, and the box it goes in. */
    letter(image, [x, y, w, h]) {
      pickTexture(4);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      lettered = 1;
      gl.uniform4f(u.wordAt, x, canvas.height - y - h, w, h);
    },
    /** `only` is a list of boxes, in pixels from the top left, when the rest is plain ground. */
    draw({ x, y, radius, polariser, analyser, discs, dark = 1, flare = 0, seal = 0, word = 1, only }) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform3f(u.view, x, canvas.height - y, radius);
      gl.uniform2f(u.filters, polariser, analyser);
      gl.uniform1i(u.count, discs.length);
      gl.uniform4fv(
        u.where,
        discs.flatMap((d) => [d.x || 0, d.y || 0, d.progress ?? DONE, d.laser || 0]),
      );
      gl.uniform3fv(
        u.lean,
        discs.flatMap((d) => [d.tiltX || 0, d.tiltY || 0, d.sign ?? 1]),
      );
      gl.uniform2f(u.flare, flare, seal);
      gl.uniform2f(u.ink, dark, lettered * word);
      if (!only) {
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        return;
      }
      gl.clearColor(1 - dark, 1 - dark, 1 - dark, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.SCISSOR_TEST);
      for (const [left, top, w, h] of only) {
        gl.scissor(Math.floor(left), Math.floor(canvas.height - top - h), Math.ceil(w) + 1, Math.ceil(h) + 1);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.disable(gl.SCISSOR_TEST);
    },
    dispose() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
