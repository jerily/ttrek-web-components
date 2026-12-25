# Data table

Use `data_table` to show records with the same fields, such as a query result or an order history. Declare `"ui-blocks"` in `assetBundles`, call `asset use ui-blocks` in your handler, and include `page-assets.jinja` in the layout head. The table uses native HTML and the bundle stylesheet.

## Render a result page

Place a native table directly inside a `data-table` wrapper. Give the table a caption and use a column header for each projected field. The wrapper scrolls horizontally when the columns exceed the available width. Give it a name and a tab stop so keyboard users can focus it and scroll with the arrow keys.

```html
<div data-table role="region" aria-labelledby="stock-caption" tabindex="0">
  <table>
    <caption id="stock-caption">Warehouse stock</caption>
    <thead>
      <tr><th scope="col">Item</th><th scope="col">Quantity</th></tr>
    </thead>
    <tbody>
      <tr><td>Linen apron</td><td>12</td></tr>
      <tr><td>Tea towel</td><td>0</td></tr>
    </tbody>
  </table>
</div>
```

For dynamic results, iterate over the ordered column list for both the headers and each row's cells. Render values as escaped text. A `tpersist` row omits keys for SQL NULL, so check whether the key exists before reading it. Render a missing value as `<em>NULL</em>` and preserve an empty string as an empty cell.

## Show an empty result

Keep the caption and headers. Put a message in a single cell spanning the displayed columns.

```html
<tbody>
  <tr><td colspan="2" data-table-empty>No matching items.</td></tr>
</tbody>
```

To page through a larger result, render the navigation immediately after the scrollable wrapper so it stays visible while scrolling sideways. The caller supplies the rows for the selected page and their order. [Pagination](pagination.md)
