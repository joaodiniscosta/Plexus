import { useEffect, useRef, useState } from "react";
import { calm } from "../lib/calm";
import { toHex } from "../lib/glass";
import { dayOf, issuerOf, momentOf, troubleOf } from "../lib/words";
import Plate from "./Plate.jsx";

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Everything registered, standing on edge. The one at the front turns to face you. */
export default function Rack({ rack, names, trial, network, onMove, onCompare, onCertificate, onRetry, onReset }) {
  const row = useRef(null);
  const [at, setAt] = useState(0);
  const list = rack.list || [];
  const here = Math.min(at, Math.max(0, list.length - 1));

  useEffect(() => {
    const el = row.current;
    if (!el) return undefined;
    let frame = 0;
    const turn = () => {
      frame = 0;
      const items = [...el.children];
      if (!items.length) return;
      const step = items[0].offsetWidth;
      const size = items[0].firstElementChild.offsetWidth;
      const middle = el.scrollLeft / step;
      items.forEach((li, i) => {
        const d = i - middle;
        const k = clamp(d, -1, 1);
        const face = 1 - Math.abs(k);
        li.firstElementChild.style.transform = `translateX(${(k * size * (k > 0 ? 0.42 : 0.5)).toFixed(1)}px) perspective(${size * 3}px) rotateY(${(-k * 71).toFixed(1)}deg) scale(${(0.8 + face * 0.2).toFixed(3)})`;
        li.style.zIndex = 50 - Math.round(Math.abs(d) * 4);
      });
      setAt(clamp(Math.round(middle), 0, items.length - 1));
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(turn);
    };
    turn();
    el.addEventListener("scroll", queue, { passive: true });
    const size = new ResizeObserver(queue);
    size.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", queue);
      size.disconnect();
    };
  }, [list.length]);

  // The newest one comes to the front. Without this the browser keeps the old one where it was.
  const newest = list[0] ? toHex(list[0].hash) + list[0].issuer : null;
  useEffect(() => {
    if (row.current) row.current.scrollLeft = 0;
  }, [newest]);

  const goTo = (i) => {
    const el = row.current;
    el.scrollTo({ left: i * el.children[0].offsetWidth, behavior: calm() ? "auto" : "smooth" });
  };
  const nameOf = (r) => r.note || names[toHex(r.hash)] || "No note";
  const r = list[here];

  return (
    <section className="rack" id="discs" aria-labelledby="discs-title">
      <div className="wrap rack-head">
        <h2 id="discs-title">Registered discs</h2>
        <p className="lead">
          {trial ? (
            "A practice registry, kept in this browser. It starts with four samples, and nothing you add is published."
          ) : (
            <>
              The newest files in the registry on {network.name}
              {network.test && ", a network for tests, where nothing costs real money"}.
            </>
          )}
        </p>
        {network && (
          <button type="button" className="plain" onClick={onMove}>
            {trial ? `Use the registry on ${network.name}` : "Use the practice registry"}
          </button>
        )}
      </div>
      {rack.error ? (
        <div className="wrap">
          <div className="notice" role="alert">
            <p>
              <strong>{troubleOf(rack.error)[0]}.</strong>{" "}
              {rack.error.code === "tampered"
                ? "One of its records no longer fits the one before it."
                : "The discs will be here once it answers."}
            </p>
            {rack.error.code === "tampered" ? (
              <button type="button" className="key" onClick={onReset}>
                Start it again
              </button>
            ) : (
              <button type="button" className="key" onClick={onRetry}>
                Try again
              </button>
            )}
          </div>
        </div>
      ) : rack.list && !list.length ? (
        <p className="wrap notice">Nothing here yet. The first file you register stands here.</p>
      ) : (
        <>
          <ul key={rack.list ? "discs" : "clear"} className="row" ref={row} tabIndex={-1} aria-busy={!rack.list}>
            {!rack.list &&
              [0, 1, 2, 3].map((i) => (
                <li key={i} className="is-clear" aria-hidden="true">
                  <span />
                </li>
              ))}
            {list.map((item, i) => (
              <li key={`${toHex(item.hash)}${item.issuer}`}>
                <button
                  type="button"
                  aria-current={i === here || undefined}
                  aria-label={`${nameOf(item)}, ${dayOf(item.time)}`}
                  onClick={() => goTo(i)}
                  onFocus={(e) => {
                    if (e.currentTarget.matches(":focus-visible")) goTo(i);
                  }}
                >
                  <Plate bytes={item.hash} size={720} wait={i * 90} />
                </button>
              </li>
            ))}
          </ul>
          {r && (
            <div className="wrap facts" aria-live="polite">
              <h3>{nameOf(r)}</h3>
              <p>
                Registered {momentOf(r.time)}
                {r.issuer === "sample"
                  ? ". This one is a sample."
                  : `, by ${issuerOf(r.issuer).replace("This", "this")}.`}
              </p>
              <p className="hex">{toHex(r.hash)}</p>
              <p className="acts">
                <button type="button" className="key" onClick={() => onCompare(r)}>
                  Compare a file
                </button>
                <button type="button" className="plain" onClick={() => onCertificate(r)}>
                  Certificate
                </button>
              </p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
