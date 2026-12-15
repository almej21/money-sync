import test from "node:test";
import assert from "node:assert/strict";
import { createScraper } from "israeli-bank-scrapers";
import { configureMaxIdChallenge } from "./maxIdChallenge.js";

test("current MAX API login is left unchanged", () => {
  const scraper = createScraper({ companyId: "max", startDate: new Date() });
  configureMaxIdChallenge(scraper, "123456789");
  const options = scraper.getLoginOptions({ username: "user", password: "pass" });
  assert.equal(options.preAction, undefined);
  assert.equal(typeof options.submitButtonSelector, "function");
  assert.equal(typeof options.postAction, "function");
});

test("legacy form login retains its ID challenge hook", async () => {
  const calls = [];
  const page = {
    $: async () => ({ isVisible: async () => true }),
    $eval: async () => calls.push("clear"),
    type: async (_selector, value) => calls.push(value),
  };
  const scraper = {
    page,
    getLoginOptions: () => ({
      preAction: async () => { calls.push("original"); return page; },
      postAction: async () => {},
    }),
  };
  configureMaxIdChallenge(scraper, "123456789");
  const options = scraper.getLoginOptions({});
  assert.equal(await options.preAction(), page);
  await options.postAction();
  assert.deepEqual(calls, ["original", "clear", "123456789"]);
});
