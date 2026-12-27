// A practice registry kept in this browser. It is a small chain of its own:
// every record carries the fingerprint of the one before, so a record edited
// by hand in storage breaks every link after it and shows.
import { fromHex, toHex } from "../lib/glass";
import { ofText } from "../lib/fingerprint";
import { RegistryError } from "./errors";

const KEY = "plexus-trial-1";
export const SAMPLE = "The rent is 650 euros a month.";

const link = (prev, r) => toHex(ofText(JSON.stringify([prev, r.hash, r.issuer, r.time, r.note])));

function chainUp(records) {
  let prev = "";
  return records.map((r) => {
    const l = link(prev, r);
    prev = l;
    return { ...r, link: l };
  });
}

function samples() {
  const ago = (days, h, m) => {
    const d = new Date(Date.now() - days * 864e5);
    d.setHours(h, m, 0, 0);
    return +d;
  };
  return chainUp([
    {
      hash: toHex(ofText("Will of Rosa Almeida, final version")),
      issuer: "sample",
      time: ago(212, 11, 20),
      note: "Will, final version",
    },
    {
      hash: toHex(ofText("Bridge inspection, spans 1 to 14, no cracks found")),
      issuer: "sample",
      time: ago(96, 16, 45),
      note: "Bridge inspection",
    },
    {
      hash: toHex(ofText("Field recording, river at dawn, 24 bit")),
      issuer: "sample",
      time: ago(41, 7, 58),
      note: "Field recording, river",
    },
    { hash: toHex(ofText(SAMPLE)), issuer: "sample", time: ago(20, 14, 3), note: "Rental agreement" },
  ]);
}

/** The first record whose link no longer fits, or -1. */
export function firstBreak(records) {
  let prev = "";
  return records.findIndex((r) => {
    const good = r.link === link(prev, r);
    prev = r.link;
    return !good;
  });
}

// Where cookies are blocked, even asking for the storage fails.
const here = () => {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
};

export function trialRegistry(storage = here()) {
  let records = null;
  try {
    records = JSON.parse(storage.getItem(KEY));
  } catch {
    /* storage can be blocked */
  }
  if (!Array.isArray(records) || !records.length) records = samples();
  const save = () => {
    try {
      storage.setItem(KEY, JSON.stringify(records));
    } catch {
      /* it still works until reload */
    }
  };
  const read = (r) => ({
    hash: fromHex(r.hash),
    issuer: r.issuer,
    time: r.time,
    note: r.note,
    block: records.indexOf(r) + 1,
  });
  const check = () => {
    if (firstBreak(records) >= 0) throw new RegistryError("tampered");
  };

  return {
    kind: "trial",
    info: { name: "Practice registry" },
    async find(hash) {
      check();
      return records.filter((r) => r.hash === toHex(hash)).map(read);
    },
    async latest(count) {
      check();
      return records.slice(-count).reverse().map(read);
    },
    async register(hash, note) {
      check();
      const hex = toHex(hash);
      if (records.some((r) => r.hash === hex && r.issuer === "you")) throw new RegistryError("already");
      const r = { hash: hex, issuer: "you", time: Date.now(), note };
      r.link = link(records[records.length - 1].link, r);
      records.push(r);
      save();
      return read(r);
    },
    reset() {
      records = samples();
      save();
    },
  };
}
