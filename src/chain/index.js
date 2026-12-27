import { trialRegistry } from "./trial";

const env = import.meta.env;
export const configured = !!(env.VITE_RPC_URL && env.VITE_CHAIN_ID && env.VITE_REGISTRY);

const NETWORKS = {
  11155111: { name: "Sepolia", explorer: "https://sepolia.etherscan.io" },
  84532: { name: "Base Sepolia", explorer: "https://sepolia.basescan.org" },
  31337: { name: "Local chain" },
  1337: { name: "Local chain" },
};

/** The registry this copy of Plexus uses. The network code loads only when there is a network. */
export async function openRegistry() {
  if (!configured) return trialRegistry();
  const { chainRegistry } = await import("./onchain");
  const chainId = Number(env.VITE_CHAIN_ID);
  return chainRegistry({
    rpc: env.VITE_RPC_URL,
    chainId,
    address: env.VITE_REGISTRY,
    ...(NETWORKS[chainId] || { name: `Chain ${chainId}` }),
  });
}
