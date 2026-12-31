// A copy of the app that uses a real local chain, for chain.spec.js: starts the chain, publishes the registry, builds the app and serves it.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { ContractFactory, JsonRpcProvider } from "ethers";
import { build, preview } from "vite";

const rpc = "http://127.0.0.1:8547";
const anvil = spawn(process.execPath, ["node_modules/@foundry-rs/anvil/bin.mjs", "--port", "8547", "--silent"], {
  stdio: "ignore",
});
const stop = () => {
  anvil.kill();
  process.exit();
};
process.on("SIGTERM", stop);
process.on("SIGINT", stop);

const provider = new JsonRpcProvider(rpc, 31337, { staticNetwork: true, batchMaxCount: 1 });
for (let i = 0; i < 100; i++) {
  try {
    await provider.send("eth_chainId", []);
    break;
  } catch {
    await new Promise((r) => {
      setTimeout(r, 100);
    });
  }
}
const { abi, bytecode } = JSON.parse(readFileSync("src/chain/registry.json"));
const contract = await new ContractFactory(abi, bytecode, await provider.getSigner(0)).deploy();
await contract.waitForDeployment();
Object.assign(process.env, {
  VITE_RPC_URL: rpc,
  VITE_CHAIN_ID: "31337",
  VITE_REGISTRY: await contract.getAddress(),
});
provider.destroy();
const outDir = "node_modules/.plexus/chain";
await build({ build: { outDir, emptyOutDir: true }, logLevel: "warn" });
await preview({ build: { outDir }, preview: { port: 4174, strictPort: true } });
