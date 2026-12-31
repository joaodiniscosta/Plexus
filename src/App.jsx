import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import { keepPlace, lastPlace, network, openRegistry } from "./chain/index";
import { SAMPLE } from "./chain/trial";
import { asksCalm, calm, setCalm } from "./lib/calm";
import { toHex } from "./lib/glass";
import { begin as enter, ready, watch } from "./lib/entrance";
import { ofFile, ofText } from "./lib/fingerprint";
import { warm } from "./lib/plate";
import Certificate from "./ui/Certificate.jsx";
import Panel from "./ui/Panel.jsx";
import Rack from "./ui/Rack.jsx";
import Reading from "./ui/Reading.jsx";
import Stage from "./ui/Stage.jsx";

const NAMES = "plexus-names"; // names of files registered here; they never go on the chain
const readNames = () => {
  try {
    return JSON.parse(localStorage.getItem(NAMES)) || {};
  } catch {
    return {};
  }
};
const START = {
  step: "idle",
  text: SAMPLE,
  hash: ofText(SAMPLE),
  textRecord: null,
  file: null,
  records: null,
  against: null,
  error: null,
  note: "",
  fresh: false,
  progress: 0,
};
const merge = (state, change) => ({ ...state, ...change });

let sheets = 0;
const newSheet = (how, bytes) => ({ id: ++sheets, how, bytes }); // what the laser does next
const written = () =>
  new Promise((r) => {
    setTimeout(r, calm() ? 0 : 1450);
  });

