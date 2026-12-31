import { NETWORKS } from "./networks";
import { trialRegistry } from "./trial";

const env = import.meta.env;
const chainId = Number(env.VITE_CHAIN_ID);
const WHERE = "plexus-where";

/** The network this copy of Plexus can use, or null when there is only the practice registry. */
export const network =
  env.VITE_RPC_URL && env.VITE_CHAIN_ID && env.VITE_REGISTRY
    ? { ...(NETWORKS[chainId] || { name: `Chain ${chainId}` }), chainId }
    : null;

/** Everybody starts with the practice registry, which needs no wallet. Whoever chose the network gets it again. */
export function lastPlace() {
  try {
    return network && localStorage.getItem(WHERE) === "chain" ? "chain" : "trial";
  } catch {
    return "trial";
  }
}
export function keepPlace(where) {
  try {
    localStorage.setItem(WHERE, where);
  } catch {
    /* only a convenience */
  }
}

/** The network code loads only when somebody chooses the network. */
export async function openRegistry(where) {
  if (where !== "chain" || !network) return trialRegistry();
  const { chainRegistry } = await import("./onchain");
  return chainRegistry({ ...network, rpc: env.VITE_RPC_URL, address: env.VITE_REGISTRY });
}
