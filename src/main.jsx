import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { colourOf, toCss } from "./lib/optics";
import "./style.css";
import "./entrance.css";

// The bright part of the colours that glass gives to light, for the buttons.
const spectrum = Array.from({ length: 25 }, (_, i) => toCss(colourOf([[45, 750 + i * 14]])));
document.documentElement.style.setProperty("--spectrum", `linear-gradient(90deg in oklab, ${spectrum.join(",")})`);

createRoot(document.getElementById("root")).render(<StrictMode><App /></StrictMode>);
