import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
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
    plugins: [nodeResolve({ browser: true, exportConditions: ["production"] })],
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

// Group SVGs by upstream collection so Lambda archives carry only a few files.
const collections = "collections";
const iconUrls = new Map();
await mkdir(collections, { recursive: true });

async function iconCollection(recipe) {
  const { collection, directories } = recipe;
  const root = `node_modules/${recipe.package}`;
  const icons = {};
  for (const [variant, folder] of Object.entries(directories)) {
    for (const file of (await readdir(`${root}/${folder}`)).sort()) {
      if (!file.endsWith(".svg")) continue;
      if (!/^[a-z0-9-]+\.svg$/.test(file)) throw new Error(`Invalid icon name: ${file}`);
      const name = [variant, file.slice(0, -4)].filter(Boolean).join("/");
      icons[name] = await readFile(`${root}/${folder}/${file}`, "utf8");
    }
  }
  if (!Object.keys(icons).length) throw new Error(`Empty icon collection: ${collection}`);
  const data = JSON.stringify({ license: await readFile(`${root}/LICENSE`, "utf8"), icons }) + "\n";
  const hash = createHash("sha256").update(data).digest("hex").slice(0, 16);
  await writeFile(`${collections}/${collection}.${hash}.json`, data);
  const properties = Object.keys(icons).map(name => {
    const stem = `${collection}--${name.replaceAll("/", "--")}`;
    const property = "--icon-" + stem.replaceAll("--", "-");
    iconUrls.set(property, `/_ttrek/components/${stem}.${hash}.svg`);
    return `  ${property}: url("./${stem}.${hash}.svg");`;
  });
  const css = await output(`${collection}-icons`, "css", `:root {\n${properties.join("\n")}\n}\n`);
  return { hash, css };
}

const manifest = { bundles: {}, legacy: {}, collections: {} };
for (const [name, recipe] of Object.entries(recipes)) {
  if (recipe.collection) {
    const { hash, css } = await iconCollection(recipe);
    manifest.collections[recipe.collection] = hash;
    manifest.bundles[name] = { css: [css] };
  }
}
for (const [name, recipe] of Object.entries(recipes)) {
  if (recipe.collection) continue;
  const notices = [];
  for (const dependency of recipe.licenses) {
    notices.push(`${dependency}\n${await readFile(`node_modules/${dependency}/LICENSE`, "utf8")}`);
  }
  const banner = `/*!\n${notices.join("\n")}*/`;
  const module = await output(name, "js", await javascript(recipe.entry, "es", banner));
  const css = [];
  for (const source of recipe.css ?? []) {
    const stylesheet = (await readFile(source, "utf8")).replace(/var\((--icon-[a-z0-9-]+)\)/g, (_, property) => {
      if (!iconUrls.has(property)) throw new Error(`Unknown catalog icon in ${source}: ${property}`);
      return `url("${iconUrls.get(property)}")`;
    });
    css.push(await output(name, "css", stylesheet));
  }
  manifest.bundles[name] = { module, css };
  if (recipe.legacy) {
    const legacy = recipe.legacy;
    manifest.legacy[legacy.file] = await output(`${name}-classic`, "js", await javascript(legacy.entry, "iife", banner, legacy.global));
    manifest.legacy[legacy.css] = css[0];
  }
}
await writeFile(`${directory}/manifest.json.tmp`, JSON.stringify(manifest, null, 2) + "\n");
await rename(`${directory}/manifest.json.tmp`, `${directory}/manifest.json`);