export default function App() {
  const [view, set] = useReducer(merge, START);
  const [sheet, setSheet] = useState(() => newSheet("write", START.hash));
  const [registry, setRegistry] = useState(null);
  const [rack, setRack] = useState({ list: null, error: null });
  const [names, setNames] = useState(readNames);
  const [certificate, setCertificate] = useState(null);
  const [dropping, setDropping] = useState(false);
  const turn = useRef(null); // cancels what an older file was doing
  const [where, setWhere] = useState(lastPlace);
  const carried = useRef(null); // the file that goes along to the other registry
  const trial = where !== "chain";

  const stock = useCallback((r) => {
    setRack((s) => ({ ...s, error: null }));
    return r.latest(12).then(
      (list) => setRack({ list, error: null }),
      (error) => {
        console.error(error);
        setRack({ list: null, error });
      },
    );
  }, []);

  useEffect(() => {
    let r;
    let left = false;
    openRegistry(where).then((opened) => {
      if (left) {
        opened.destroy?.();
        return;
      }
      r = opened;
      setRegistry(opened);
      stock(opened);
    });
    return () => {
      left = true;
      r?.destroy?.();
    };
  }, [stock, where]);

  useLayoutEffect(() => {
    let left = false;
    const stop = watch(document);
    ready().then(() => {
      if (!left) enter();
    });
    const later = setTimeout(() => {
      try {
        warm();
      } catch (error) {
        console.error(error);
      }
    }, 3400); // once the way in is over
    return () => {
      left = true;
      clearTimeout(later);
      stop();
    };
  }, []);

  // The practice registry answers at once, so the text you type is checked as you go.
  const { text, step } = view;
  useEffect(() => {
    if (!registry || registry.kind !== "trial" || step !== "idle") return;
    registry.find(ofText(text)).then(
      ([r]) => set({ textRecord: r || null }),
      () => {},
    );
  }, [registry, text, step]);

  const look = useCallback(
    async (hash, file, against, signal) => {
      set({ step: "looking", hash, file, records: null, error: null, fresh: false });
      const done = written(); // the verdict waits for the laser
      try {
        const records = await registry.find(hash);
        await done;
        if (signal.aborted) return;
        if (records.length) {
          set({ step: "found", records, against: null });
          return;
        }
        // The same name with another disc is the likeliest sign of a changed file.
        let other = against;
        if (!other && file) {
          const old = Object.keys(names).find((hex) => names[hex] === file.name && hex !== toHex(hash));
          if (old) [other] = await registry.find(old.match(/../g).map((h) => parseInt(h, 16)));
        }
        if (!signal.aborted) set({ step: "missing", against: other || null });
      } catch (error) {
        console.error(error);
        if (!signal.aborted) set({ step: "trouble", error, after: "look" });
      }
    },
    [names, registry],
  );

  const begin = useCallback(() => {
    turn.current?.abort();
    turn.current = new AbortController();
    scrollTo({ top: 0 });
    return turn.current.signal;
  }, []);

  const restart = useCallback(
    (change = {}) => {
      begin();
      const next = { ...START, text, hash: ofText(text), ...change };
      set(next);
      setSheet(newSheet("swap", next.hash));
    },
    [begin, text],
  );

  const check = useCallback(
    async (f) => {
      if (!registry) return;
      const signal = begin();
      const file = { name: f.name, size: f.size };
      const against = view.step === "idle" ? view.against : null; // a comparison is for one file only
      set({ step: "reading", file, progress: 0, note: "", fresh: false });
      setSheet(newSheet("swap", null)); // clear glass
      try {
        const hash = await ofFile(
          f,
          (progress) => {
            if (!signal.aborted) set({ progress });
          },
          signal,
        );
        if (signal.aborted) return;
        setSheet(newSheet("write", hash));
        await look(hash, file, against, signal);
      } catch (error) {
        if (signal.aborted) return;
        console.error(error);
        restart();
      }
    },
    [begin, look, registry, restart, view.against, view.step],
  );

  function moveTo(next, file) {
    keepPlace(next);
    carried.current = file ? { hash: view.hash, file: view.file } : null;
    if (file) set({ step: "looking", error: null });
    else restart();
    setRegistry(null);
    setRack({ list: null, error: null });
    setWhere(next);
  }
  useEffect(() => {
    if (!registry || !carried.current) return;
    const { hash, file } = carried.current;
    carried.current = null;
    look(hash, file, null, begin());
  }, [begin, look, registry]);

  async function register() {
    const signal = turn.current?.signal || begin();
    set({ step: "registering", stage: "wait" });
    try {
      const record = await registry.register(view.hash, view.note.trim(), (stage) => set({ stage }));
      if (view.file) {
        const next = Object.fromEntries([...Object.entries(names).slice(-60), [toHex(view.hash), view.file.name]]);
        setNames(next);
        try {
          localStorage.setItem(NAMES, JSON.stringify(next));
        } catch {
          /* only a convenience */
        }
      }
      stock(registry);
      if (!signal.aborted) {
        set({ step: "found", records: [record], fresh: true, against: null });
        scrollTo({ top: 0 });
      }
    } catch (error) {
      console.error(error);
      if (!signal.aborted) set({ step: "trouble", error, after: "register" });
    }
  }

  function retry() {
    if (view.after === "register" && view.error.code !== "already") {
      set({ step: "missing", error: null });
      return;
    }
    look(view.hash, view.file, view.against, begin());
  }

  // Drop a file anywhere.
  useEffect(() => {
    const holds = (e) => [...(e.dataTransfer?.types || [])].includes("Files");
    let depth = 0;
    const enter = (e) => {
      if (holds(e)) {
        depth += 1;
        setDropping(true);
      }
    };
    const leave = (e) => {
      if (holds(e) && --depth <= 0) {
        depth = 0;
        setDropping(false);
      }
    };
    const over = (e) => {
      if (holds(e)) e.preventDefault();
    };
    const drop = (e) => {
      if (!holds(e)) return;
      e.preventDefault();
      depth = 0;
      setDropping(false);
      if (e.dataTransfer.files[0]) check(e.dataTransfer.files[0]);
    };
    addEventListener("dragenter", enter);
    addEventListener("dragleave", leave);
    addEventListener("dragover", over);
    addEventListener("drop", drop);
    return () => {
      removeEventListener("dragenter", enter);
      removeEventListener("dragleave", leave);
      removeEventListener("dragover", over);
      removeEventListener("drop", drop);
    };
  }, [check]);

  const info = registry?.info || {};
  const show = (record, name) => setCertificate({ record, name: name || names[toHex(record.hash)], info });

  // The registered disc is laid over yours when there is one to compare with.
  const same = step === "found" && !view.fresh;
  const over = same
    ? view.records[0].hash
    : (step === "missing" || step === "registering") && view.against
      ? view.against.hash
      : null;

  return (
    <>
      <main>
        <section className="hero">
          <Stage
            sheet={sheet}
            over={over}
            same={same}
            sealed={view.fresh ? sheet.id : 0}
            progress={step === "reading" ? view.progress : null}
          />
          <h1 className="sr">Plexus</h1>
          <nav aria-label="On this page">
            <a href="#discs">Registered discs</a>
            <a href="#reading">How to read one</a>
            <a href="https://github.com/joaodiniscosta/Plexus" target="_blank" rel="noopener noreferrer">
              Source
            </a>
          </nav>
          <Panel
            view={view}
            names={names}
            trial={trial}
            registry={registry}
            network={network}
            onMove={() => moveTo(trial ? "chain" : "trial", true)}
            onText={(value) => {
              const hash = ofText(value);
              set({ text: value, hash });
              setSheet(newSheet("swap", hash));
            }}
            onUseText={() => {
              setSheet(newSheet("write", view.hash));
              look(view.hash, { name: "Your text" }, null, begin());
            }}
            onFile={check}
            onNote={(note) => set({ note })}
            onRegister={register}
            onRetry={retry}
            onRestart={() => restart()}
            onCertificate={show}
          />
        </section>
        <Rack
          rack={rack}
          names={names}
          trial={trial}
          network={network}
          onMove={() => moveTo(trial ? "chain" : "trial", false)}
          onRetry={() => stock(registry)}
          onReset={() => {
            registry.reset();
            stock(registry);
            restart();
          }}
          onCompare={(r) => restart({ against: r, hash: r.hash })}
          onCertificate={(r) => show(r)}
        />
        <Reading bytes={view.hash} />
      </main>
      <footer className="wrap">
        <p>
          Plexus, by João Dinis Costa.{" "}
          {info.address ? (
            <>
              Registry{" "}
              {info.explorer ? (
                <a
                  className="hex"
                  href={`${info.explorer}/address/${info.address}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {info.address}
                </a>
              ) : (
                <span className="hex">{info.address}</span>
              )}{" "}
              on {info.name}.
            </>
          ) : (
            "Running with a practice registry."
          )}
        </p>
        {asksCalm() && (
          <button type="button" className="plain" onClick={() => setCalm(!calm())}>
            {calm() ? "Show all the motion" : "Less motion"}
          </button>
        )}
      </footer>
      {dropping && (
        <div className="dropping" aria-hidden="true">
          <p>Let go to write it</p>
        </div>
      )}
      {certificate && <Certificate what={certificate} onClose={() => setCertificate(null)} />}
    </>
  );
}
