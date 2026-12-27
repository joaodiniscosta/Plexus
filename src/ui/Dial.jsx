import { useEffect, useId, useRef, useSyncExternalStore } from "react";
import { calm } from "../lib/calm";
import { light } from "../lib/light";

const DEG = 180 / Math.PI;
export const useDark = () => useSyncExternalStore(light.watch, () => light.dark);

/** The ring round the disc is the second polariser. Turn it and the page goes from black to white. */
export default function Dial({ x, y, inner, band, small, progress, arc: ring }) {
  const id = useId();
  const turning = useRef(null);
  const frame = useRef(0);
  const grip = useRef(null);
  const dark = useDark();
  const outer = inner + band;
  const middle = inner + band * 0.62;

  useEffect(() => {
    const place = () => {
      turning.current.style.transform = `rotate(${90 - light.angle}deg)`;
    };
    place();
    return light.watch(place);
  }, []);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  function go(to) {
    // eases to a resting angle, with a small overshoot, like a click stop
    cancelAnimationFrame(frame.current);
    const from = light.angle;
    if (calm() || from === to) {
      light.turn(to);
      light.keep();
      return;
    }
    const start = performance.now();
    const long = 380 + Math.abs(to - from) * 6;
    const step = (t) => {
      const k = Math.min(1, Math.max(0, (t - start) / long));
      const s = 1.1;
      light.turn(k === 1 ? to : from + (to - from) * (1 + (s + 1) * (k - 1) ** 3 + s * (k - 1) ** 2));
      if (k < 1) frame.current = requestAnimationFrame(step);
      else light.keep();
    };
    frame.current = requestAnimationFrame(step);
  }
  const flip = () => go(light.rest ? 0 : 90);

  const angleOf = (e) => {
    const b = e.currentTarget.closest("svg").getBoundingClientRect();
    return Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2) * DEG;
  };
  const down = (e) => {
    if (e.button) return;
    cancelAnimationFrame(frame.current);
    e.currentTarget.setPointerCapture(e.pointerId);
    grip.current = { id: e.pointerId, last: angleOf(e), far: 0 };
  };
  const move = (e) => {
    const g = grip.current;
    if (!g || g.id !== e.pointerId) return;
    const a = angleOf(e);
    const d = ((a - g.last + 540) % 360) - 180;
    g.last = a;
    g.far += Math.abs(d);
    light.turn(Math.min(104, Math.max(-14, light.angle - d)));
  };
  const up = (e) => {
    const g = grip.current;
    if (!g || g.id !== e.pointerId) return;
    grip.current = null;
    if (g.far < 2 && e.type === "pointerup") flip();
    else go(light.rest);
  };
  const key = (e) => {
    if (![" ", "Enter", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    flip();
  };

  const size = (outer + 14) * 2;
  const ticks = Array.from({ length: 72 }, (_, i) => {
    const a = (i * 5) / DEG;
    const long = i % 9 === 0 ? band * 0.34 : i % 3 === 0 ? band * 0.2 : band * 0.12;
    return `M${(Math.cos(a) * inner).toFixed(1)} ${(Math.sin(a) * inner).toFixed(1)}L${(Math.cos(a) * (inner + long)).toFixed(1)} ${(Math.sin(a) * (inner + long)).toFixed(1)}`;
  }).join("");
  const arc = `M${-middle} 0A${middle} ${middle} 0 0 0 ${middle} 0`; // along the bottom, left to right
  const base = middle + band * 0.17;
  const arcText = arc.replaceAll(String(middle), base.toFixed(1));
  const long = 2 * Math.PI * (inner - 5);

  return (
    <svg
      className="dial"
      style={{ left: x - size / 2, top: y - size / 2 }}
      width={size}
      height={size}
      viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`}
    >
      <defs>
        <path id={id} d={arcText} />
      </defs>
      <g className="arc" ref={ring}>
        <g ref={turning} className="turning">
          <circle r={inner} />
          <circle r={outer} />
          <path d={ticks} />
          {["Dark", "Light"].map((name, i) => (
            <text key={name} transform={`rotate(${i * -90})`} style={{ fontSize: small ? 12.5 : 14 }}>
              <textPath href={`#${id}`} startOffset="50%" textAnchor="middle">
                <tspan className="name">{name}</tspan>
                {(name === "Dark") === dark && <tspan dx="10">{dark ? "turn for light" : "turn for dark"}</tspan>}
              </textPath>
            </text>
          ))}
        </g>
      </g>
      <path className="index" d={`M0 ${outer + 2}l5 9h-10z`} />
      {progress !== null && (
        <circle className="done" r={inner - 5} strokeDasharray={`${long * progress} ${long}`} transform="rotate(90)" />
      )}
      <circle
        className="grip"
        r={(inner + outer) / 2}
        strokeWidth={Math.max(44, band)}
        role="switch"
        tabIndex={0}
        aria-checked={!dark}
        aria-label="Light page"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={key}
      />
    </svg>
  );
}
