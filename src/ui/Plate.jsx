import { useEffect, useRef, useState } from "react";
import { drawPlate, plateSvg } from "../lib/plate";
import { useDark } from "./Dial.jsx";

/** One disc, standing still. It is drawn when it comes into view. */
export default function Plate({ bytes, size, dark: always }) {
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
    if (!seen || flat) return;
    try { if (!drawPlate(canvas.current, bytes, dark)) setFlat(true); } catch (error) { console.error(error); setFlat(true); }
  }, [seen, flat, bytes, dark]);
  if (flat) return <span className="plate" aria-hidden="true" dangerouslySetInnerHTML={{ __html: plateSvg(bytes, dark) }} />;
  return <canvas className="plate" ref={canvas} width={size} height={size} aria-hidden="true" />;
}
