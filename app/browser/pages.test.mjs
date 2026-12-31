// Opens the built pages (out/) in Chrome and checks what a customer reads before paying.
// The network is cut: only our own files answer, plus one made-up stellar.toml.
// Run `npm run build` first, with no NEXT_PUBLIC_BASE_PATH. Needs Google Chrome.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { chromium } from "playwright-core";
import { OUT, serve } from "./site.mjs";

// The example studio: the one account its website lists here.
const STUDIO = "GBMC7VDTUMYBK7ZJC2V626KWQOGACYACR6QTGSGI24JK7ZAT6IZNH32U";
const THIEF = "GDWUWVEKNQSMOBHPNDWXUMZXHICDZQ3ICQMDXVWVJ44MBBYW3L6FB56G";
// An invoice of ours on testnet that was paid early: it pays to a contract.
const EARLY =
  "eyJpbnZvaWNlIjp7Im51bWJlciI6IkUtUEMiLCJmcm9tIjoiVGVzdCBzdHVkaW8iLCJ0byI6IlRlc3QgY3VzdG9tZXIiLCJjb25jZXB0IjoiRWFybHkgcGF5bWVudCB0ZXN0IiwidG9rZW4iOiJDRExaRkMzU1lKWURaVDdLNjdWWjc1SFBKVklFVVZOSVhGNDdaRzJGQjJSTVFRVlUySEhHQ1lTQyIsInBheWVlIjoiQ0M1SlE1S0pFTFJQWEQzSlBTNlY0UktSUURBU1pOV1BZNDY3QkNGS1VBRllUQzJKWlFRRENVN0UiLCJkdWUiOjE3OTk3MTE5OTksInBhcnRzIjpbIjEwMDAwMDAwMCJdLCJzZWNyZXQiOiI4OWZhZjEwODIwMDdiOGZiMWEwMmNiZGU4NmMyNjNlZCJ9LCJhZGRyZXNzIjoiQ0FWUEdUNlc3T0JSUjczWlk2RVNHMkhUUlBPWTNMVURRNVU2RFlKQjJHTENUSEtDUFhSWVdUUFoifQ";

let site, browser, base;

before(async () => {
  site = await serve();
  base = site.base;
  browser = await chromium.launch({ channel: "chrome" });
});

after(async () => {
  await browser?.close();
  site?.close();
});

