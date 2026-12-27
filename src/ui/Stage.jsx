import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { calm as still } from "../lib/calm";
import { clamp as part, malus, settle, smallRing } from "../lib/entrance";
import { light } from "../lib/light";
import { REST, plateSvg } from "../lib/plate";
import { DONE, createScope } from "../lib/scope";
import { screenHeight, watchScreen } from "../lib/screen";
import { SHAPES, wordPath } from "../lib/word";
import Dial from "./Dial.jsx";

const RAD = Math.PI / 180;
const FAR = 2.9; // where a second disc waits, in radii
const CALM = 40000; // the light stops drifting after this long without a touch
const LONG = 1900; // the way in
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (t) => 1 - (1 - t) ** 3;
const glide = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/** Where everything goes on a screen this wide and this tall. */
function plan(W, tall) {
  const phone = W < 600;
  const M = phone ? 20 : Math.round(clamp(W * 0.03, 28, 64));
  const [gap, band] = phone ? [9, 30] : [13, 36];
  const word = { x: M, y: phone ? 76 : tall < 520 ? 76 : 100, w: W - 2 * M };
  word.h = clamp(Math.min(tall * 0.27, word.w * (phone ? 0.33 : 0.24)), word.w / SHAPES[1], word.w / SHAPES[0]);
  const room = (W - 2 * M - 440) / 2 - gap - band;
  const side = room >= 105 && (W > tall || W >= 1000);
  const radius = side
    ? clamp(Math.min(W * 0.205, tall * 0.35), 105, room)
    : Math.min((W - 2 * M) / 2 - gap - band, Math.max(tall * 0.24, 110), 290);
  const ring = radius + gap + band;
  const x = side ? W - M - ring - W * 0.012 : W / 2;
  const y = side
    ? Math.min(Math.max(ring + 84, tall - ring - 28), word.y + word.h * 0.2 + ring * 0.95)
    : word.y + word.h * 0.62 + ring;
  return {
    W,
    phone,
    side,
    M,
    word,
    radius,
    gap,
    band,
    ring,
    x,
    y,
    H: Math.ceil(Math.max(y + radius * 1.55, side ? tall : 0)),
    panelY: Math.round(side ? word.y + word.h + clamp(tall * 0.055, 22, 60) : y + ring + 26),
    panelW: Math.round(side ? Math.min(500, x - ring - M - 36) : Math.min(560, W - 2 * M)),
  };
}

/**
 * The glass on its stage. `sheet` is what the laser writes, `over` is the
 * registered disc that is laid on top of it, and `same` says if they cancel out.
 */
