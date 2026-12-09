import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { setupResizable } from "../assets/ui-blocks/resizable.js";

function fixture(options = "") {
  const { window } = new JSDOM(`<div data-resizable ${options}>
    <section data-resizable-panel data-initial-size="30" data-min-size="10" aria-label="Files"></section>
    <div data-resize-handle></div>
    <section data-resizable-panel data-initial-size="20" data-min-size="15"></section>
    <div data-resize-handle></div>
    <section data-resizable-panel data-min-size="20"></section>
  </div>`);
  const group = window.document.body.firstElementChild;
  setupResizable(group);
  const handles = [...group.querySelectorAll("[data-resize-handle]")];
  const boundaries = () => handles.map(handle => Number(handle.getAttribute("aria-valuenow")));
  const key = (i, key, shiftKey = false) => handles[i].dispatchEvent(new window.KeyboardEvent("keydown", { key, shiftKey }));
  return { window, group, handles, key, boundaries };
}

test("keyboard resize redistributes past the nearest panel and clamps at both group limits", () => {
  const { group, handles, boundaries, key } = fixture();
  setupResizable(group);
  assert.deepEqual(boundaries(), [30, 50]);
  assert.equal(handles[0].getAttribute("aria-controls"), group.firstElementChild.id);
  assert.equal(handles[0].getAttribute("aria-label"), "Files");
  assert.equal(handles[0].getAttribute("aria-valuemax"), "65");
  assert.equal(handles[1].getAttribute("aria-valuemin"), "25");
  key(0, "ArrowRight", true);
  assert.deepEqual(boundaries(), [40, 55]);
  key(0, "End");
  assert.deepEqual(boundaries(), [65, 80]);
  key(1, "Home");
  assert.deepEqual(boundaries(), [10, 25]);
  key(0, "ArrowLeft");
  assert.deepEqual(boundaries(), [10, 25]);
});

test("arrow keys follow the visible axis in RTL and vertical groups", () => {
  const rtl = fixture('style="direction:rtl"');
  rtl.key(0, "ArrowLeft");
  assert.deepEqual(rtl.boundaries(), [31, 50]);
  const stacked = fixture('data-orientation="vertical"');
  assert.equal(stacked.handles[0].getAttribute("aria-orientation"), "horizontal");
  stacked.key(0, "ArrowRight");
  stacked.key(0, "ArrowUp");
  assert.deepEqual(stacked.boundaries(), [29, 50]);
});

test("pointer resizing uses the drag start, ignores other pointers and releases on cancellation", () => {
  const { window, group, handles, boundaries } = fixture();
  const handle = handles[0];
  const panels = group.querySelectorAll("[data-resizable-panel]");
  panels.forEach((panel, i) => { panel.getBoundingClientRect = () => ({ width: [300, 200, 500][i] }); });
  handle.setPointerCapture = id => assert.equal(id, 1);
  function pointer(type, clientX, pointerId = 1) {
    const event = new window.MouseEvent(type, { clientX, cancelable: true });
    Object.assign(event, { pointerId, isPrimary: pointerId === 1 });
    handle.dispatchEvent(event);
  }
  pointer("pointerdown", 300);
  pointer("pointermove", 800, 2);
  assert.deepEqual(boundaries(), [30, 50]);
  pointer("pointermove", 900);
  assert.deepEqual(boundaries(), [65, 80]);
  pointer("pointermove", 310);
  assert.deepEqual(boundaries(), [31, 50]);
  pointer("pointercancel", 310);
  pointer("pointermove", 350);
  assert.deepEqual(boundaries(), [31, 50]);
});