/** A page with the network cut. Errors thrown by our code fail the test. */
async function open(t, path, width = 1280, height = 800) {
  const context = await browser.newContext({ viewport: { width, height } });
  t.after(() => context.close());
  await context.route(/.*/, (route) => {
    const { origin, hostname, pathname } = new URL(route.request().url());
    if (origin === base) return route.continue();
    if (hostname === "eras256.github.io" && pathname === "/.well-known/stellar.toml") {
      return route.fulfill({ headers: { "access-control-allow-origin": "*" }, contentType: "text/plain", body: `ACCOUNTS=["${STUDIO}"]` });
    }
    return route.abort();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  t.after(() => assert.deepEqual(errors, []));
  await page.goto(base + path);
  return page;
}

const button = (page, name) => page.getByRole("button", { name });
const verdict = (page, text) => page.locator("#verdict-title", { hasText: text }).waitFor();
const payIsOff = async (page) => {
  assert.equal(await button(page, "Use a test wallet").isDisabled(), true);
  assert.equal(await button(page, /^Connect/).isDisabled(), true);
};

test("the first screen has a way to try it, on a laptop and on a phone", async (t) => {
  for (const [w, h] of [[1366, 650], [1440, 900], [390, 844], [320, 640]]) {
    const page = await open(t, "/", w, h);
    const link = page.getByRole("link", { name: "Try a test payment" });
    const box = await link.boundingBox();
    assert.ok(box && box.y + box.height <= h, `${w}x${h}: ends at ${box?.y + box?.height}`);
    // It goes to the test, and the bar at the top doesn't cover its title.
    await link.click();
    await page.waitForFunction(() => {
      const title = document.querySelector("#test-title").getBoundingClientRect();
      return title.top >= document.querySelector(".site-nav").getBoundingClientRect().bottom && title.bottom <= innerHeight;
    });
  }
});

test("a perfect forgery: the website lists other accounts, so paying is off", async (t) => {
  const page = await open(t, "/");
  // The link sits inside a closed question, so read where it goes.
  const href = await page.locator('a[href*="/pay/#i="]', { hasText: "Open a forged one" }).getAttribute("href");
  await page.goto("about:blank");
  await page.goto(base + href);
  await verdict(page, "Don't pay. This account isn't one of those on eras256.github.io.");
  await payIsOff(page);
});

test("make an invoice, open it as the customer, then edit it", async (t) => {
  const page = await open(t, "/invoice/");
  await button(page, "Fill in an example").click();
  await button(page, "Make the invoice").click();
  await page.getByRole("link", { name: "Open the payment page" }).click();
  await verdict(page, "First time you pay this business. Did you already know eras256.github.io?");

  const link = page.url();
  const code = link.slice(link.indexOf("#i=") + 3);
  const edited = JSON.parse(Buffer.from(code, "base64url").toString());
  edited.invoice.payee = THIEF;
  // The longest name a link may carry, in one word: the answer must still fit a small phone.
  edited.invoice.from = "W".repeat(80);
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("about:blank");
  await page.goto(`${base}/pay/#i=${Buffer.from(JSON.stringify(edited)).toString("base64url")}`);
  await verdict(page, "Don't pay. This invoice was edited after it was made.");
  await payIsOff(page);
  assert.ok((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);

  // With no website, the call decides. The business reads the code on its own page.
  await page.goto(`${base}/invoice/`);
  await button(page, "Fill in an example").click();
  await page.getByLabel(/website/i).first().fill("");
  await button(page, "Make the invoice").click();
  const code20 = await page.locator(".phone-code-digits").textContent();
  await page.getByRole("link", { name: "Open the payment page" }).click();
  await verdict(page, "First time you pay this business. Call them and ask for this invoice's code before paying.");
  // The customer's page never shows it.
  assert.equal((await page.locator("body").textContent()).includes(code20), false);
  const heard = page.getByLabel(/type the code they read you/);
  await heard.fill(code20.replace(/^./, (d) => String((Number(d) + 1) % 10)));
  await verdict(page, "Don't pay. The code they read you is from another invoice.");
  await payIsOff(page);
  await heard.fill(code20);
  await verdict(page, "The code matches. This is the invoice they made.");
  assert.equal(await button(page, /^Connect/).isDisabled(), false);
});

test("the invoice shows up at once and in view, and pressing again doesn't make another one", async (t) => {
  const page = await open(t, "/invoice/", 390, 780);
  // The test network never answers: the invoice doesn't need it.
  await page.route("https://horizon-testnet.stellar.org/**", () => {});
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("memoless.invoices.v1")).length);
  const make = async (title) => {
    await button(page, "Make the invoice").click();
    await page.waitForFunction((text) => {
      const box = [...document.querySelectorAll("#result-title")].find((e) => e.textContent === text)?.getBoundingClientRect();
      return box && box.top >= document.querySelector(".site-nav").getBoundingClientRect().bottom && box.bottom <= innerHeight;
    }, title);
  };
  await button(page, "Fill in an example").click();
  for (let i = 0; i < 3; i++) await make("Invoice 0001 is ready.");
  assert.equal(await saved(), 1);
  // Another number is another invoice.
  await page.getByLabel("Invoice number").fill("0002");
  await make("Invoice 0002 is ready.");
  assert.equal(await saved(), 2);
});

test("the XML of an invoicing system fills in the form, and the file goes nowhere", async (t) => {
  const page = await open(t, "/invoice/", 390, 844);
  const form = () => page.evaluate(() => ["from", "to", "number", "concept", "amount", "due"].map((id) => document.getElementById(id).value));
  const file = page.locator('input[type="file"]');
  const pick = (name, xml) => file.setInputFiles({ name, mimeType: "text/xml", buffer: Buffer.from(xml) });
  const sample = readFileSync(join(OUT, "sample-cfdi.xml"), "utf8");
  await button(page, "Try a sample").click();
  await page.getByText("It says 1250.00 USD, so the amount is 1250.00 USDC.").waitFor();
  const [due, today] = [(await form())[5], await page.evaluate(() => new Date().toISOString().slice(0, 10))];
  assert.ok(due > today, "a CFDI has no due date, so the form keeps its own");
  assert.deepEqual(await form(), ["ESTUDIO NOPAL", "ACME INC", "A-118", "Brand design, first round; Icon set", "1250.00", due]);

  const sent = [];
  page.on("request", (r) => sent.push(r.url()));
  await file.setInputFiles(join(import.meta.dirname, "ubl-invoice.xml"));
  await page.getByText("It says 1656.25 EUR, so write the amount you agreed on").waitFor();
  assert.deepEqual(await form(), ["Atelier Lierre SRL", "Acme Europe", "2027-014", "Brand design, first round; Icon set", "", "2027-01-27"]);
  // A credit note, a page, a cut file and an older CFDI: the form stays as it was.
  for (const [xml, says] of [
    [sample.replace('TipoDeComprobante="I"', 'TipoDeComprobante="E"'), "That CFDI isn't an invoice."],
    ["<html><body>hello</body></html>", "We can't read that file."],
    [sample.slice(0, -40), "We can't read that file."],
    [sample.replace("sat.gob.mx/cfd/4", "sat.gob.mx/cfd/3"), "We can't read that file."],
  ]) {
    await pick("other.xml", xml);
    await page.getByRole("alert").getByText(says).waitFor();
    assert.equal((await form())[2], "2027-014");
  }
  assert.deepEqual(sent, []);

  // With an account, it's an invoice like any other.
  await pick("mine.xml", sample.replace("ACME INC", "Acme &lt;b&gt;Inc&lt;/b&gt;"));
  await page.getByLabel("Where you get paid").fill(STUDIO);
  await button(page, "Make the invoice").click();
  await page.getByText("Send it to Acme <b>Inc</b>.").waitFor();
  await page.getByRole("link", { name: "Open the payment page" }).click();
  await verdict(page, "First time you pay this business. Call them and ask for this invoice's code before paying.");
  await page.getByText("1250 USDC").first().waitFor();
});

test("only an account, no link: the page asks the business's website", async (t) => {
  const page = await open(t, "/pay/");
  const ask = async (account) => {
    await page.getByLabel("Paste the account").fill(account);
    await button(page, "Check this account").click();
  };
  await ask(STUDIO.slice(0, 40));
  await page.getByText("That account is incomplete").waitFor();
  for (const [account, answer] of [
    [STUDIO, "eras256.github.io lists this account as its own."],
    [THIEF, "eras256.github.io lists other accounts, not this one."],
  ]) {
    await ask(account);
    await page.getByLabel("What is the business's website?").fill("eras256.github.io");
    await button(page, "Ask").click();
    await page.getByText(answer).waitFor();
  }
  // Typing another account takes the old answer away.
  await page.getByLabel("Paste the account").fill("G");
  assert.equal(await page.getByText("lists other accounts").count(), 0);
});

test("a list of invoices gives the same answer as each invoice's own page", async (t) => {
  const page = await open(t, "/pay/", 390, 844);
  const words = { "verdict-stop": "Don't pay", "verdict-new": "Check who it is", "verdict-ok": "Matches" };
  const compare = async (expected, summary) => {
    await page.goto("about:blank");
    await page.goto(`${base}/pay/`);
    await button(page, "Try three examples").click();
    await page.getByText(summary).waitFor();
    // Nothing on the list pays: its only control opens the invoice's own page.
    const rows = page.locator(".batch-list > li");
    assert.equal(await rows.getByRole("button").count(), 0);
    const list = await rows.evaluateAll((all) =>
      all.map((li) => ({ word: li.querySelector(".batch-word").textContent.trim(), why: li.querySelector(".batch-why").textContent, href: li.querySelector("a").href })),
    );
    assert.deepEqual(list.map((r) => r.word), expected);
    for (const { word, why, href } of list) {
      await page.goto("about:blank");
      await page.goto(href);
      await verdict(page, why);
      const tone = await page.locator("section.verdict").getAttribute("class");
      assert.equal(words[tone.split(" ")[1]], word);
      if (word === "Don't pay") await payIsOff(page);
    }
  };
  // The real one, the edited one and the perfect forgery, for someone who never paid this studio.
  await compare(["Check who it is", "Don't pay", "Don't pay"], "3 links: 2 not to pay, 1 to check, 0 that match.");
  // And for someone who already did.
  await page.evaluate((payee) => localStorage.setItem("memoless.paid.v1", JSON.stringify([{ name: "Estudio Nopal", payee }])), STUDIO);
  await compare(["Matches", "Don't pay", "Don't pay"], "3 links: 2 not to pay, 0 to check, 1 that matches.");
});

test("a broken line on the list doesn't hide the others", async (t) => {
  const page = await open(t, "/pay/");
  const forged = await (await open(t, "/")).locator('a[href*="/pay/#i="]', { hasText: "Open a forged one" }).getAttribute("href");
  await page.getByLabel("Paste the links, one per line").fill(`${base}${forged.slice(0, -40)}\n\n${base}${forged}`);
  await button(page, "Check them all").click();
  await page.getByText("2 links: 2 not to pay, 0 to check, 0 that match.").waitFor();
  await page.getByText("Line 1: This link").waitFor();
  await page.getByText("This account isn't one of those on eras256.github.io.").waitFor();
});

test("an invoice paid through a contract can't be paid until the page knows whose contract it is", async (t) => {
  // A contract we made on testnet. The network is cut, so nobody can say what it is.
  const invoice = JSON.parse(Buffer.from(EARLY, "base64url").toString());
  const page = await open(t, `/pay/#i=${EARLY}`);
  await page.getByText("We couldn't check who gets the money on this invoice.").waitFor();
  assert.equal(await page.getByRole("button", { name: /pay|wallet/i }).count(), 0);
  // Edited, it says so without asking anyone.
  invoice.invoice.parts = ["1"];
  await page.goto("about:blank");
  await page.goto(`${base}/pay/#i=${Buffer.from(JSON.stringify(invoice)).toString("base64url")}`);
  await verdict(page, "Don't pay. This invoice was edited after it was made.");
  await payIsOff(page);
});

test("paying early needs the link: no list, and nothing to sign without the network", async (t) => {
  const page = await open(t, "/early/", 320, 700);
  await page.getByText("There is no list of invoices here.").waitFor();
  assert.ok((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
  await page.goto("about:blank");
  await page.goto(`${base}/early/#i=${EARLY}`);
  await page.getByText("there is nothing to sign yet").waitFor();
  assert.equal(await page.getByRole("button", { name: /^Pay/ }).count(), 0);
  // On the form it stays closed, and an ordinary invoice still signs nothing.
  await page.goto(`${base}/invoice/`);
  await page.getByText("This signs nothing and costs nothing.").waitFor();
  assert.equal(await page.getByLabel("Their account").count(), 0);
  await page.getByText("Get paid early by someone you know").click();
  await page.getByLabel("Their account").waitFor();
  assert.equal(await page.getByText("This signs nothing and costs nothing.").count(), 0);
});

test("the account page opens nothing without the network, and says who a link is for", async (t) => {
  const account = "CDHKKYROYRJCGSHQ3JT2PL7IP5OWB6IBNP5W2RTHJCIBLZS4BOJ6CB6W";
  const page = await open(t, "/account/", 320, 700);
  await button(page, "Use a test wallet").click();
  await page.getByRole("alert").getByText("The test network didn't answer.").waitFor();
  assert.equal(await button(page, "Use a test wallet").isDisabled(), false);
  for (const [hash, title, says] of [
    [`#a=${account}`, "Open the account you were sent", "To pay from it, use a wallet of yours"],
    [`#a=${account}&k=${THIEF}`, "Open the account you were sent", "Someone asks you to let them pay from it."],
    // Half a link is no link.
    [`#a=${account.slice(0, -1)}`, "Open your account", "The wallet that opens it owns it."],
  ]) {
    await page.goto("about:blank");
    await page.goto(`${base}/account/${hash}`);
    await page.getByRole("heading", { name: title }).waitFor();
    await page.getByText(says).waitFor();
    assert.ok((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, hash);
  }
});

test("the mainnet page has nothing to pay with", async (t) => {
  const page = await open(t, "/mainnet/");
  assert.equal(await page.getByRole("button", { name: /pay|wallet|collect/i }).count(), 0);
});

test("every page fits a small phone and has its own picture for link previews", async (t) => {
  const pictures = new Set();
  for (const path of ["/", "/invoice/", "/pay/", "/receipt/", "/dashboard/", "/account/", "/mainnet/"]) {
    const page = await open(t, path, 320, 700);
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(extra <= 0, `${path} is ${extra}px too wide`);
    for (const tag of ['meta[property="og:image"]', 'meta[name="twitter:image"]']) {
      const picture = (await page.locator(tag).getAttribute("content")).split("/og/")[1];
      assert.ok(existsSync(join(OUT, "og", picture)), `${path} ${tag}: ${picture}`);
      pictures.add(picture);
    }
  }
  assert.equal(pictures.size, 7);
});