export default function Stage({ sheet, over, same, sealed, progress }) {
  const root = useRef(null);
  const canvas = useRef(null);
  const live = useRef({});
  const ring = useRef(null);
  const [p, setPlan] = useState(null);
  const [flat, setFlat] = useState(false);
  Object.assign(live.current, { sheet, over, same, sealed, progress });

  useLayoutEffect(() => {
    const el = root.current;
    const measure = () => {
      const next = plan(Math.max(240, el.clientWidth), screenHeight());
      live.current.plan = next;
      const s = el.parentElement.style;
      s.setProperty("--panel-y", `${next.panelY}px`);
      s.setProperty("--panel-w", `${next.panelW}px`);
      s.setProperty("--m", `${next.M}px`);
      s.setProperty("--stage-h", `${Math.ceil(next.y + next.ring + 28)}px`);
      setPlan(next);
      live.current.resize?.();
    };
    measure();
    const size = new ResizeObserver(measure);
    size.observe(el);
    const stop = watchScreen(measure);
    return () => {
      size.disconnect();
      stop();
    };
  }, []);

  // The way in: the small ring grows and travels until it is the dial. The glass is drawn inside it, wherever it is.
  useEffect(() => {
    const now = live.current;
    let frame = 0;
    const place = (t) => {
      const { from, start } = now.flight;
      const k = part((t - start) / LONG),
        e = glide(k),
        { x, y, ring: full } = now.plan;
      const scale = from.radius / full + (1 - from.radius / full) * e;
      const turn = from.turn * (1 - settle(k));
      Object.assign(now.flight, { k, scale, turn, x: from.x + (x - from.x) * e, y: from.y + (y - from.y) * e });
      const g = ring.current;
      if (g) {
        g.setAttribute(
          "transform",
          `translate(${(now.flight.x - x).toFixed(2)} ${(now.flight.y - y).toFixed(2)}) rotate(${turn.toFixed(2)}) scale(${scale.toFixed(4)})`,
        );
        g.style.opacity = Math.min(1, from.shown + k * 7);
        g.style.setProperty("--names", malus((e - 0.6) / 0.4));
      }
      if (k < 1) {
        frame = requestAnimationFrame(place);
        return;
      }
      now.flight = null;
      g?.removeAttribute("transform");
      g?.removeAttribute("style");
    };
    const enter = ({ detail: grow }) => {
      const from = grow && smallRing();
      if (!from) return;
      const box = root.current.getBoundingClientRect();
      from.x -= box.left;
      from.y -= box.top;
      from.turn = (((from.turn % 360) + 360) % 360) - 360; // it goes on the way it was turning
      if (from.turn > -90) from.turn -= 360;
      now.flight = { from, start: performance.now() };
      place(now.flight.start);
    };
    addEventListener("entrance", enter);
    return () => {
      removeEventListener("entrance", enter);
      cancelAnimationFrame(frame);
      now.flight = null;
    };
  }, []);

  useEffect(() => {
    const el = canvas.current;
    let scope = null;
    try {
      scope = createScope(el);
    } catch (error) {
      console.error(error);
    }
    if (!scope) {
      setFlat(true);
      return undefined;
    }
    const calm = still();
    let frame = 0,
      shown = true,
      touched = performance.now(),
      last = 0,
      scale = 0,
      slow = 0,
      counted = 0,
      fewer = false;
    let drift = REST,
      tilt = [0.09, -0.07],
      lean = [0.09, -0.07],
      word = calm ? 1 : 0;
    let begun = !!document.documentElement.dataset.stage,
      intro = begun ? 1 : 0,
      came = 0,
      primed = false;
    let sheetId = 0,
      wrote = null,
      second = null,
      seal = null,
      sealId = 0;
    const drag = { on: false, x: 0, y: 0, vx: 0, vy: 0 };

    function resize() {
      const { W, H, word: w } = live.current.plan;
      const best = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.4e6 / (W * H)));
      scale = scale ? Math.min(scale, best) : best;
      el.width = Math.round(W * scale);
      el.height = Math.round(H * scale);
      el.style.height = `${H}px`;
      const tall = w.h * 1.2; // the l is taller than the P
      const image = document.createElement("canvas");
      image.width = Math.ceil(w.w * scale) + 2;
      image.height = Math.ceil(tall * scale) + 2;
      const g = image.getContext("2d");
      g.scale(scale, scale);
      g.translate(0, w.h * 0.18);
      g.fill(new Path2D(wordPath(w.w, w.h)));
      scope.letter(image, [w.x * scale, (w.y - w.h * 0.18) * scale, image.width, image.height]);
    }

    function render(t) {
      frame = 0;
      const now = live.current;
      const dt = Math.min(50, t - last || 16);
      last = t;
      let busy = drag.on;

      // The way in. It runs once, and then the stage is as it always was.
      if (!begun) {
        last = t;
        if (!primed) {
          // the slow part of the first drawing happens while the small ring still turns
          primed = true;
          scope.load(0, now.sheet.bytes, true);
          scope.draw({ x: 9, y: 9, radius: 9, polariser: 0, analyser: 0, discs: [{}] });
        }
        return;
      }
      const flight = now.flight;
      if (intro < 1) {
        came ||= t;
        intro = flight ? Math.min(0.999, flight.k) : Math.min(1, (t - came) / LONG);
        if (came !== t && !flight && !calm) intro = 1;
        word = 1;
        busy = true;
      }

      if (now.sheet.id !== sheetId) {
        // something new to write
        sheetId = now.sheet.id;
        scope.load(0, now.sheet.bytes, now.sheet.how === "write");
        wrote = {
          t,
          long:
            calm || intro < 1 || now.sheet.how === "still"
              ? 0
              : now.sheet.how === "swap"
                ? 760
                : now.sheet.bytes
                  ? 1500
                  : 420,
        };
      }
      let far = DONE,
        laser = 0;
      if (wrote) {
        const k = wrote.long ? Math.min(1, (t - wrote.t) / wrote.long) : 1;
        far = k * DONE;
        laser = now.sheet.bytes ? Math.min(1, (1 - k) * 6) * Math.min(1, k * 8) : 0;
        if (k === 1) wrote = null;
        else busy = true;
      }

      if (now.over && now.over !== second?.bytes) {
        // lay the registered disc on top
        scope.load(1, now.over, true);
        second = { bytes: now.over, t, from: FAR, to: 0, long: calm ? 0 : 1700, at: calm ? 0 : FAR, met: 0 };
      } else if (!now.over && second && second.to === 0)
        Object.assign(second, { t, from: second.at, to: FAR, long: calm ? 0 : 520 });
      let flare = 0;
      if (second) {
        const k = second.long ? Math.min(1, (t - second.t) / second.long) : 1;
        second.at = second.from + (second.to - second.from) * (second.to ? k * k : glide(k));
        if (k < 1) busy = true;
        else if (second.to) second = null;
        else if (!second.met) second.met = t;
        if (second?.met && now.same) {
          const past = (t - second.met) / 1000;
          flare = calm ? 0 : Math.min(1, past * 9) * Math.exp(-past * 1.7);
          if (flare > 0.004 || past < 0.2) busy = true;
          else flare = 0;
        }
      }
      if (now.sealed !== sealId) {
        sealId = now.sealed;
        seal = now.sealed && !calm ? t : null;
      }
      let run = 0;
      if (seal !== null) {
        run = (t - seal) / 1900;
        if (run >= 1) {
          run = 0;
          seal = null;
        } else busy = true;
      }

      if (
        !drag.on &&
        (Math.abs(drag.x) + Math.abs(drag.y) > 0.0008 || Math.abs(drag.vx) + Math.abs(drag.vy) > 0.0008)
      ) {
        // springs back
        for (let i = 0; i < dt; i += 8) {
          drag.vx += (-drag.x * 0.021 - drag.vx * 0.2) * 1;
          drag.vy += (-drag.y * 0.021 - drag.vy * 0.2) * 1;
          drag.x += drag.vx;
          drag.y += drag.vy;
        }
        busy = true;
      } else if (!drag.on) drag.x = drag.y = drag.vx = drag.vy = 0;

      const idle = t - touched;
      const pace = calm ? 0 : clamp((CALM - idle) / 3000, 0, 1);
      drift = (drift + dt * 0.0052 * pace) % 360;
      if (word < 1) {
        word = Math.min(1, word + dt / 1300);
        busy = true;
      }
      const sway = calm ? 0 : pace * 0.02;
      for (const i of [0, 1])
        lean[i] += (tilt[i] + Math.sin(t / (i ? 2900 : 2300)) * sway - lean[i]) * Math.min(1, dt * 0.007);

      // A new size empties the canvas, so it has to come just before the drawing and not after it.
      if (fewer) {
        fewer = false;
        scale = Math.max(0.7, scale * 0.78);
        resize();
      }
      const { x, y, radius } = flight ? { x: flight.x, y: flight.y, radius: now.plan.radius * flight.scale } : now.plan;
      const glass = { tiltX: lean[0], tiltY: lean[1] };
      const discs = [{ ...glass, progress: far, laser }];
      let film = ease(word),
        ahead = 0;
      if (intro < 1) {
        ahead = flight ? flight.turn : 0;
        film = flight ? malus((intro - 0.42) / 0.5) : 1;
        el.style.opacity = malus(intro * (flight ? 4 : 1.7));
      } else if (el.style.opacity) el.style.opacity = "";
      if (second) discs.push({ ...glass, sign: -1, x: second.at + drag.x, y: drag.y });
      let only; // on the way in the glass has to keep up with its ring, so only what changes is drawn
      if (flight) {
        const { word: w } = now.plan,
          r = radius * 1.06;
        only = [[x - r, y - r, r * 2, r * 2], ...(film > 0 ? [[w.x, w.y - w.h * 0.18, w.w, w.h * 1.2]] : [])].map(
          (box) => box.map((v) => v * scale),
        );
      }
      scope.draw({
        only,
        x: x * scale,
        y: y * scale,
        radius: radius * scale,
        polariser: (drift + ahead) * RAD,
        analyser: (drift + ahead + light.angle) * RAD,
        dark: light.dark ? 1 : 0,
        discs,
        flare,
        seal: run,
        word: film,
      });

      // If the device can't keep up, draw fewer pixels.
      if (!calm && scale > 0.7) {
        slow += t - (now.before || t);
        counted += 1;
        now.before = t;
        if (counted === 24) {
          if (slow / 24 > 30) {
            fewer = true;
          }
          slow = counted = 0;
        }
      }
      if (busy) touched = Math.max(touched, t - CALM / 2);
      if (
        shown &&
        (busy || (!calm && idle < CALM) || (calm && Math.hypot(lean[0] - tilt[0], lean[1] - tilt[1]) > 0.001))
      )
        next();
      else now.before = 0;
    }
    const next = () => {
      if (!frame) frame = requestAnimationFrame(render);
    };
    const wake = () => {
      touched = performance.now();
      if (shown) next();
    };
    const shared = live.current;
    shared.resize = () => {
      scale = 0;
      resize();
      wake();
    };
    shared.wake = wake;
    shared.drag = drag;
    const enter = () => {
      begun = true;
      intro = 0;
      came = 0;
      wake();
    };
    if (!begun) addEventListener("entrance", enter);
    resize();
    wake();

    const lost = (e) => {
      e.preventDefault();
      setFlat(true);
    };
    el.addEventListener("webglcontextlost", lost);
    const seen = new IntersectionObserver(([e]) => {
      shown = e.isIntersecting;
      if (shown) wake();
    });
    seen.observe(el);
    const unwatch = light.watch(wake);
    const host = el.closest(".hero");
    const move = (e) => {
      if (calm || e.pointerType !== "mouse") return;
      const b = el.getBoundingClientRect();
      const { x, y, W, H } = live.current.plan;
      tilt = [((e.clientX - b.left - x) / W) * 0.34, (-(e.clientY - b.top - y) / H) * 0.34];
      wake();
    };
    const leave = () => {
      tilt = [0.09, -0.07];
    };
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      frame = -1;
      removeEventListener("entrance", enter);
      seen.disconnect();
      unwatch();
      el.removeEventListener("webglcontextlost", lost);
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerleave", leave);
      shared.wake = shared.resize = null;
    };
  }, []);

  useEffect(() => {
    live.current.wake?.();
  }, [sheet, over, same, sealed]);

  // Pull the two discs apart; they spring back.
  const grip = useRef(null);
  const down = (e) => {
    if (!live.current.drag) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    grip.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    live.current.drag.on = true;
  };
  const move = (e) => {
    const g = grip.current;
    if (!g || e.pointerId !== g.id) return;
    const {
      drag,
      plan: { radius },
      wake,
    } = live.current;
    drag.x = clamp((e.clientX - g.x) / radius, -2.4, 2.4);
    drag.y = clamp(-(e.clientY - g.y) / radius, -2.4, 2.4);
    wake?.();
  };
  const up = () => {
    grip.current = null;
    if (live.current.drag) live.current.drag.on = false;
    live.current.wake?.();
  };

  return (
    <div className={`stage${flat ? " is-flat" : ""}`} ref={root} aria-hidden={flat || undefined}>
      <canvas ref={canvas} aria-hidden="true" />
      {p && flat && (
        <>
          <svg className="flat-word" width={p.W} height={p.word.y + p.word.h * 1.2}>
            <path transform={`translate(${p.word.x} ${p.word.y})`} d={wordPath(p.word.w, p.word.h)} />
          </svg>
          {sheet.bytes && (
            <div
              className="flat-disc"
              style={{ left: p.x - p.radius, top: p.y - p.radius, width: p.radius * 2 }}
              dangerouslySetInnerHTML={{ __html: plateSvg(over || sheet.bytes) }}
            />
          )}
        </>
      )}
      {p && over && (
        <div
          className="pull"
          style={{ left: p.x - p.radius, top: p.y - p.radius, width: p.radius * 2, height: p.radius * 2 }}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        />
      )}
      {p && (
        <Dial x={p.x} y={p.y} inner={p.radius + p.gap} band={p.band} small={p.phone} progress={progress} arc={ring} />
      )}
    </div>
  );
}
