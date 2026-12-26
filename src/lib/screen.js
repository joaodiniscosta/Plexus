// How tall the screen is with the browser's own bars in view. A phone's keyboard shrinks innerHeight, and nobody says when
// it goes away, so this asks an element that CSS keeps at that height.
let probe = null;
function ruler() {
  if (!probe?.isConnected) {
    probe = document.createElement("div");
    probe.className = "ruler";
    probe.setAttribute("aria-hidden", "true");
    document.body.append(probe);
  }
  return probe;
}
export const screenHeight = () => ruler().clientHeight || innerHeight;
/** Calls `change` when it does. Returns the way to stop. */
export function watchScreen(change) {
  const size = new ResizeObserver(change);
  size.observe(ruler());
  return () => size.disconnect();
}
