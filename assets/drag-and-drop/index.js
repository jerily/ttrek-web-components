import { dragAndDrop, dropOrSwap, isDragState, nodes, parents, tearDown, tearDownNode } from "@formkit/drag-and-drop";

export { dragAndDrop, tearDown };

// The upstream drop-or-swap handlers expect an active FormKit gesture. Leave
// unrelated native events (including desktop file uploads) to their owners.
function internalDrops(parent) {
  return {
    setup() {
      const { config } = parents.get(parent);
      for (const name of ["handleNodeDragover", "handleParentDragover", "handleNodeDrop", "handleParentDrop", "handleDragend"]) {
        const handler = config[name];
        config[name] = (data, state) => {
          if (isDragState(state)) handler(data, state);
        };
      }
    }
  };
}

// Each direct child with a data-drag-key represents one value. The caller
// receives the destination order once and owns rendering or submitting it.
export function setupDropLists(elements, onDrop) {
  const lists = Array.from(elements);
  const keys = parent => Array.from(parent.children)
    .filter(node => node.hasAttribute("data-drag-key") && node.id !== "dnd-dragged-node-clone")
    .map(node => node.dataset.dragKey);
  const proposed = new Map();
  let gesture;
  let released;
  for (const parent of lists) {
    dragAndDrop({
      parent, getValues: keys, setValues: (values, list) => proposed.set(list, values),
      config: {
        dragHandle: "[data-drag-handle]",
        draggable: node => node.hasAttribute("data-drag-key"),
        accepts: (_target, source) => lists.includes(source.el),
        plugins: [dropOrSwap(), internalDrops],
        dragPlaceholderClass: "dnd-source", synthDragPlaceholderClass: "dnd-source",
        dropZoneClass: "dnd-over", synthDropZoneClass: "dnd-over",
        dropZoneParentClass: "dnd-zone", synthDropZoneParentClass: "dnd-zone",
        onDragstart({ state }) {
          proposed.clear();
          released = null;
          gesture = new AbortController();
          const options = { capture: true, signal: gesture.signal };
          // Touch pointers may be captured by the source handle after crossing lists.
          const type = state.synthDragging ? "pointerup" : "drop";
          document.addEventListener(type, event => {
            const hit = state.synthDragging ? document.elementFromPoint(event.clientX, event.clientY) : event.target;
            released = lists.find(list => list.contains(hit));
          }, options);
          document.addEventListener("keydown", event => {
            if (event.key === "Escape") gesture.abort();
          }, options);
        },
        onDragend({ parent: target, draggedNode, state }) {
          const order = proposed.get(target.el);
          const completed = gesture && !gesture.signal.aborted && released === target.el && order;
          gesture?.abort();
          gesture = null;
          for (const list of lists) {
            list.classList.remove("dnd-zone");
            for (const child of list.children) child.classList.remove("dnd-over");
          }
          if (!completed) return;
          const from = state.initialParent.el;
          const previous = keys(target.el);
          if (from !== target.el || order.some((key, index) => previous[index] !== key)) {
            onDrop({ from, to: target.el, item: draggedNode.el, order });
          }
        }
      }
    });
  }
  return () => {
    gesture?.abort();
    for (const list of lists) {
      const data = parents.get(list);
      if (!data) continue;
      tearDown(list);
      for (const node of data.enabledNodes) {
        tearDownNode({ parent: { el: list, data }, node });
        nodes.delete(node.el);
      }
      parents.delete(list);
    }
  };
}

// A server-rendered board supplies the destination field and a submit button
// on each card. Native submission carries the card's action and revision.
for (const form of document.querySelectorAll("form[data-transfer-field]")) {
  setupDropLists(form.querySelectorAll("[data-drop-value]"), ({ from, to, item }) => {
    if (from === to) return;
    form.elements.namedItem(form.dataset.transferField).value = to.dataset.dropValue;
    form.requestSubmit(item.querySelector("[data-drag-submit]"));
  });
}
