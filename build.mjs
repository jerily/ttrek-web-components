import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import path from "node:path";
import { access, mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import { rollup } from "rollup";
import commonjs from "@rollup/plugin-commonjs";
import { nodeResolve } from "@rollup/plugin-node-resolve";
import { threeGuard } from "./three-guard.mjs";

const recipes = JSON.parse(await readFile("bundles.json"));
const { version } = JSON.parse(await readFile("package.json"));
const directory = process.argv[2];
if (!directory) throw new Error("Specify an output directory");
await mkdir(directory, { recursive: true });

async function output(name, extension, bytes) {
  const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 16);
  const filename = `${name}.${hash}.${extension}`;
  await writeFile(`${directory}/${filename}`, bytes);
  return filename;
}

// Resolve licenses and icon data from the same workspace as its module imports.
async function dependencyRoot(workspace, dependency) {
  const require = createRequire(path.join(workspace, "package.json"));
  for (const base of require.resolve.paths(dependency)) {
    const candidate = path.join(base, dependency);
    try {
      await access(path.join(candidate, "package.json"));
      return candidate;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  throw new Error(`Missing ${dependency} in ${workspace}`);
}

async function javascript(name, workspace, recipe, banner) {
  const pkg = JSON.parse(await readFile(path.join(workspace, "package.json")));
  const input = path.resolve(workspace, pkg.main);
  if (input !== path.resolve(recipe.entry)) throw new Error(`Entry mismatch for ${pkg.name}`);
  const plugins = [
    nodeResolve({ rootDir: workspace, browser: true, exportConditions: ["production"] }),
    commonjs({ include: "**/clipboard/dist/clipboard.js" })
  ];
  if (name === "three") plugins.push(threeGuard(workspace, await dependencyRoot(workspace, "three")));
  const build = await rollup({
    input,
    plugins,
    onwarn(warning, report) {
      if (warning.code === "UNRESOLVED_IMPORT") throw new Error(warning.message);
      report(warning);
    }
  });
  try {
    const { output: [chunk] } = await build.generate({ format: "es", banner, inlineDynamicImports: name !== "three" });
    return chunk.code;
  } finally {
    await build.close();
  }
}

// Group SVGs by upstream collection so Lambda archives carry only a few files.
const collections = `${directory}/collections`;
const iconUrls = new Map();
await mkdir(collections, { recursive: true });

async function iconCollection(workspace, recipe) {
  const { collection, directories } = recipe;
  const root = await dependencyRoot(workspace, recipe.package);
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
  // URL lookup needs the names, while publication and inline icons need the SVGs.
  const names = Object.fromEntries(Object.keys(icons).map(name => [name, 1]));
  await writeFile(`${collections}/${collection}.${hash}.names.json`, JSON.stringify(names));
  // Untyped custom properties resolve relative URLs against the consuming
  // app's CSS. Resolve each typed URL here, beside the component SVG instead.
  const registrations = [];
  const properties = Object.keys(icons).map(name => {
    const stem = `${collection}--${name.replaceAll("/", "--")}`;
    const property = "--icon-" + stem.replaceAll("--", "-");
    registrations.push(`@property ${property} {syntax:"<url> | none";inherits:true;initial-value:none;}`);
    iconUrls.set(property, `./${stem}.${hash}.svg`);
    return `  ${property}: url("./${stem}.${hash}.svg");`;
  });
  const css = await output(`${collection}-icons`, "css",
    `${registrations.join("\n")}\n:root {\n${properties.join("\n")}\n}\n`);
  return { hash, css };
}

const manifest = { version, bundles: {}, collections: {}, iconIndex: true };
for (const [name, recipe] of Object.entries(recipes)) {
  if (recipe.collection) {
    const { hash, css } = await iconCollection(path.resolve("assets", name), recipe);
    manifest.collections[recipe.collection] = hash;
    manifest.bundles[name] = { css: [css], collections: [recipe.collection] };
  }
}
for (const [name, recipe] of Object.entries(recipes)) {
  if (recipe.collection) continue;
  const workspace = path.resolve("assets", name);
  const notices = [];
  for (const dependency of recipe.licenses) {
    const root = await dependencyRoot(workspace, dependency);
    const license = (await readdir(root)).includes("LICENSE") ? "LICENSE" : "LICENSE.md";
    notices.push(`${dependency}\n${await readFile(path.join(root, license), "utf8")}`);
  }
  const banner = `/*!\n${notices.join("\n")}*/`;
  const module = await output(name, "js", await javascript(name, workspace, recipe, banner));
  const css = [];
  const families = new Set();
  for (const source of recipe.css ?? []) {
    const stylesheet = (await readFile(source, "utf8")).replace(/var\((--icon-[a-z0-9-]+)\)/g, (_, property) => {
      if (!iconUrls.has(property)) throw new Error(`Unknown catalog icon in ${source}: ${property}`);
      const url = iconUrls.get(property);
      families.add(url.split("/").pop().split("--")[0]);
      return `url("${url}")`;
    });
    css.push(await output(name, "css", stylesheet));
  }
  manifest.bundles[name] = { module, css, collections: [...families].sort() };
}
await writeFile(`${directory}/manifest.json.tmp`, JSON.stringify(manifest, null, 2) + "\n");
await rename(`${directory}/manifest.json.tmp`, `${directory}/manifest.json`);
