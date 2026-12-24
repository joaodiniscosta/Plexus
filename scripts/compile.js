// Compiles the contract into src/chain/registry.json. Run it after changing the contract.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import solc from "solc";

const at = (path) => new URL(`../${path}`, import.meta.url);

export function compile() {
  const input = {
    language: "Solidity",
    sources: { "PlexusRegistry.sol": { content: readFileSync(at("contracts/PlexusRegistry.sol"), "utf8") } },
    settings: {
      optimizer: { enabled: true, runs: 200 },
      evmVersion: "paris", // runs on every current EVM network
      metadata: { bytecodeHash: "none" },
      outputSelection: { "*": { "*": ["abi", "evm.bytecode.object"] } },
    },
  };
  const out = JSON.parse(solc.compile(JSON.stringify(input)));
  const errors = (out.errors || []).filter((e) => e.severity === "error");
  if (errors.length) throw new Error(errors.map((e) => e.formattedMessage).join("\n"));
  const contract = out.contracts["PlexusRegistry.sol"].PlexusRegistry;
  return { abi: contract.abi, bytecode: `0x${contract.evm.bytecode.object}` };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(at("src/chain/registry.json"), `${JSON.stringify(compile(), null, 1)}\n`);
  console.log("Wrote src/chain/registry.json");
}
