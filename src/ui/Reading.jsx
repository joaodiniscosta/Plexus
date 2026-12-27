import { useRef, useState } from "react";
import { ANGLES, DELAYS, MARKS, digitsOf, markAt, placeOf } from "../lib/glass";
import { colourOf, toCss } from "../lib/optics";
import { useDark } from "./Dial.jsx";
import Plate from "./Plate.jsx";

const COLOURS = { dark: ["blue", "yellow", "coral", "teal"], light: ["yellow", "blue", "cyan", "pink"] };
const full = (delay, dark) => toCss(colourOf([[45, delay]], dark ? 90 : 0));
const TRACK = Array.from({ length: 260 }, (_, i) => {
  const { x, y } = placeOf((i / 259) * (MARKS - 1));
  return `${(x * 100).toFixed(1)} ${(-y * 100).toFixed(1)}`;
}).join("L");
const BARS = [-5.2, -2.6, 0, 2.6, 5.2]
  .map((y) => {
    const w = Math.sqrt(6.6 ** 2 - y ** 2);
    return `M${-w} ${y}h${2 * w}`;
  })
  .join("");

/** How the disc spells the fingerprint. Uses the disc on the stage as its example. */
export default function Reading({ bytes }) {
  const [at, setAt] = useState(0);
  const dark = useDark();
  const plate = useRef(null);
  const digits = digitsOf(bytes);
  const digit = digits[at];
  const spot = placeOf(at);
  const names = COLOURS[dark ? "dark" : "light"];
  const says = `Mark ${at + 1} of 64 leans ${ANGLES[digit >> 2]}° and shows ${names[digit & 3]}, so it’s ${digit.toString(16)}.`;

  const point = (e) => {
    const b = plate.current.getBoundingClientRect();
    const i = markAt(((e.clientX - b.left) / b.width) * 2.06 - 1.03, -(((e.clientY - b.top) / b.height) * 2.06 - 1.03));
    if (i >= 0) setAt(i);
  };
  const key = (e) => {
    const d = {
      ArrowRight: 1,
      ArrowDown: 1,
      ArrowLeft: -1,
      ArrowUp: -1,
      PageDown: 16,
      PageUp: -16,
      Home: -MARKS,
      End: MARKS,
    }[e.key];
    if (!d) return;
    e.preventDefault();
    setAt(Math.min(MARKS - 1, Math.max(0, at + d)));
  };

  return (
    <section className="reading" id="reading" aria-labelledby="reading-title">
      <div className="wrap reading-grid">
        <div className="reading-words">
          <h2 id="reading-title">How to read a disc</h2>
          <p className="lead">
            A SHA-256 fingerprint is 64 digits, and the disc has 64 marks, along a spiral from the middle out. Each mark
            is a tiny grating. The way it leans and the colour it gives the light make one digit, so the whole
            fingerprint can be read back from the glass.
          </p>
          <p className="lead">Optical memory in silica glass stores data the same way.</p>
        </div>
        <div className="specimen">
          <div
            className="specimen-disc"
            ref={plate}
            role="slider"
            tabIndex={0}
            aria-label="Mark on the disc"
            aria-valuemin={1}
            aria-valuemax={MARKS}
            aria-valuenow={at + 1}
            aria-valuetext={says}
            onPointerDown={point}
            onPointerMove={(e) => {
              if (e.pointerType === "mouse" || e.buttons) point(e);
            }}
            onKeyDown={key}
          >
            <Plate bytes={bytes} size={1080} />
            <svg viewBox="-103 -103 206 206" aria-hidden="true">
              <path className="track" d={`M${TRACK}`} />
              <circle className="here" cx={spot.x * 100} cy={-spot.y * 100} r="9.4" />
            </svg>
          </div>
          <p className="says">{says}</p>
          <p className="digits" aria-hidden="true">
            {digits.map((d, i) => (
              <span key={i} className={i === at ? "is-here" : undefined} onPointerEnter={() => setAt(i)}>
                {d.toString(16)}
              </span>
            ))}
          </p>
        </div>
        <table className="code">
          <caption>The sixteen marks</caption>
          <thead>
            <tr>
              <th scope="col">Leans</th>
              {names.map((n) => (
                <th scope="col" key={n}>
                  {n}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ANGLES.map((angle, row) => (
              <tr key={angle}>
                <th scope="row">{angle}°</th>
                {DELAYS.map((delay, column) => {
                  const d = (row << 2) | column;
                  return (
                    <td key={delay} className={d === digit ? "is-here" : undefined}>
                      <svg viewBox="-8 -8 16 16" aria-hidden="true">
                        <path d={BARS} transform={`rotate(${-angle})`} stroke={full(delay, dark)} />
                      </svg>
                      <b>{d.toString(16)}</b>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
