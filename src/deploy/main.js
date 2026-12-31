// The page that publishes the registry: choose a network and a wallet, connect, publish.
import { formatEther } from "ethers";
import { NETWORKS } from "../chain/networks";
import { troubleOf } from "../lib/words";
import { connect, publish } from "./publish";
import "../style.css";
import "./deploy.css";

const $ = (id) => document.getElementById(id);
const make = (tag, props = {}, ...inside) => {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...inside);
  return el;
};
const link = (href, text, className = "") =>
  make("a", { href, className, target: "_blank", rel: "noopener noreferrer" }, text);
const option = (group, value, text, checked) =>
  make("label", {}, make("input", { type: "radio", name: group, value, checked }), make("span", {}, text));

const go = $("go");
const wallets = new Map();
let account = null;

const OFFERED = [11155111, 560048]; // the ones with a free faucet, the usual one first
OFFERED.forEach((id, i) => $("networks").append(option("network", id, NETWORKS[id].name, i === 0)));

// Wallets introduce themselves (EIP-6963), so having several of them is not a problem.
function meet(name, provider) {
  if (wallets.has(name)) return;
  $("none")?.remove();
  $("wallets").append(option("wallet", name, name, !wallets.size));
  wallets.set(name, provider);
  go.disabled = false;
}
addEventListener("eip6963:announceProvider", ({ detail }) => meet(detail.info.name, detail.provider));
dispatchEvent(new Event("eip6963:requestProvider"));
setTimeout(() => {
  if (!wallets.size && globalThis.ethereum) meet("Browser wallet", globalThis.ethereum);
  if (wallets.size) return;
  go.disabled = true;
  $("wallets").append(
    make("p", { id: "none" }, "No wallet found. Install one such as MetaMask in this browser, then reload."),
  );
}, 600);

const chosen = () => Number(new FormData($("form")).get("network"));
const say = (...what) => $("says").replaceChildren(...what);
const rest = () => {
  go.disabled = false;
  go.textContent = account?.balance
    ? "Publish the contract"
    : account
      ? "Check the balance again"
      : "Connect the wallet";
};

function trouble(error) {
  console.warn(error);
  const [what, text] = {
    rejected: ["Nothing was published", "You turned the request down in your wallet."],
    failed: ["That didn’t go through", "The network turned it down. Nothing was published."],
    "wrong-network": ["Your wallet is on another network", "Switch it to the network above, then try again."],
    poor: troubleOf({ code: "poor" }),
    "real-money": troubleOf({ code: "real-money" }),
  }[error.code] || ["The wallet didn’t answer", "Nothing was published. Unlock it, then try again."];
  say(make("h2", {}, what), make("p", { role: "alert" }, text));
}

function showAccount() {
  const { name, faucet } = NETWORKS[chosen()];
  say(
    make("h2", {}, account.balance ? "Ready to publish" : "It needs test ether"),
    make("p", { className: "hex" }, account.address),
    make("p", {}, `${Number(formatEther(account.balance)).toFixed(4)} test ether on ${name}. `),
    ...(account.balance
      ? []
      : [make("p", {}, "Copy the address above into ", link(faucet, `a ${name} faucet`), ". It’s free.")]),
  );
}

function showDone({ address, tx }) {
  const { name, explorer, rpc } = NETWORKS[chosen()];
  const copy = make("button", { type: "button", className: "key" }, "Copy the address");
  copy.onclick = () =>
    navigator.clipboard.writeText(address).then(
      () => (copy.textContent = "Copied"),
      () => (copy.textContent = "Select it and copy it"),
    );
  $("form").hidden = true;
  say(
    make("h2", {}, `Published on ${name}`),
    make("p", { className: "hex", id: "address" }, address),
    make("p", { className: "acts" }, copy, link(`${explorer}/tx/${tx}`, "See the transaction", "plain")),
    make("p", { className: "fine" }, "The three settings that a copy of Plexus needs to use it:"),
    make("pre", {}, `VITE_RPC_URL=${rpc}\nVITE_CHAIN_ID=${chosen()}\nVITE_REGISTRY=${address}`),
  );
  $("says").querySelector("h2").tabIndex = -1;
  $("says").querySelector("h2").focus();
}

$("form").addEventListener("change", () => {
  account = null;
  say();
  rest();
});
$("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (go.disabled) return;
  go.disabled = true;
  go.textContent = "Confirm it in your wallet";
  try {
    if (account?.balance) {
      showDone(
        await publish(account.signer, chosen(), (step) => {
          if (step === "wait") go.textContent = "Waiting for the network";
        }),
      );
      return;
    }
    account = await connect(wallets.get(new FormData($("form")).get("wallet")), chosen());
    showAccount();
  } catch (error) {
    account = null;
    trouble(error);
  }
  rest();
});
