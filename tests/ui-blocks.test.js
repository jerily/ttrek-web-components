import assert from "node:assert/strict";
import { before, test } from "node:test";
import { JSDOM } from "jsdom";

const { window } = new JSDOM(`<form id="address"><label>Country
  <select name="country" required data-combobox data-no-results="No matching countries">
    <option value="">Choose a country</option><option value="CA">Canada</option>
    <option value="CI">Côte d’Ivoire</option><option value="JP" selected>Japan</option>
    <optgroup disabled><option value="FI">Finland</option></optgroup>
  </select></label></form><select multiple data-combobox></select><select id="plain"></select>
  <div data-accordion><details><summary>First</summary></details><details><summary>Last</summary></details></div>
  <div data-tabs><div data-tab-list><a href="#one">One</a><a href="#two">Two</a></div>
    <section id="one">First</section><section id="two">Second</section></div>
  <details data-dropdown-menu><summary>Actions</summary><div data-menu-items>
    <button>First</button><button disabled>Disabled</button><button>Last</button></div></details>
  <button data-sidebar-toggle aria-controls="side">Navigation</button><aside id="side" data-sidebar>Links</aside>
  <button data-ui-open aria-controls="confirm">Open</button><dialog id="confirm" data-dialog><button data-ui-close>Close</button></dialog>`,
  { url: "https://example.test/#two" });
const { document } = window;
const media = Object.assign(new window.EventTarget(), { matches: false });
window.matchMedia = () => media;
// jsdom supplies the dialog element. Modal focus and native dismissal are browser behaviors.
window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
window.HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new window.Event("close")); };
const key = (node, key) => node.dispatchEvent(new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
let ui;
before(async () => {
  globalThis.document = document;
  ui = await import("../assets/ui-blocks/index.js");
});

test("marked single-selects filter labels and values, commit native events, cancel and reset", async () => {
  const form = document.querySelector("form");
  const select = form.elements.country;
  const input = form.querySelector('[role="combobox"]');
  assert.equal(document.querySelectorAll('[role="combobox"]').length, 1);
  assert.equal(input.labels[0].textContent.trim().startsWith("Country"), true);
  assert.equal(input.value, "Japan");
  const events = [];
  for (const type of ["input", "change"]) select.addEventListener(type, () => events.push(type));
  function search(text) {
    input.value = text;
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
    return Array.from(form.querySelectorAll('[role="option"]'), row => row.textContent);
  }
  assert.deepEqual(search("cote"), ["Côte d’Ivoire"]);
  assert.deepEqual(search("ci"), ["Côte d’Ivoire"]);
  key(input, "Enter");
  assert.deepEqual(events, ["input", "change"]);
  assert.deepEqual([...new window.FormData(form)], [["country", "CI"]]);
  assert.deepEqual(search("fi"), []);
  assert.equal(form.querySelector('[role="status"]').textContent, "No matching countries");
  key(input, "Escape");
  assert.equal(input.value, "Côte d’Ivoire");
  assert.deepEqual(search("can"), ["Canada"]);
  form.querySelector('[role="option"]').click();
  assert.equal(select.value, "CA");
  form.reset();
  await Promise.resolve();
  assert.equal(input.value, "Japan");
  select.value = "";
  select.dispatchEvent(new window.Event("change"));
  assert.equal(input.placeholder, "Choose a country");
  assert.equal(form.checkValidity(), false);
  select.disabled = true;
  await Promise.resolve();
  assert.equal(input.disabled, true);
  assert.equal(form.checkValidity(), true);
  ui.setupCombobox(select)();
  assert.equal(select.hidden, false);
  assert.equal(select.labels.length, 1);
});

test("accordion arrow keys move focus while summaries keep native activation", () => {
  const [first, last] = document.querySelectorAll("[data-accordion] summary");
  first.click();
  key(first, "End");
  assert.equal(document.activeElement, last);
  key(last, "ArrowDown");
  assert.equal(document.activeElement, first);
  assert.equal(first.parentElement.open, true);
});

test("tabs select the deep-linked panel and maintain roving keyboard focus", () => {
  const [one, two] = document.querySelectorAll('[role="tab"]');
  assert.equal(two.getAttribute("aria-selected"), "true");
  key(two, "ArrowRight");
  assert.equal(document.activeElement, one);
  assert.equal(one.tabIndex, 0);
  assert.equal(two.tabIndex, -1);
  assert.equal(document.querySelector("#two").hidden, true);
  two.click();
  assert.equal(document.querySelector("#two").hidden, false);
});

test("dropdown menu skips disabled items and restores focus on Escape", () => {
  const details = document.querySelector("[data-dropdown-menu]");
  const trigger = details.querySelector("summary");
  const items = details.querySelectorAll("button");
  key(trigger, "ArrowUp");
  assert.equal(document.activeElement, items[2]);
  key(items[2], "ArrowUp");
  assert.equal(document.activeElement, items[0]);
  key(items[0], "Escape");
  assert.equal(details.open, false);
  assert.equal(document.activeElement, trigger);
});

test("sidebar retains its desktop rail preference across mobile drawer transitions", () => {
  const sidebar = document.querySelector("#side");
  const toggle = document.querySelector("[data-sidebar-toggle]");
  toggle.click();
  assert.equal(sidebar.hasAttribute("data-collapsed"), true);
  media.matches = true;
  media.dispatchEvent(new window.Event("change"));
  toggle.click();
  const dialog = sidebar.closest("dialog");
  assert.equal(dialog.open, true);
  dialog.querySelector("[data-ui-close]").click();
  assert.equal(toggle.getAttribute("aria-expanded"), "false");
  toggle.click();
  media.matches = false;
  media.dispatchEvent(new window.Event("change"));
  assert.equal(dialog.open, false);
  assert.equal(sidebar.closest("dialog"), null);
  assert.equal(toggle.getAttribute("aria-expanded"), "false");
});

test("dialog triggers target the named modal and dismiss only their own dialog", () => {
  document.querySelector("[data-ui-open]").click();
  const dialog = document.querySelector("#confirm");
  assert.equal(dialog.open, true);
  dialog.querySelector("button").click();
  assert.equal(dialog.open, false);
});

test("toasts render user text literally and dismiss independently", () => {
  const dismiss = ui.showToast("<Saved>", { duration: 0 });
  ui.showToast("Copied", { duration: 0, dismissLabel: "Fermer" });
  assert.deepEqual(Array.from(document.querySelectorAll(".ttrek-toast strong"), title => title.textContent), ["Copied", "<Saved>"]);
  dismiss();
  assert.equal(document.querySelector(".ttrek-toast strong").textContent, "Copied");
  document.querySelector('[aria-label="Fermer"]').click();
  assert.equal(document.querySelectorAll(".ttrek-toast").length, 0);
});

test("expanding pauses the whole stack, including notifications added while reading", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  ui.showToast("First", { duration: 1000 });
  const stack = document.querySelector("body > .ttrek-toasts");
  stack.dispatchEvent(new window.Event("pointerenter"));
  ui.showToast("Second", { duration: 1000 });
  t.mock.timers.tick(5000);
  assert.equal(stack.children.length, 2);

  const close = stack.querySelector("button");
  close.focus();
  stack.dispatchEvent(new window.Event("pointerleave"));
  assert.equal(stack.hasAttribute("data-expanded"), true);
  t.mock.timers.tick(5000);
  assert.equal(stack.children.length, 2);
  close.blur();
  await Promise.resolve();
  assert.equal(stack.hasAttribute("data-expanded"), false);
  t.mock.timers.tick(1001);
  assert.equal(stack.children.length, 0);
});
