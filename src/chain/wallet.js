// A browser wallet, on the network it's asked to be on.
import { BrowserProvider, toBeHex } from "ethers";
import { RegistryError } from "./errors";
import { NETWORKS } from "./networks";

const inner = (e) => e?.info?.error || e?.error || e;
const refused = (e) => inner(e)?.code === 4001 || e?.code === "ACTION_REJECTED";

/** Where the wallet is now. The getNetwork of ethers would give the network before the last change. */
export const chainOf = async (provider) => Number(await provider.send("eth_chainId", []));

/** Asks for an account, moves the wallet to the network, and gives back who will sign. */
export async function signerOn(wallet, chainId) {
  const browser = new BrowserProvider(wallet, "any");
  try {
    await browser.send("eth_requestAccounts", []);
  } catch (e) {
    throw refused(e) ? new RegistryError("rejected", e) : e;
  }
  if ((await chainOf(browser)) !== chainId) {
    const id = toBeHex(chainId).replace(/^0x0+/, "0x");
    try {
      await browser.send("wallet_switchEthereumChain", [{ chainId: id }]);
    } catch (e) {
      const { name, rpc, explorer } = NETWORKS[chainId] || {};
      if (refused(e)) throw new RegistryError("rejected", e);
      // Some wallets only know the networks they've been told about.
      if (!rpc || !(inner(e)?.code === 4902 || /unrecognized|not been added/i.test(inner(e)?.message)))
        throw new RegistryError("wrong-network", e);
      await browser
        .send("wallet_addEthereumChain", [
          {
            chainId: id,
            chainName: name,
            rpcUrls: [rpc],
            blockExplorerUrls: [explorer],
            nativeCurrency: { name: "Test ether", symbol: "ETH", decimals: 18 },
          },
        ])
        .catch((again) => {
          throw new RegistryError(refused(again) ? "rejected" : "wrong-network", again);
        });
    }
    if ((await chainOf(browser)) !== chainId) throw new RegistryError("wrong-network");
  }
  return browser.getSigner();
}
