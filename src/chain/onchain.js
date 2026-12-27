// The registry on a real network. Reading needs no wallet; registering asks one.
import { BrowserProvider, Contract, Interface, JsonRpcProvider, toBeHex } from "ethers";
import { fromHex, toHex } from "../lib/glass";
import { RegistryError } from "./errors";
import artifact from "./registry.json";

const codes = new Interface(artifact.abi);
const isLocal = (url) => ["127.0.0.1", "localhost", "[::1]"].includes(new URL(url).hostname);

function explain(e) {
  if (e instanceof RegistryError) return e;
  const inner = e?.info?.error || e?.error || e;
  if (e?.code === "ACTION_REJECTED" || inner?.code === 4001) return new RegistryError("rejected", e);
  if (e?.code === "INSUFFICIENT_FUNDS") return new RegistryError("poor", e);
  if (e?.code === "CALL_EXCEPTION") {
    const data = e.data || inner?.data?.data || inner?.data;
    let name = e.revert?.name;
    try {
      name ||= codes.parseError(data)?.name;
    } catch {
      /* not one of ours */
    }
    return new RegistryError(name === "AlreadyRegistered" ? "already" : "failed", e);
  }
  return null;
}
/** A read that fails for an unknown reason is a registry we can't reach, never a verdict on the file. */
const guard = (promise, otherwise = "unreachable") =>
  promise.catch((e) => {
    const offline = ["NETWORK_ERROR", "SERVER_ERROR", "TIMEOUT"].includes(e?.code) || e instanceof TypeError;
    throw explain(e) || new RegistryError(offline ? "unreachable" : otherwise, e);
  });

const read = (r) => ({
  hash: fromHex(r.docHash),
  issuer: r.issuer,
  time: Number(r.time) * 1000,
  block: Number(r.blockNumber),
  note: r.note,
});

export function chainRegistry({ rpc, chainId, address, name, explorer, wallet = globalThis.ethereum }) {
  const provider = new JsonRpcProvider(rpc, chainId, { staticNetwork: true, batchMaxCount: 1 });
  const contract = new Contract(address, artifact.abi, provider);
  let checked = null;
  // Without this, an address with nothing on it would look like "never registered".
  const ready = () => {
    checked ||= provider.getCode(address).then((code) => {
      if (code === "0x") throw new RegistryError("missing");
    });
    checked.catch(() => {
      checked = null;
    });
    return checked;
  };

  async function signer() {
    if (!wallet) {
      if (isLocal(rpc)) return provider.getSigner(0); // the open accounts of a development chain
      throw new RegistryError("no-wallet");
    }
    const browser = new BrowserProvider(wallet, "any");
    await browser.send("eth_requestAccounts", []);
    if (Number((await browser.getNetwork()).chainId) !== chainId) {
      try {
        await browser.send("wallet_switchEthereumChain", [{ chainId: toBeHex(chainId).replace(/^0x0+/, "0x") }]);
      } catch (e) {
        if ((e?.info?.error || e?.error || e)?.code === 4001 || e?.code === "ACTION_REJECTED")
          throw new RegistryError("rejected", e);
        throw new RegistryError("wrong-network", e);
      }
    }
    return browser.getSigner();
  }

  return {
    kind: "chain",
    info: { name, address, chainId, explorer },
    find: (hash) =>
      guard(
        ready()
          .then(() => contract.recordsOf(`0x${toHex(hash)}`, 0, 20))
          .then((all) => all.map(read)),
      ),
    latest: (count) =>
      guard(
        ready()
          .then(() => contract.latest(0, count))
          .then((all) => all.map(read)),
      ),
    async register(hash, note, onStep = () => {}) {
      return guard(
        (async () => {
          await ready();
          onStep("confirm");
          const me = await signer();
          const tx = await contract.connect(me).register(`0x${toHex(hash)}`, note);
          onStep("wait");
          const receipt = await tx.wait(1);
          const { timestamp } = await provider.getBlock(receipt.blockNumber);
          return {
            hash,
            issuer: await me.getAddress(),
            time: timestamp * 1000,
            block: receipt.blockNumber,
            note,
            tx: receipt.hash,
          };
        })(),
        "failed",
      );
    },
    destroy: () => provider.destroy(),
  };
}
