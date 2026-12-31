export const dayOf = (ms) =>
  new Date(ms)
    .toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })
    .replaceAll(" ", "\u00a0");
export const momentOf = (ms) =>
  `${dayOf(ms)} at ${new Date(ms).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;

export const issuerOf = (issuer) =>
  issuer === "you" ? "This browser" : issuer === "sample" ? "A sample" : `${issuer.slice(0, 6)}…${issuer.slice(-4)}`;

export function sizeOf(bytes) {
  if (bytes < 1000) return bytes === 1 ? "1 byte" : `${bytes} bytes`;
  const units = ["KB", "MB", "GB"];
  let n = bytes;
  let i = -1;
  while (n >= 1000 && i < 2) {
    n /= 1000;
    i += 1;
  }
  return `${n < 10 ? n.toFixed(1) : Math.round(n)} ${units[i]}`;
}

/** Bytes a note takes on the chain, where the limit is counted. */
export const noteSize = (text) => new TextEncoder().encode(text).length;

const TROUBLE = {
  unreachable: [
    "Can’t reach the registry",
    "This says nothing about your file. Its disc is written, so try again when the connection is back.",
  ],
  missing: [
    "There’s no registry here",
    "The address this copy of Plexus points to is empty on this network. Your file hasn’t been checked.",
  ],
  tampered: [
    "The practice registry was edited",
    "One of its records no longer fits the one before it, so none of them can be trusted. Start it again from the registered discs.",
  ],
  "no-wallet": [
    "You need a wallet to register",
    "Install a browser wallet such as MetaMask, then try again. Checking files never needs one, and neither does the practice registry.",
  ],
  "wrong-network": ["Your wallet is on another network", "Switch it to the network of this registry, then try again."],
  "real-money": ["That isn’t a network for tests", "Plexus only publishes where nothing costs real money."],
  rejected: ["Nothing was registered", "You turned the request down in your wallet."],
  already: ["You registered this file before", "One record per person is enough. Check the file to see it."],
  poor: ["Not enough to pay the network fee", "Add some funds to your wallet, then try again."],
  failed: ["That didn’t go through", "The network turned the request down. Nothing was registered."],
};
export const troubleOf = (error) => TROUBLE[error?.code] || TROUBLE.failed;
