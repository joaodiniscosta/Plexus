import { useEffect, useId, useLayoutEffect, useRef } from "react";
import { digitsOf, toHex } from "../lib/glass";
import { issuerOf, momentOf, noteSize, sizeOf, troubleOf } from "../lib/words";

const NOTE_LIMIT = 120;

export function FileButton({ onFile, children, className = "key" }) {
  const input = useRef(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        hidden
        onChange={(e) => {
          const [f] = e.target.files;
          e.target.value = "";
          if (f) onFile(f);
        }}
      />
      <button type="button" className={className} onClick={() => input.current.click()}>
        {children}
      </button>
    </>
  );
}

const nameOf = (record, names) => record.note || names[toHex(record.hash)] || "the registered file";

/** The words beside the glass. They say one thing at a time. */
export default function Panel({
  view,
  names,
  trial,
  registry,
  network,
  onMove,
  onText,
  onUseText,
  onFile,
  onRegister,
  onNote,
  onRetry,
  onRestart,
  onCertificate,
}) {
  const { step, file, records, against, error } = view;
  const title = useRef(null);
  const noteId = useId();
  const first = useRef(true);
  const start = useRef(step);
  useLayoutEffect(() => {
    // somebody was quicker than the way in: what they asked for doesn't wait for it
    const { dataset } = document.documentElement;
    if (step !== start.current && dataset.stage) dataset.stage = "done";
  }, [step]);
  useEffect(() => {
    // moves the reader to the new message, not just the eye
    if (first.current) {
      first.current = false;
      return;
    }
    if (step !== "idle" && step !== "reading") title.current?.focus({ preventScroll: true });
  }, [step]);

  const head = (text) => (
    <h2 ref={title} tabIndex={-1}>
      {text}
    </h2>
  );
  const again = (
    <FileButton className="plain" onFile={onFile}>
      Check another file
    </FileButton>
  );
  const fileLine = file && (
    <p className="file">
      <strong>{file.name}</strong>
      {file.size !== undefined && <span>{sizeOf(file.size)}</span>}
    </p>
  );

  let body;
  if (step === "idle") {
    const match = view.textRecord;
    body = against ? (
      <>
        {head("Compare a file with this one")}
        <p>
          This is the disc of <strong>{nameOf(against, names)}</strong>, registered on {momentOf(against.time)}. Choose
          the file you have and lay it on top. If it’s the same file, they cancel out.
        </p>
        <p className="acts">
          <FileButton onFile={onFile}>Choose the file</FileButton>
          <button type="button" className="plain" onClick={onRestart}>
            Not now
          </button>
        </p>
      </>
    ) : (
      <>
        {head("Every file, written in glass")}
        <p>The same file always gives the same disc. Change one character and all of it changes.</p>
        <label className="sr" htmlFor="try">
          Change this text and watch the disc
        </label>
        <textarea
          id="try"
          rows={2}
          maxLength={240}
          spellCheck="false"
          value={view.text}
          onChange={(e) => onText(e.target.value)}
        />
        <p className="verdict" aria-live="polite">
          {trial &&
            (match ? (
              <>
                <Mark ok />
                Same as the {match.note.toLowerCase()} registered on {momentOf(match.time)}. Change a digit.
              </>
            ) : (
              <>
                <Mark />
                Not the registered text any more.
              </>
            ))}
        </p>
        <p className="acts">
          <FileButton onFile={onFile}>Choose a file</FileButton>
          <button type="button" className="plain" onClick={onUseText}>
            Check this text
          </button>
        </p>
        <p className="fine">
          <span className="for-mouse">You can also drop a file anywhere. </span>Your file never leaves this device.
        </p>
      </>
    );
  } else if (step === "reading") {
    body = (
      <>
        {head("Reading the file")}
        {fileLine}
        <progress className="sr" value={view.progress} max={1} aria-label="Reading the file" />
        <p className="percent" aria-hidden="true">
          {Math.floor(view.progress * 100)}
          <span>%</span>
        </p>
        <p className="fine">Only its fingerprint is worked out, here on this device.</p>
      </>
    );
  } else if (step === "looking") {
    body = (
      <>
        {head("Writing the disc")}
        {fileLine}
        <p>And asking the registry for one like it.</p>
      </>
    );
  } else if (step === "found") {
    const [r] = records;
    const others = records.length - 1;
    body = (
      <>
        {head(view.fresh ? "Registered" : "The same file")}
        {fileLine}
        {view.fresh ? (
          <p>
            From now on, anyone with this file can prove it existed on <strong>{momentOf(r.time)}</strong>.
          </p>
        ) : (
          <p>
            Laid over the registered disc, yours cancels it out. Not one character has changed since{" "}
            <strong>{momentOf(r.time)}</strong>.
          </p>
        )}
        <dl>
          <div>
            <dt>Registered by</dt>
            <dd title={r.issuer}>
              {issuerOf(r.issuer)}
              {others > 0 && `, then ${others} more`}
            </dd>
          </div>
          {r.note && (
            <div>
              <dt>Public note</dt>
              <dd>{r.note}</dd>
            </div>
          )}
          <div>
            <dt>Fingerprint</dt>
            <dd className="hex">{toHex(r.hash)}</dd>
          </div>
        </dl>
        <p className="acts">
          <button type="button" className="key" onClick={() => onCertificate(r, file?.name)}>
            See the certificate
          </button>
          {again}
        </p>
        {!view.fresh && <p className="fine">Pull the discs apart to see them both.</p>}
      </>
    );
  } else if (step === "missing" || step === "registering") {
    const busy = step === "registering";
    const size = noteSize(view.note);
    const mine = digitsOf(view.hash);
    const different = against ? digitsOf(against.hash).filter((d, i) => d !== mine[i]).length : 0;
    body = (
      <>
        {head(against ? "Not the same file" : "Not registered yet")}
        {fileLine}
        {against ? (
          <p>
            Laid over the disc of <strong>{nameOf(against, names)}</strong>, it doesn’t cancel out: {different} of the
            64 marks are different. The file has changed since {momentOf(against.time)}, or it’s another file.
          </p>
        ) : (
          <p>
            If you expected to find it, the file has changed since, even if only by one character. If it’s new, you can
            register it now.
          </p>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (size <= NOTE_LIMIT) onRegister();
          }}
        >
          <label htmlFor={noteId}>
            Public note <span>(optional)</span>
          </label>
          <input
            id={noteId}
            type="text"
            value={view.note}
            disabled={busy}
            autoComplete="off"
            aria-describedby={`${noteId}-help`}
            onChange={(e) => onNote(e.target.value)}
          />
          <p className="fine" id={`${noteId}-help`}>
            {size > NOTE_LIMIT
              ? `Too long by ${size - NOTE_LIMIT}.`
              : trial
                ? "It stays in this browser."
                : "Anyone can read it, for ever. Leave out names and anything private."}
          </p>
          <p className="acts">
            <button type="submit" className="key" disabled={busy || size > NOTE_LIMIT}>
              {!busy
                ? "Register this file"
                : view.stage === "confirm"
                  ? "Confirm it in your wallet"
                  : "Waiting for the network"}
            </button>
            {!busy && again}
          </p>
          {trial && network && !busy && (
            <p className="fine">
              This is practice.{" "}
              <button type="button" className="inline" onClick={onMove}>
                Register it on {network.name} instead
              </button>
            </p>
          )}
        </form>
      </>
    );
  } else {
    const [what, text] = troubleOf(error);
    body = (
      <>
        {head(what)}
        {fileLine}
        <p role="alert">{text}</p>
        <p className="acts">
          <button type="button" className="key" onClick={onRetry}>
            Try again
          </button>
          {error.code === "no-wallet" ? (
            <button type="button" className="plain" onClick={onMove}>
              Use the practice registry
            </button>
          ) : (
            <button type="button" className="plain" onClick={onRestart}>
              Start over
            </button>
          )}
        </p>
      </>
    );
  }
  return (
    <div className={`panel is-${step}`} key={step === "registering" ? "missing" : step} data-kind={registry?.kind}>
      {body}
    </div>
  );
}

function Mark({ ok }) {
  return (
    <svg className="mark" viewBox="0 0 24 24" aria-hidden="true">
      {ok ? <path d="M4 13l5 5L20 6" /> : <path d="M5 5l14 14M19 5L5 19" />}
    </svg>
  );
}
