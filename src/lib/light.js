// The second polariser. Everything on the page follows its angle: at 0 degrees
// it lets the light straight through and the page is white; at 90 it stops it
// and the page is black, except where glass turns the light on the way.
const KEY = "plexus-light";
const RAD = Math.PI / 180;
const watchers = new Set();
const kept = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

const wantsDark = kept() ? kept() === "dark" : !matchMedia("(prefers-color-scheme: light)").matches;
let angle = wantsDark ? 90 : 0;

export const light = {
  get angle() {
    return angle;
  },
  /** 0 on black, 1 on white. */
  get level() {
    return Math.cos(angle * RAD) ** 2;
  },
  get dark() {
    return light.level < 0.18;
  },
  turn(to) {
    angle = to;
    dress();
    watchers.forEach((w) => w());
  },
  /** The nearest angle where the page is either black or white. */
  get rest() {
    return angle > 45 ? 90 : 0;
  },
  keep() {
    try {
      localStorage.setItem(KEY, light.dark ? "dark" : "light");
    } catch {
      /* only a convenience */
    }
  },
  watch(w) {
    watchers.add(w);
    return () => watchers.delete(w);
  },
};

function dress() {
  const { level, dark } = light;
  const v = Math.round((level <= 0.0031308 ? 12.92 * level : 1.055 * level ** (1 / 2.4) - 0.055) * 255);
  const root = document.documentElement;
  const ground = `rgb(${v} ${v} ${v})`;
  root.style.setProperty("--ground", ground);
  const ink = dark ? "white" : "black";
  if (root.dataset.ink !== ink) root.dataset.ink = ink;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", ground);
}
dress();
