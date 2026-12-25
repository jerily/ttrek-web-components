# Drag and drop

Use the `drag-and-drop` bundle for a sortable list, a grid, or a board whose cards move between lists. Use `setupDropLists` for server-rendered HTML. For a page that keeps its own array of items, call FormKit’s `dragAndDrop({ parent, getValues, setValues })`. Return the items in display order from `getValues`, update the array and render the new order in `setValues`, and call `tearDown(parent)` before removing the list.

Declare `"drag-and-drop"` in the `assetBundles` array of the app or mounted package. A safe handler can pass the versioned URL to its template with the following code.

```tcl
dict set fields drag_module [list S [dict get [asset resolve drag-and-drop] module]]
```

A native Tcl mount can use `::ttrek::web::components::resolve drag-and-drop` and install the component routes with `::ttrek::web::core::install_component_routes $router`.

## Sort a list

Give each item a stable key and place its grip inside it. Use a distinct key for each item in a connected group. Keep links, remove controls, and editable fields outside the grip. Set `touch-action: none` on the grip so touch users can still scroll from the rest of the item.

```html
<ol id="photos" data-module="{{ drag_module }}">
  <li data-drag-key="front"><span data-drag-handle aria-hidden="true">⠿</span> Front view</li>
  <li data-drag-key="side"><span data-drag-handle aria-hidden="true">⠿</span> Side view</li>
</ol>
<input type="hidden" name="photos" value="front,side">
```

In the page’s JavaScript module, apply the new order to both the list and the submitted value.

```js
const photos = document.getElementById("photos");
const { setupDropLists } = await import(photos.dataset.module);
const rows = new Map(Array.from(photos.children, row => [row.dataset.dragKey, row]));
const field = document.querySelector('input[name="photos"]');
const stop = setupDropLists([photos], ({ order }) => {
  for (const key of order) photos.append(rows.get(key));
  field.value = order.join(",");
});
```

A keyboard move control should call the same reorder operation. The files picker pairs the grip with earlier and later buttons. The admin grid uses a focusable grip with arrow keys.

## Move a card between lanes

A transfer form submits a card to its own action with the selected lane as a form field. Load the module once on the editable board page. The form below sends `status=ready`, the card revision, and the CSRF token when the card is dropped in Ready.

```html
<script type="module" src="{{ drag_module }}"></script>
<form method="post" data-transfer-field="status">
  <input type="hidden" name="status">
  <input type="hidden" name="csrf" value="{{ csrf }}">
  <section aria-label="New" data-drop-value="new">
    <article data-drag-key="ticket-42">
      <span data-drag-handle aria-hidden="true">⠿</span>
      <a href="/tickets/ticket-42">Replace display</a>
      <button type="submit" data-drag-submit hidden formaction="/tickets/ticket-42/move"
              name="revision" value="3"></button>
    </article>
  </section>
  <section aria-label="Ready" data-drop-value="ready"></section>
</form>
```

Give empty lanes a minimum height for dropping. Keep the status editable from the ticket page. The form submits once on a completed cross-lane drop. Dropping in the original lane, outside the board, or canceling keeps the current status.

## Callback and styling

`setupDropLists(parents, onDrop)` connects only the supplied parent elements. Direct children with `data-drag-key` participate. Other children can hold empty states or pagination links. The callback receives the source parent in `from`, the destination in `to`, the existing item element in `item`, and the destination’s ordered keys in `order`. The caller applies the change to its data and markup. Call the returned cleanup function when disposing of a dynamic view.

Style `.dnd-source` on the item being dragged, `.dnd-over` on a target item, and `.dnd-zone` on a target list. The bundle also exports FormKit’s `dragAndDrop` and `tearDown` for applications that already manage their own list state.
