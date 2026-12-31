// The account that refuses forged invoices, used by two people in two browsers, on testnet.
// Run `npm run build` first. It needs Google Chrome and the test network, so it isn't in CI. About a minute.
import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "playwright-core";
import { serve } from "./site.mjs";

const button = (page, name) => page.getByRole("button", { name });
const title = (page, id, text) => page.locator(id, { hasText: text }).waitFor();
const copied = async (page) => {
  await page.bringToFront();
  await button(page, "Copy the link").click();
  return page.evaluate(() => navigator.clipboard.readText());
};

test("the owner approves, the clerk only pays, and the account refuses the forgery each of them signs", async (t) => {
  const site = await serve();
  const browser = await chromium.launch({ channel: "chrome" });
  t.after(async () => {
    await browser.close();
    site.close();
  });
  /** Each one with their own storage, so their own wallet and their own key. */
  const person = async (width) => {
    const context = await browser.newContext({ viewport: { width, height: 844 }, permissions: ["clipboard-read", "clipboard-write"] });
    const page = await context.newPage();
    page.setDefaultTimeout(40_000);
    return page;
  };
  const signAnyway = async (page) => {
    assert.equal(await button(page, /^(Pay|Approve) /).count(), 0);
    await button(page, "Sign it anyway").click();
    await title(page, "#refused-title", "Your account said no. The money didn't move.");
    t.diagnostic(await page.getByRole("link", { name: "See the payment fail on the network" }).getAttribute("href"));
  };
  const [owner, clerk] = [await person(1280), await person(390)];

  await owner.goto(`${site.base}/account/`);
  await button(owner, "Use a test wallet").click();
  await button(owner, "Try a real invoice").click();
  await owner.getByLabel(/^I knew .* before this invoice/).check();
  await button(owner, "Approve Estudio Nopal").click();
  await title(owner, "#verdict-title", "You approved this business.");
  await button(owner, "Try a forged one").click();
  await title(owner, "#verdict-title", "Stop. You approved this business at another account.");
  await signAnyway(owner);

  // The clerk can't pay until the owner lets their key.
  await owner.getByText("Let someone else pay").click();
  await clerk.goto(await copied(owner));
  await button(clerk, "Use a test wallet").click();
  await title(clerk, "#ask-title", "Ask its owner to let you pay");
  assert.equal(await clerk.getByLabel("Paste the invoice link").count(), 0);
  const asks = await copied(clerk);
  await owner.goto("about:blank");
  await owner.goto(asks);
  await button(owner, "Use a test wallet").click();
  await owner.getByRole("region", { name: "Let this person pay?" }).getByRole("button").click();
  await title(owner, "#let-title", "They can pay now");
  await button(clerk, /check again/).click();

  await button(clerk, "Try a real invoice").click();
  await title(clerk, "#verdict-title", "The owner approved this business.");
  await button(clerk, "Pay 10 XLM").click();
  await clerk.getByText("Paid: 10 XLM to Estudio Nopal.").waitFor();
  assert.equal(await button(clerk, /Take it out|Remove|Let them pay/).count(), 0);
  await button(clerk, "Try a forged one").click();
  await title(clerk, "#verdict-title", "Don't pay. This account isn't one of those on eras256.github.io.");
  await signAnyway(clerk);
  await clerk.getByText("It still has 9990 XLM.").waitFor();
});
