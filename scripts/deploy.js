// Deploys the registry and points the app at it.
//   npm run deploy                                  to the local chain (npm run chain)
//   RPC_URL=... PRIVATE_KEY=... npm run deploy      to any other network
import { readFileSync, writeFileSync } from "node:fs";
import { ContractFactory, JsonRpcProvider, Wallet, formatEther } from "ethers";

const { abi, bytecode } = JSON.parse(readFileSync(new URL("../src/chain/registry.json", import.meta.url)));
const rpc = process.env.RPC_URL || "http://127.0.0.1:8545";
const provider = new JsonRpcProvider(rpc);
const { chainId } = await provider.getNetwork();
const signer = process.env.PRIVATE_KEY ? new Wallet(process.env.PRIVATE_KEY, provider) : await provider.getSigner(0);
const from = await signer.getAddress();
console.log(`Deploying from ${from} on chain ${chainId}, balance ${formatEther(await provider.getBalance(from))}`);

const contract = await new ContractFactory(abi, bytecode, signer).deploy();
await contract.waitForDeployment();
const address = await contract.getAddress();
console.log(`Registry deployed at ${address}`);

const settings = `VITE_RPC_URL=${rpc}\nVITE_CHAIN_ID=${chainId}\nVITE_REGISTRY=${address}\n`;
if (process.env.PRIVATE_KEY) console.log(`\nSettings for the app:\n${settings}`);
else {
  writeFileSync(new URL("../.env.local", import.meta.url), settings);
  console.log("Wrote .env.local. Start the app with: npm run dev");
}
provider.destroy();
