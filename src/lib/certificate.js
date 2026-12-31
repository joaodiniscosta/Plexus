// The certificate: a page that stands on its own and can be checked without Plexus.
import { toHex } from "./glass";
import { plateSvg } from "./plate";
import { momentOf } from "./words";

const escape = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function factsOf({ record, name, info }) {
  const trial = !info.address;
  const plain = (s) => s.replaceAll("\u00a0", " ");
  return [
    name && ["File", name],
    ["Fingerprint (SHA-256)", toHex(record.hash)],
    ["Registered", `${plain(momentOf(record.time))} (${new Date(record.time).toISOString().replace(".000", "")})`],
    ["By", { you: "This browser", sample: "A sample" }[record.issuer] || record.issuer],
    record.note && ["Public note", record.note],
    ["Block", trial ? `${record.block}, practice registry` : `${record.block}, ${info.name}, chain ${info.chainId}`],
    record.tx && ["Transaction", record.tx],
    !trial && ["Registry", info.address],
  ].filter(Boolean);
}

/** What a certificate can't promise, or null when it comes from a network that is meant to last. */
export const limitOf = ({ info }) =>
  !info.address
    ? "Practice registry. This certificate proves nothing."
    : info.test
      ? `${info.name} is a network for tests, and it can be switched off one day. Don’t rely on this for anything that matters.`
      : null;

export const stepsOf = ({ record, info }) => [
  "Work out the fingerprint of the file yourself. On a Mac or Linux: shasum -a 256 the-file. On Windows: certutil -hashfile the-file SHA256.",
  "Compare it with the fingerprint above. If a single character differs, it isn’t the same file.",
  info.address
    ? `Ask the registry directly, with any Ethereum tool: recordsOf(0x${toHex(record.hash)}, 0, 20) at ${info.address}, chain ${info.chainId}.`
    : "This one comes from the practice registry in a browser, so it proves nothing to anybody else.",
];

/** `font` is the typeface of the app as a data URL, so the page looks the same without it. */
export function certificateHtml(what, font) {
  const rows = factsOf(what)
    .map(([k, v]) => `<dt>${escape(k)}</dt><dd>${escape(v)}</dd>`)
    .join("");
  const steps = stepsOf(what)
    .map((s) => `<li>${escape(s)}</li>`)
    .join("");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src data:">
<title>Certificate of registration</title>
<style>
${font ? `@font-face{font-family:Anybody;src:url(${font}) format("woff2");font-weight:100 900;font-stretch:50% 150%}` : ""}
body{margin:0;background:#fff;color:#000;font:16px/1.5 Anybody,"Eurostile","Segoe UI",system-ui,sans-serif}
main{max-width:760px;margin:40px auto;padding:0 28px;box-sizing:border-box}
.disc{width:min(340px,80vw);margin:0 0 36px -6px}.disc svg{display:block;width:100%}
h1{font-size:clamp(26px,8.4vw,42px);line-height:1.05;font-weight:280;font-stretch:140%;margin:0 0 28px}h2{font-size:20px;font-weight:600;margin:36px 0 10px}
dl{display:grid;grid-template-columns:190px minmax(0,1fr);gap:0 20px;margin:0}dt,dd{padding:10px 0;border-top:1px solid #0003}dt{font-weight:600}dd{margin:0;overflow-wrap:anywhere}
ol{margin:0;padding-left:22px}li{margin-bottom:8px;overflow-wrap:anywhere}.trial{font-weight:600;border:2px solid;border-radius:12px;padding:10px 16px;margin:0 0 24px}
@media(max-width:560px){dl{grid-template-columns:1fr}dt{padding-bottom:0}dd{border:0;padding-top:2px}}
@media print{main{margin:0;max-width:none}*{print-color-adjust:exact;-webkit-print-color-adjust:exact}}
</style></head><body><main>
<div class="disc">${plateSvg(what.record.hash)}</div>
<h1>Certificate of registration</h1>
${limitOf(what) ? `<p class="trial">${escape(limitOf(what))}</p>` : ""}
<dl>${rows}</dl>
<h2>How to check it without Plexus</h2><ol>${steps}</ol>
</main></body></html>
`;
}
