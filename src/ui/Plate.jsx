import { useEffect, useRef, useState } from "react";
import { calm } from "../lib/calm";
import { malus, onArrive, settle } from "../lib/entrance";
import { drawPlate, plateSvg } from "../lib/plate";
import { useDark } from "./Dial.jsx";

/** One disc, standing still. Its colours turn into place when it comes into view, or only light up for people who asked for less motion, after `wait` milliseconds. */
export default function Plate({ bytes, size, dark: always, wait = 0 }) {
  const canvas = useRef(null);
  const page = useDark();
  const dark = always ?? page;
  const [seen, setSeen] = useState(false);
  const [flat, setFlat] = useState(false);
  useEffect(() => {
    if (!canvas.current) return undefined;
    const watch = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { rootMargin: "300px" });
    watch.observe(canvas.current);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    if (!seen || flat) return undefined;
    const draw = (k) => {
      try {
        if (
          !drawPlate(
            canvas.current,
            bytes,
            dark,
            k < 1 ? { turn: calm() ? 0 : -120 * (1 - settle(k)), shown: malus(k * 2), rough: true } : {},
          )
        )
          setFlat(true);
      } catch (error) {
        console.error(error);
        setFlat(true);
      }
    };
    return onArrive(canvas.current, 1500, draw);
  }, [seen, flat, bytes, dark]);
  if (flat)
    return <span className="plate" aria-hidden="true" dangerouslySetInnerHTML={{ __html: plateSvg(bytes, dark) }} />;
  return <canvas className="plate" ref={canvas} width={size} height={size} data-wait={wait} aria-hidden="true" />;
}
