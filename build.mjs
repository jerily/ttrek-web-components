import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { rollup } from "rollup";
import { nodeResolve } from "@rollup/plugin-node-resolve";

const recipes = JSON.parse(await readFile("bundles.json"));
const { version } = JSON.parse(await readFile("package.json"));
const directory = `releases/${version}`;
await mkdir(directory, { recursive: true });

async function output(name, extension, bytes) {
  const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 16);
  const filename = `${name}.${hash}.${extension}`;
  await writeFile(`${directory}/${filename}`, bytes);
  return filename;
}

async function javascript(input, format, banner, name) {
  const build = await rollup({
    input,
    plugins: [
      nodeResolve({ browser: true, exportConditions: ["production"] }),
      {
        name: "inline-svg",
        async load(id) {
          if (id.endsWith(".svg")) return `export default ${JSON.stringify(await readFile(id, "utf8"))};`;
        }
      }
    ],
    onwarn(warning, report) {
      if (warning.code === "UNRESOLVED_IMPORT") throw new Error(warning.message);
      report(warning);
    }
  });
  try {
    const { output: [chunk] } = await build.generate({ format, name, banner, inlineDynamicImports: true });
    return chunk.code;
  } finally {
    await build.close();
  }
}

const manifest = { bundles: {}, legacy: {} };
for (const [name, recipe] of Object.entries(recipes)) {
  const notices = [];
  for (const dependency of recipe.licenses) {
    notices.push(`${dependency}\n${await readFile(`node_modules/${dependency}/LICENSE`, "utf8")}`);
  }
  const banner = `/*!\n${notices.join("\n")}*/`;
  const module = await output(name, "js", await javascript(recipe.entry, "es", banner));
  const css = [];
  for (const source of recipe.css ?? []) css.push(await output(name, "css", await readFile(source)));
  manifest.bundles[name] = { module, css };
  if (recipe.legacy) {
    const legacy = recipe.legacy;
    manifest.legacy[legacy.file] = await output(`${name}-classic`, "js", await javascript(legacy.entry, "iife", banner, legacy.global));
    manifest.legacy[legacy.css] = css[0];
  }
}
await writeFile(`${directory}/manifest.json.tmp`, JSON.stringify(manifest, null, 2) + "\n");
await rename(`${directory}/manifest.json.tmp`, `${directory}/manifest.json`);
