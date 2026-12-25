# Tree view

Declare `"tree-view"` in the app’s `assetBundles`, call `asset use tree-view` in the page handler and include `page-assets.jinja` in the layout head. Give the tree an accessible name with `aria-label` or `aria-labelledby`.

```html
<ttrek-tree-view aria-label="Project files"></ttrek-tree-view>
<p>Selected file <output id="path"></output></p>
```

In the page module, provide an ordered array of nodes. Each node needs a unique nonempty string `id` and a nonempty string `label`. Use stable IDs such as relative paths. Supply a `children` array for folders and omit it for selectable leaves. Labels display as literal text.

```js
await customElements.whenDefined("ttrek-tree-view");
const tree = document.querySelector("ttrek-tree-view");
const path = document.querySelector("#path");
tree.nodes = [
  { id: "library/", label: "library", children: [
    { id: "library/home.tcl", label: "home.tcl" },
  ] },
  { id: "app.json", label: "app.json" },
];
tree.expandedIds = ["library/"];
tree.selectedId = "app.json";
path.value = tree.selectedId;
tree.addEventListener("tree-select", event => {
  path.value = event.detail.id;
});
```

Activating a leaf fires a bubbling `tree-select` event each time, including on the current selection. The consuming page decides how to load and display the selected item. To show source, use the [highlighter bundle](highlighter.md) and assign the text to the code element’s `textContent`.

When a user opens or closes a folder with the pointer or keyboard, the tree emits a bubbling `tree-toggle` event. Its `detail.id` identifies the folder and `detail.expanded` is a boolean reflecting the new state.

Assign `selectedId` to select a leaf and open its ancestors, or assign `null` to clear the selection. Read or replace the array of open folder IDs through `expandedIds`. Assign a fresh `nodes` array to refresh the tree. Matching IDs retain selection and expansion. Programmatic changes are silent.

## Keyboard navigation

Tab enters the tree at one visible item. Up and Down move through visible items. Right opens a folder or moves to its first child. Left closes a folder or returns to the parent. Home and End go to the first and last visible items. Type the start of a label to find a visible item. Enter or Space toggles a folder or selects a leaf.

## Appearance

Folders and leaves use Lucide icons by default. To provide a decorative image for a node, set its optional `icon` field to a trusted relative or HTTP(S) image URL. A folder override applies in both states. Invalid URLs and failed image loads fall back to the default icon.

The tree inherits text color and font. Set `color-scheme: light dark` on a container that supports both schemes. Override `--tree-accent`, `--tree-muted`, `--tree-selected` and `--tree-hover` to adjust the accent, icons and row backgrounds. Set `--tree-indent` and `--tree-row-height` to change indentation and minimum row height. Coarse pointers get at least 2.75rem per row.
