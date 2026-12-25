import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";

const { window } = new JSDOM("", { pretendToBeVisual: true });
globalThis.window = window;
for (const name of ["document", "HTMLElement", "Element", "MutationObserver", "AbortController", "requestAnimationFrame"]) {
  globalThis[name] = window[name];
}
const { setupDropLists } = await import("../assets/drag-and-drop/index.js");

test("only a completed drop commits the destination order", () => {
  document.body.innerHTML = `<ol>
    <li data-drag-key="a"><span data-drag-handle>A</span></li>
    <li data-drag-key="b"><span data-drag-handle>B</span></li>
  </ol><ol><li>No cards yet</li></ol>`;
  const [source, empty] = document.querySelectorAll("ol");
  const [first, second] = source.children;
  const moves = [];
  const stop = setupDropLists([source, empty], ({ from, to, item, order }) => {
    moves.push([from === source, to === empty, item.dataset.dragKey, order]);
  });
  const fire = (element, type) => element.dispatchEvent(new window.MouseEvent(type, { bubbles: true, cancelable: true }));
  const start = () => fire(first.firstElementChild, "dragstart");

  // Desktop file drops do not belong to this list.
  assert.equal(fire(empty, "dragover"), true);
  assert.equal(fire(empty, "drop"), true);
  start();
  fire(second, "dragover");
  fire(first, "dragend");
  assert.deepEqual(moves, []);

  start();
  fire(empty.firstElementChild, "dragover");
  fire(document.body, "drop");
  assert.deepEqual(moves, []);

  start();
  fire(second, "dragover");
  fire(second, "drop");
  start();
  fire(empty.firstElementChild, "dragover");
  fire(empty.firstElementChild, "drop");
  assert.deepEqual(moves, [[true, false, "a", ["b", "a"]], [true, true, "a", ["a"]]]);
  stop();
  start();
  fire(empty, "dragover");
  fire(empty, "drop");
  assert.equal(moves.length, 2);
});
