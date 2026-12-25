import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";

const { window } = new JSDOM('<ttrek-tree-view aria-label="Files"></ttrek-tree-view>', { url: "https://app.test/" });
const { document } = window;
for (const name of ["customElements", "HTMLElement", "CustomEvent"]) globalThis[name] = window[name];
const nodes = [
  { id: "lib", label: "Library", children: [
    { id: "lib/js", label: "JS", children: [{ id: "lib/js/app", label: "app.js" }] },
    { id: "lib/app", label: "app.tcl" },
  ] },
  { id: "app", label: "app.json" },
  { id: "assets", label: "Assets", children: [{ id: "assets/logo", label: "logo.svg" }] },
];

const tree = document.querySelector("ttrek-tree-view");
tree.nodes = nodes;
tree.selectedId = "lib/js/app";
await import("../assets/tree-view/index.js");

function fixture() {
  const tree = document.createElement("ttrek-tree-view");
  document.body.replaceChildren(tree);
  tree.nodes = nodes;
  const events = [];
  tree.addEventListener("tree-select", event => events.push(event.detail.id));
  const item = id => tree.querySelector('[data-id="' + id + '"]');
  const key = key => document.activeElement.dispatchEvent(new window.KeyboardEvent("keydown", {
    bubbles: true, cancelable: true, key,
  }));
  const tabStop = () => {
    const stops = tree.querySelectorAll('[tabindex="0"]');
    assert.equal(stops.length, 1);
    assert.ok(!stops[0].closest("[hidden]"));
    return stops[0];
  };
  return { tree, item, events, key, tabStop };
}

test("upgrading reveals the selected leaf without taking focus", () => {
  assert.equal(tree.getAttribute("role"), "tree");
  assert.equal(tree.getAttribute("aria-label"), "Files");
  assert.equal(tree.selectedId, "lib/js/app");
  assert.deepEqual(tree.expandedIds, ["lib", "lib/js"]);
  assert.equal(tree.querySelector('[aria-selected="true"]').tabIndex, 0);
  assert.equal(document.activeElement, document.body);
});

test("arrows navigate visible nodes, while activation selects a leaf or toggles a branch", () => {
  const { tree, item, events, key, tabStop } = fixture();
  tabStop().focus();
  assert.equal(document.activeElement, item("lib"));
  key("ArrowDown");
  assert.equal(document.activeElement, item("app"));
  key("ArrowUp");
  key("ArrowRight");
  assert.equal(document.activeElement, item("lib"));
  assert.deepEqual(tree.expandedIds, ["lib"]);
  key("ArrowRight");
  assert.equal(document.activeElement, item("lib/js"));
  key("Enter");
  key("ArrowDown");
  assert.equal(document.activeElement, item("lib/js/app"));
  assert.equal(tree.selectedId, null);
  key(" ");
  key("ArrowLeft");
  key("ArrowLeft");
  assert.equal(document.activeElement, item("lib/js"));
  assert.equal(item("lib/js").getAttribute("aria-expanded"), "false");
  assert.equal(tree.selectedId, "lib/js/app");
  key("End");
  assert.equal(document.activeElement, item("assets"));
  key("Home");
  assert.equal(document.activeElement, item("lib"));
  assert.deepEqual(events, ["lib/js/app"]);
  assert.equal(tabStop(), document.activeElement);
});

test("type ahead searches visible labels, cycles and wraps", () => {
  const { key, item, events, tabStop } = fixture();
  tabStop().focus();
  key("a");
  assert.equal(document.activeElement, item("app"));
  key("a");
  assert.equal(document.activeElement, item("assets"));
  key("p");
  assert.equal(document.activeElement, item("app"));
  assert.deepEqual(events, []);
});

