// Publishes the registry from a browser wallet, so that no private key is ever typed anywhere.
import { ContractFactory } from "ethers";
import { RegistryError } from "../chain/errors";
import { NETWORKS } from "../chain/networks";
import artifact from "../chain/registry.json";
import { chainOf, signerOn } from "../chain/wallet";

export async function connect(wallet, chainId) {
  if (!NETWORKS[chainId]) throw new RegistryError("real-money");
  const signer = await signerOn(wallet, chainId);
  const address = await signer.getAddress();
  return { signer, address, balance: await signer.provider.getBalance(address) };
}

export async function publish(signer, chainId, onStep = () => {}) {
  if (!NETWORKS[chainId]) throw new RegistryError("real-money");
  // The wallet may have been moved since it was connected.
  if ((await chainOf(signer.provider)) !== chainId) throw new RegistryError("wrong-network");
  onStep("confirm");
  try {
    const { data } = await new ContractFactory(artifact.abi, artifact.bytecode).getDeployTransaction();
    const sent = await signer.sendTransaction({ data, chainId });
    onStep("wait");
    const { contractAddress, hash } = await sent.wait(1);
    if ((await signer.provider.getCode(contractAddress)) === "0x") throw new RegistryError("failed");
    return { address: contractAddress, tx: hash };
  } catch (e) {
    if (e instanceof RegistryError) throw e;
    if (e?.code === "ACTION_REJECTED" || e?.info?.error?.code === 4001) throw new RegistryError("rejected", e);
    throw new RegistryError(e?.code === "INSUFFICIENT_FUNDS" ? "poor" : "failed", e);
  }
}
