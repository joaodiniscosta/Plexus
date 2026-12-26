// Before the first paint: black or white, as the ring was left last time.
document.documentElement.dataset.js = "";
try { const kept = localStorage.getItem("plexus-light"); if (kept) document.documentElement.dataset.ink = kept === "dark" ? "white" : "black"; } catch { /* the system decides */ }

// How much moves. A system that asks for less motion gets it, except on Windows: there the same setting is switched off for
// speed, and by remote desktops, so the page moves and offers "Less motion" instead. What somebody chooses here always wins.
{
  const { dataset } = document.documentElement;
  const asks = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let less = asks && !/Windows/.test(navigator.userAgent);
  try { const chosen = localStorage.getItem("less-motion"); if (chosen) less = chosen === "yes"; } catch { /* the system decides */ }
  if (asks) dataset.asksCalm = "";
  if (less) dataset.calm = "";
}

// If the server fails to deliver the styles or the app, ask again instead of showing half a page.
addEventListener("error", ({ target: el }) => {
  if (!(el?.tagName === "SCRIPT" || (el?.tagName === "LINK" && el.rel === "stylesheet"))) return;
  try {
    const n = Number(sessionStorage.getItem("again")) || 0;
    if (n > 2) return;
    sessionStorage.setItem("again", n + 1);
    document.documentElement.dataset.again = "";
    setTimeout(() => location.reload(), 400 + n * 1200);
  } catch { /* without storage it can't count, so it doesn't try */ }
}, true);