test("folder toggles bubble only when users change the open state", t => {
  const { tree, item, events, key } = fixture();
  const toggles = [];
  const record = event => toggles.push(event.detail);
  document.body.addEventListener("tree-toggle", record);
  t.after(() => document.body.removeEventListener("tree-toggle", record));
  tree.selectedId = "lib/app";
  tree.expandedIds = [];
  tree.nodes = nodes;
  assert.deepEqual(toggles, []);
  item("lib").firstElementChild.click();
  key("ArrowRight");
  key("ArrowRight");
  key("ArrowLeft");
  key("ArrowLeft");
  key("Enter");
  key(" ");
  assert.deepEqual(toggles, [
    { id: "lib", expanded: true },
    { id: "lib/js", expanded: true },
    { id: "lib/js", expanded: false },
    { id: "lib", expanded: false },
    { id: "lib", expanded: true },
  ]);
  assert.deepEqual(events, []);
});

test("custom icons are decorative images with a fallback on invalid URLs or failed loads", () => {
  const { tree, item, events } = fixture();
  tree.nodes = [
    { id: "dir", label: "Folder", icon: "/folder.svg", children: [
      { id: "file", label: "File", icon: "https://cdn.test/file.svg" },
    ] },
    { id: "other", label: "Other", icon: "javascript:alert(1)" },
    { id: "empty", label: "Default" },
  ];
  assert.equal(tree.querySelectorAll("img").length, 2);
  const folder = item("dir").querySelector("img");
  assert.equal(folder.src, "https://app.test/folder.svg");
  assert.equal(folder.getAttribute("alt"), "");
  folder.click();
  const file = item("file").querySelector("img");
  assert.equal(file.src, "https://cdn.test/file.svg");
  file.click();
  assert.deepEqual(events, ["file"]);
  file.dispatchEvent(new window.Event("error"));
  assert.equal(item("file").querySelector("img"), null);
});

test("clicks bubble one leaf event per activation, including after reconnect", () => {
  const { tree, item, events } = fixture();
  const outer = [];
  document.body.addEventListener("tree-select", event => outer.push(event.detail.id), { once: true });
  item("lib").firstElementChild.click();
  item("lib/app").querySelector("span span").click();
  assert.equal(tree.selectedId, "lib/app");
  assert.equal(item("lib/app").getAttribute("aria-selected"), "true");
  assert.equal(document.activeElement, item("lib/app"));
  tree.remove();
  document.body.append(tree);
  item("lib/app").click();
  item("app").click();
  assert.equal(item("lib/app").getAttribute("aria-selected"), "false");
  assert.deepEqual(events, ["lib/app", "lib/app", "app"]);
  assert.deepEqual(outer, ["lib/app"]);
});

test("refresh preserves matching state and leaves one visible tab stop", () => {
  const { tree, item, events, tabStop } = fixture();
  tree.expandedIds = ["assets", "missing"];
  tree.selectedId = "lib/js/app";
  assert.deepEqual(tree.expandedIds, ["lib", "lib/js", "assets"]);
  tabStop().focus();
  tree.nodes = nodes.slice(0, 2);
  assert.deepEqual(tree.expandedIds, ["lib", "lib/js"]);
  assert.equal(tree.selectedId, "lib/js/app");
  assert.equal(document.activeElement, item("lib/js/app"));
  tree.expandedIds = [];
  assert.equal(tabStop(), item("lib"));
  assert.equal(document.activeElement, item("lib"));
  tree.nodes = [nodes[1]];
  assert.equal(tree.selectedId, null);
  assert.equal(tabStop(), item("app"));
  tree.selectedId = "app";
  tree.selectedId = null;
  assert.equal(tree.querySelector('[aria-selected="true"]'), null);
  tree.nodes = [];
  assert.equal(tree.childElementCount, 0);
  assert.deepEqual(events, []);
});

test("labels and IDs remain literal, and invalid input leaves the last tree intact", () => {
  const { tree, events } = fixture();
  const id = 'a"] > img';
  const label = "<img src=x> 雪 & files";
  tree.nodes = [{ id, label }];
  const row = tree.firstElementChild;
  assert.equal(row.textContent, label);
  assert.equal(row.getAttribute("aria-label"), label);
  assert.equal(row.querySelector("img"), null);
  assert.throws(() => { tree.nodes = [...nodes, { id: "lib/app", label: "Duplicate" }]; }, TypeError);
  assert.throws(() => { tree.nodes = [{ id, label, children: true }]; }, TypeError);
  assert.equal(tree.firstElementChild, row);
  row.click();
  assert.deepEqual(events, [id]);
});
