// Run with a built catalog or an unpacked ttrek-export/components directory.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const catalog = process.argv[2];
if (!catalog || !process.env.CHROMIUM) throw new Error("Set CHROMIUM and supply the catalog directory");
const { bundles } = JSON.parse(readFileSync(path.join(catalog, "manifest.json")));
const file = bundles.three.module;
const library = readFileSync(path.join(catalog, file));
assert.equal(file, "three." + createHash("sha256").update(library).digest("hex").slice(0, 16) + ".js");

const guide = readFileSync(new URL("../../docs/three.md", import.meta.url), "utf8");
const blocks = [...guide.matchAll(/```(\w+)\n([\s\S]*?)\n```/g)];
const example = lang => blocks.find(([, type]) => type === lang)[2];
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
});
try {
  const page = await browser.newPage({ serviceWorkers: "block", viewport: { width: 900, height: 600 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("worker", worker => errors.push(worker.url()));
  page.on("websocket", socket => errors.push(socket.url()));

  // Start below the fold. Serve only the four declared files, once each.
  const assets = new Map([
    ["/", ["text/html", `<!doctype html><link rel="stylesheet" href="/table.css">
      <script type="module" src="/${file}"></script><script type="module" src="/table.js"></script>
      <main>${example("html")}</main>`]],
    ["/table.css", ["text/css", example("css") + "\nmain { margin-top: 1500px }"]],
    ["/table.js", ["text/javascript", example("js")]],
    ["/" + file, ["text/javascript", library]]
  ]);
  const origin = "https://preview.test";
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    const asset = url.origin === origin && assets.get(url.pathname);
    if (!asset || url.search) {
      errors.push(url.href);
      return route.abort();
    }
    assets.delete(url.pathname);
    const [contentType, body] = asset;
    return route.fulfill({ contentType, body });
  });
  await page.goto(origin);
  assert.equal(assets.size, 0);
  assert.deepEqual(await page.evaluate(() => {
    const api = globalThis.ttrekThree;
    return [Object.isFrozen(api), typeof api.OrbitControls, Object.keys(api).filter(k => k.endsWith("Loader"))];
  }), [true, "function", []]);
  const poster = page.locator("[data-poster]");
  assert.ok(await poster.isVisible());
  await page.context().setOffline(true);
  await page.locator("[data-table-preview]").scrollIntoViewIfNeeded();
  await page.locator("[data-ready] canvas").waitFor({ timeout: 5000 });
  assert.ok(await poster.isHidden());
  const before = await page.locator("canvas").screenshot();
  await page.selectOption('[name="finish"]', "walnut");
  assert.ok(!before.equals(await page.locator("canvas").screenshot()));
  assert.deepEqual(errors, []);
  console.log(file, "rendered and changed finish offline without extra requests");
} finally {
  await browser.close();
}
