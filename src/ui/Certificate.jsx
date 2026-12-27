import { toHex } from "../lib/glass";
import typeface from "../fonts/anybody.woff2";
import { certificateHtml, factsOf, stepsOf } from "../lib/certificate";
import Dialog from "./Dialog.jsx";
import Plate from "./Plate.jsx";

const asDataUrl = (blob) =>
  new Promise((done, failed) => {
    const reader = new FileReader();
    reader.onload = () => done(reader.result);
    reader.onerror = failed;
    reader.readAsDataURL(blob);
  });

export default function Certificate({ what, onClose }) {
  async function save() {
    let font;
    try {
      font = await asDataUrl(new Blob([await (await fetch(typeface)).arrayBuffer()], { type: "font/woff2" }));
    } catch {
      /* any other typeface will do */
    }
    const url = URL.createObjectURL(new Blob([certificateHtml(what, font)], { type: "text/html" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `plexus-${toHex(what.record.hash).slice(0, 12)}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <Dialog className="certificate" labelledBy="certificate-title" onClose={onClose}>
      <div className="sheet">
        <div className="sheet-disc">
          <Plate bytes={what.record.hash} size={720} dark />
        </div>
        <div className="sheet-text">
          <h2 id="certificate-title">Certificate of registration</h2>
          {!what.info.address && <p className="trial">Practice registry. This certificate proves nothing.</p>}
          <dl>
            {factsOf(what).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <h3>How to check it without Plexus</h3>
          <ol>
            {stepsOf(what).map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <p className="acts">
            <button type="button" className="key" onClick={save}>
              Save the certificate
            </button>
            <button type="button" className="plain" onClick={onClose}>
              Close
            </button>
          </p>
        </div>
      </div>
    </Dialog>
  );
}
