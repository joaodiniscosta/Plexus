// Deploys the contract on a real local chain and uses it the way the app does.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { ContractFactory, JsonRpcProvider } from "ethers";
import { afterAll, beforeAll, expect, test } from "vitest";
import { compile } from "../scripts/compile";
import { chainRegistry } from "../src/chain/onchain";
import { firstBreak, SAMPLE, trialRegistry } from "../src/chain/trial";
import { ofText } from "../src/lib/fingerprint";

const artifact = JSON.parse(readFileSync(new URL("../src/chain/registry.json", import.meta.url)));
const PORT = 8600 + (process.pid % 300);
const rpc = `http://127.0.0.1:${PORT}`;
let anvil;
let provider;
let address;

/** A browser wallet, as the page sees it, backed by one account of the chain. */
const walletOf = (index, { refuse = false } = {}) => ({
  async request({ method, params }) {
    const accounts = await provider.send("eth_accounts", []);
    if (method === "eth_requestAccounts" || method === "eth_accounts") return [accounts[index]];
    if (method === "eth_sendTransaction" && refuse) throw Object.assign(new Error("User rejected"), { code: 4001 });
    return provider.send(method, params);
  },
});
const open = (options = {}) => chainRegistry({ rpc, chainId: 31337, address, name: "Test", ...options });

beforeAll(async () => {
  anvil = spawn(process.execPath, ["node_modules/@foundry-rs/anvil/bin.mjs", "--port", String(PORT), "--silent"], {
    stdio: "ignore",
    detached: true,
  });
  provider = new JsonRpcProvider(rpc, 31337, { staticNetwork: true, batchMaxCount: 1 });
  for (let i = 0; ; i++) {
    try {
      await provider.send("eth_chainId", []);
      break;
    } catch (e) {
      if (i > 80) throw e;
      await new Promise((r) => {
        setTimeout(r, 100);
      });
    }
  }
  const contract = await new ContractFactory(artifact.abi, artifact.bytecode, await provider.getSigner(0)).deploy();
  await contract.waitForDeployment();
  address = await contract.getAddress();
}, 30000);
afterAll(() => {
  provider?.destroy();
  if (anvil) process.kill(-anvil.pid);
});

test("the compiled contract in the app matches its source", () => {
  expect(artifact).toEqual(compile());
});

test("a file is unknown, then registered, then found", async () => {
  const registry = open({ wallet: walletOf(1) });
  const hash = ofText("deed");
  expect(await registry.find(hash)).toEqual([]);
  const steps = [];
  const mine = await registry.register(hash, "Deed", (s) => steps.push(s));
  expect(steps).toEqual(["confirm", "wait"]);
  const [found, ...rest] = await registry.find(hash);
  expect(rest).toEqual([]);
  expect(found).toEqual({ hash, issuer: mine.issuer, time: mine.time, block: mine.block, note: "Deed" });
  expect(await registry.find(ofText("deed."))).toEqual([]);
});

test("nobody can take somebody else's place", async () => {
  const hash = ofText("invention");
  const thief = await open({ wallet: walletOf(2) }).register(hash, "Mine!");
  const author = await open({ wallet: walletOf(3) }).register(hash, "");
  const all = await open().find(hash);
  expect(all.map((r) => r.issuer)).toEqual([thief.issuer, author.issuer]);
  await expect(open({ wallet: walletOf(3) }).register(hash, "again")).rejects.toMatchObject({ code: "already" });
});

test("newest first", async () => {
  const registry = open({ wallet: walletOf(4) });
  for (const t of ["a", "b", "c"]) await registry.register(ofText(t), t);
  expect((await registry.latest(3)).map((r) => r.note)).toEqual(["c", "b", "a"]);
  expect((await registry.latest(500)).length).toBeGreaterThan(3);
});

test("limits: empty fingerprints and long notes are refused", async () => {
  const registry = open({ wallet: walletOf(5) });
  await expect(registry.register(Array(32).fill(0), "")).rejects.toMatchObject({ code: "failed" });
  await expect(registry.register(ofText("long"), "x".repeat(121))).rejects.toMatchObject({ code: "failed" });
  await registry.register(ofText("long"), "x".repeat(120));
});

test("trouble is never mistaken for a changed file", async () => {
  const hash = ofText("deed");
  await expect(open({ rpc: "http://127.0.0.1:1" }).find(hash)).rejects.toMatchObject({ code: "unreachable" });
  await expect(open({ address: "0x000000000000000000000000000000000000dEaD" }).find(hash)).rejects.toMatchObject({
    code: "missing",
  });
  await expect(open({ wallet: walletOf(6, { refuse: true }) }).register(hash, "")).rejects.toMatchObject({
    code: "rejected",
  });
  const far = chainRegistry({ rpc: "https://example.invalid", chainId: 1, address, name: "x", wallet: undefined });
  await expect(far.find(hash)).rejects.toMatchObject({ code: "unreachable" });
  far.destroy();
});

test("the practice registry shows when a record was edited by hand", async () => {
  const box = new Map();
  const storage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
  const registry = trialRegistry(storage);
  expect(await registry.find(ofText(SAMPLE))).toHaveLength(1);
  await registry.register(ofText("new"), "New");
  await expect(registry.register(ofText("new"), "New")).rejects.toMatchObject({ code: "already" });
  expect((await trialRegistry(storage).latest(1))[0].note).toBe("New");
  const [key, saved] = [...box][0];
  const records = JSON.parse(saved);
  expect(firstBreak(records)).toBe(-1);
  records[1].time -= 864e5;
  box.set(key, JSON.stringify(records));
  expect(firstBreak(records)).toBe(1);
  await expect(trialRegistry(storage).find(ofText("new"))).rejects.toMatchObject({ code: "tampered" });
});

test("the practice registry works where the browser blocks storage", async () => {
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get() {
      throw new Error("blocked");
    },
  });
  try {
    const registry = trialRegistry();
    expect((await registry.find(ofText(SAMPLE)))[0].note).toBe("Rental agreement");
    await registry.register(ofText("new"), "New");
    expect((await registry.latest(1))[0].note).toBe("New");
  } finally {
    delete globalThis.localStorage;
  }
});
