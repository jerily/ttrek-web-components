import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { rollup } from "rollup";
import { checkThreeCode, threeGuard } from "../three-guard.mjs";

const workspace = fileURLToPath(new URL("../assets/three", import.meta.url));
const input = path.join(workspace, "index.js");

// Use the production plugin with an in-memory entry, including failures which
// would disappear if we only checked Rollup's final tree-shaken output.
async function build(code, hooks = {}) {
  const fixture = { name: "fixture", load: id => id === input ? code : null, ...hooks };
  const bundle = await rollup({
    input, external: ["remote"], plugins: [fixture, threeGuard(workspace, workspace)]
  });
  try {
    await bundle.generate({ format: "es" });
  } finally {
    await bundle.close();
  }
}

test("the three build rejects both literal and computed dynamic imports before tree shaking", async () => {
  await assert.rejects(build('function unused() { return import("./api.js"); }'), /Dynamic import/);
  await assert.rejects(build("export const load = url => import(url)"), /Dynamic import/);
  await assert.rejects(build('export * from "remote"'), /Unexpected Three.js dependency/);
});

test("the three build rejects additional outputs and late runtime dependencies", async () => {
  await assert.rejects(build("export const x = 1", {
    buildStart() { this.emitFile({ type: "asset", fileName: "extra.wasm", source: "extra" }); }
  }), /exactly one/);
  await assert.rejects(build("export const x = 1", {
    renderChunk(code) { return code + "\nimport(location.href)"; }
  }), /must not import/);
  await assert.rejects(build("export const load = url => fetch(url)"), /cannot use fetch/);
  await assert.rejects(build("export class Loader {}"), /cannot export Loader/);
});

test("three code checks distinguish executable loading paths from examples in comments or strings", () => {
  checkThreeCode('/* import("extra") */ const example = "fetch(url)";');
  for (const code of [
    'import "extra"', 'export { x } from "extra"', 'new Worker(url)', 'globalThis["fetch"](url)',
    'new XMLHttpRequest()', 'image.src = url', 'image.setAttribute("src", url)',
    'document.createElement("script")', 'importScripts(url)', 'URL.createObjectURL(blob)'
  ]) assert.throws(() => checkThreeCode(code), /Three.js/, code);
});

test("the three guide uses ordered page assets and self-contained JavaScript", () => {
  const guide = readFileSync(new URL("../docs/three.md", import.meta.url), "utf8");
  assert.match(guide, /asset use three\s+asset add table-preview \/table\.js module/);
  assert.doesNotMatch(guide, /data-module|asset resolve three/);
  const examples = [...guide.matchAll(/```js\n([\s\S]*?)\n```/g)];
  assert.match(examples[0][1], /globalThis\.ttrekThree/);
  for (const [, code] of examples) checkThreeCode(code);
});
