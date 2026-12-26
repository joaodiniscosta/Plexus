// Before the first paint: black or white, as the ring was left last time.
document.documentElement.dataset.js = "";
try { const kept = localStorage.getItem("plexus-light"); if (kept) document.documentElement.dataset.ink = kept === "dark" ? "white" : "black"; } catch { /* the system decides */ }
