// How the page arrives: the small ring that turned while it loaded grows into the ring of the page, with the glass in it, then the words, then each part when it
// comes into view. How bright a thing is follows Malus's law, as the light
// through two polarisers does. For people who asked for less motion nothing turns: the light just comes up.
import { calm } from "./calm";

const root = document.documentElement;
const BLOCKS = ".rack-head>*,.row,.rack .facts>*,.reading-words>*,.specimen-disc,.says,.digits,.code";
export const clamp = (v) => Math.min(1, Math.max(0, v));
export const malus = (k) => Math.sin((clamp(k) * Math.PI) / 2) ** 2;
export const settle = (k) => 1 - (1 - clamp(k)) ** 3;

/** On a computer everything is here at once, and the small ring would be gone before anybody saw it. */
function ringSeen() {
  const turning = document.querySelector(".waiting svg")?.getAnimations?.()[0];
  if (!turning || calm() || !matchMedia("(pointer:fine)").matches) return null;
  return new Promise((r) => {
    setTimeout(r, Math.max(0, 900 - (turning.currentTime || 0)));
  });
}

/** Waits for the letters, but never for long, and for somebody to be looking: a tab opened behind others waits. */
export async function ready() {
  await Promise.race([
    Promise.all([400, 260].map((w) => document.fonts.load(`${w} 40px Anybody`).catch(() => {}))),
    new Promise((r) => {
      setTimeout(r, 900);
    }),
  ]);
  await ringSeen();
  if (document.visibilityState === "hidden")
    await new Promise((r) => {
      document.addEventListener("visibilitychange", r, { once: true });
    });
}

/** The small ring as it is at this moment: where it is on the screen, how big, how far round and how bright. */
export function smallRing() {
  const ring = document.querySelector(".waiting svg");
  if (!ring) return null;
  const { left, top, width, height } = ring.getBoundingClientRect(); // it turns, but its middle stays
  const css = getComputedStyle(ring);
  const { a, b } = new DOMMatrix(css.transform);
  return {
    x: left + width / 2,
    y: top + height / 2,
    radius: (parseFloat(css.width) * 56) / 116,
    turn: (Math.atan2(b, a) * 180) / Math.PI,
    shown: Number(getComputedStyle(ring.parentElement).opacity),
  };
}

/** A link to a part of the page is followed before the page has its final height, so it goes there again until it has, or until somebody moves. */
function follow() {
  const goal = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
  if (!goal || performance.getEntriesByType("navigation")[0]?.type !== "navigate") return;
  const go = () => goal.scrollIntoView({ behavior: "instant" });
  go();
  const grows = new ResizeObserver(go);
  grows.observe(document.querySelector("main"));
  const stop = () => grows.disconnect();
  for (const hand of ["wheel", "touchstart", "pointerdown", "keydown"])
    addEventListener(hand, stop, { once: true, passive: true });
  setTimeout(stop, 4000);
}

export async function begin() {
  follow();
  // With less motion, or halfway down the page, there is nowhere to grow to: the small ring goes, and then the page comes.
  const grow = !calm() && scrollY < innerHeight * 0.4;
  if (!grow) {
    root.dataset.leaving = "";
    await new Promise((r) => {
      setTimeout(r, 260);
    });
  }
  root.dataset.stage = "in";
  try {
    sessionStorage.removeItem("again");
  } catch {
    /* see first.js */
  }
  dispatchEvent(new CustomEvent("entrance", { detail: grow }));
  clearTimeout(begin.end);
  begin.end = setTimeout(() => {
    root.dataset.stage = "done";
  }, 3200);
}

/** Runs `draw` with 0 to 1, now or when the part it is in arrives. */
export function onArrive(el, long, draw) {
  const here = el.closest("[data-here]");
  const own = Number(el.dataset.wait || 0);
  // It may have come into view a moment before there was anything to draw.
  const late = here && Number(here.dataset.here) + own + long > performance.now();
  if (!el.closest("main") || (here && !late)) {
    draw(1);
    return () => {};
  }
  let frame = 0;
  const go = ({ detail: wait }) => {
    if (wait < 0) {
      draw(1);
      return;
    }
    const start = performance.now() + wait + own;
    const step = (now) => {
      const k = clamp((now - start) / long);
      draw(k);
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  };
  draw(0);
  if (late) go({ detail: 0 });
  else el.addEventListener("arrive", go, { once: true });
  return () => {
    cancelAnimationFrame(frame);
    el.removeEventListener("arrive", go);
  };
}

/** Holds each part back until it comes into view. Parts can be added later, so it keeps looking. */
export function watch(scope) {
  const known = new WeakSet();
  const arrive = (el, order, still) => {
    seen.unobserve(el);
    const wait = still ? -1 : Math.min(order, 6) * 70;
    el.style.setProperty("--wait", `${Math.max(0, wait)}ms`);
    el.classList.add(still ? "is-still" : "is-in");
    el.dataset.here = still ? -1e9 : performance.now();
    for (const c of [el, ...el.querySelectorAll("canvas")])
      c.dispatchEvent(new CustomEvent("arrive", { detail: wait }));
    setTimeout(
      () => {
        el.classList.remove("arrives", "is-in", "is-still");
        el.style.removeProperty("--wait");
      },
      still ? 0 : 2600,
    );
  };
  const seen = new IntersectionObserver(
    (list) => {
      let order = 0;
      for (const { target, isIntersecting } of list) if (isIntersecting) arrive(target, order++, false);
      // After a jump down the page, what was left behind is simply there.
      if (order)
        for (const el of scope.querySelectorAll(".arrives:not(.is-in,.is-still)"))
          if (el.getBoundingClientRect().bottom < 0) arrive(el, 0, true);
    },
    { rootMargin: "0px 0px -8% 0px" },
  );
  const look = () =>
    scope.querySelectorAll(BLOCKS).forEach((el) => {
      if (known.has(el)) return;
      known.add(el);
      if (el.closest(".facts") && scope.querySelector(".facts [data-here]")) return; // another disc's words, not a new part
      el.classList.add("arrives");
      seen.observe(el);
    });
  look();
  const more = new MutationObserver(look);
  more.observe(scope, { childList: true, subtree: true });
  const focus = (e) => {
    const el = e.target.closest(".arrives:not(.is-in)");
    if (el) arrive(el, 0, true);
  };
  scope.addEventListener("focusin", focus);
  return () => {
    seen.disconnect();
    more.disconnect();
    scope.removeEventListener("focusin", focus);
  };
}
