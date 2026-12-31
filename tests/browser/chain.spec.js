// The app with a real local chain behind it, and the page that publishes the contract (see network.js).
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.use({ baseURL: "http://localhost:4174/" });
const RPC = "http://127.0.0.1:8547";
const says = (page, words) => expect(page.getByRole("heading", { level: 2, name: words, exact: true })).toBeVisible();
const choose = (page, name, text) =>
  page
    .locator("input[type=file]")
    .first()
    .setInputFiles({ name, mimeType: "text/plain", buffer: Buffer.from(text) });

/** A wallet that introduces itself as extensions do, and signs with an account of the local chain. */
const wallet = ({ rpc, chain, answer }) => {
  const seen = [];
  const provider = {
    async request({ method, params = [] }) {
      seen.push(method);
      if (method === "eth_chainId") return chain;
      if (method === "net_version") return String(Number(chain));
      if (method === "wallet_switchEthereumChain") {
        if (answer === "unknown") throw Object.assign(new Error("Unrecognized chain ID"), { code: 4902 });
        chain = params[0].chainId;
        return null;
      }
      if (method === "wallet_addEthereumChain") {
        chain = params[0].chainId;
        return null;
      }
      if (method === "eth_getBalance" && answer === "poor") return "0x0";
      if (method === "eth_sendTransaction" && answer === "no")
        throw Object.assign(new Error("User rejected"), { code: 4001 });
      if (params[0]?.chainId) params = [{ ...params[0], chainId: undefined }, ...params.slice(1)]; // the local chain has another one
      const response = await fetch(rpc, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: method.replace("eth_requestAccounts", "eth_accounts"),
          params,
        }),
      });
      const { result, error } = await response.json();
      if (error) throw Object.assign(new Error(error.message), error);
      return result;
    },
    on() {},
    removeListener() {},
  };
  globalThis.walletCalls = seen;
  const meet = () =>
    dispatchEvent(
      new CustomEvent("eip6963:announceProvider", {
        detail: Object.freeze({ info: { uuid: "1", name: "Test wallet", icon: "data:,", rdns: "test" }, provider }),
      }),
    );
  addEventListener("eip6963:requestProvider", meet);
  meet();
};

test("a file goes from practice to the network, and is found there again", async ({ page }, { project }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  const lease = `The lease signed on the ${project.name}, ${Date.now()}`;
  await page.addInitScript(() => localStorage.setItem("less-motion", "yes")); // glass.spec.js looks at the motion
  await page.goto("./");
  await expect(page.locator("html")).toHaveAttribute("data-stage", "done", { timeout: 15000 });
  await expect(page.locator(".rack .lead")).toContainText("A practice registry");

  await choose(page, "lease.txt", lease);
  await says(page, "Not registered yet");
  await page.getByRole("button", { name: "Register it on Local chain instead" }).click();
  await says(page, "Not registered yet");
  await expect(page.locator(".rack .lead")).toContainText("the registry on Local chain");
  await expect(page.locator(".panel")).toContainText("Anyone can read it, for ever");
  await page.getByRole("button", { name: "Register this file" }).click();
  await says(page, "Registered");

  await page.reload(); // the choice is remembered
  await expect(page.locator(".rack .lead")).toContainText("the registry on Local chain");
  await choose(page, "lease.txt", lease);
  await says(page, "The same file");
  await page.getByRole("button", { name: "Use the practice registry" }).click();
  await expect(page.locator(".rack .lead")).toContainText("A practice registry");
  await expect(page.locator(".verdict")).toContainText("Same as the rental agreement");
  expect(errors).toEqual([]);
});

const open = async (page, options) => {
  await page.addInitScript(wallet, { rpc: RPC, ...options });
  await page.goto("deploy.html");
};

for (const [chain, answer, what] of [
  ["0xaa36a7", "yes", "a wallet that is already there"],
  ["0x1", "yes", "a wallet that starts on the main network"],
  ["0x1", "unknown", "a wallet that has never heard of the network"],
])
  test(`the contract is published by ${what}`, async ({ page }) => {
    await open(page, { chain, answer });
    await expect(page.getByRole("radio", { name: "Test wallet" })).toBeChecked();
    await page.getByRole("button", { name: "Connect the wallet" }).click();
    await says(page, "Ready to publish");
    await page.getByRole("button", { name: "Publish the contract" }).click();
    await says(page, "Published on Sepolia");
    await expect(page.locator("#address")).toHaveText(/^0x[0-9a-fA-F]{40}$/);
    await expect(page.locator("pre")).toContainText("VITE_CHAIN_ID=11155111");
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
  });

test("a wallet without test ether is sent to a faucet, and nothing is asked of it", async ({ page }) => {
  await open(page, { chain: "0xaa36a7", answer: "poor" });
  await page.getByRole("button", { name: "Connect the wallet" }).click();
  await says(page, "It needs test ether");
  await expect(page.getByRole("link", { name: "a Sepolia faucet" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Check the balance again" })).toBeEnabled();
  expect(await page.evaluate(() => globalThis.walletCalls.includes("eth_sendTransaction"))).toBe(false);
});

test("a person who says no in the wallet can try again", async ({ page }) => {
  await open(page, { chain: "0xaa36a7", answer: "no" });
  await page.getByRole("button", { name: "Connect the wallet" }).click();
  await page.getByRole("button", { name: "Publish the contract" }).click();
  await says(page, "Nothing was published");
  await expect(page.getByRole("button", { name: "Connect the wallet" })).toBeEnabled();
});

test("without a wallet the page says what to do", async ({ page }) => {
  await page.goto("deploy.html");
  await expect(page.locator("#none")).toContainText("No wallet found");
  await expect(page.getByRole("button", { name: "Connect the wallet" })).toBeDisabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
