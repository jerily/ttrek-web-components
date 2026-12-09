# Pagination

Use `pagination` to move through a result set one page at a time. Declare `"ui-blocks"` in `assetBundles`, call `asset use ui-blocks` in your handler, and include `page-assets.jinja` in the layout head. Mark a native navigation landmark with `data-pagination` and give it an accessible name.

## Link to a page

Supply a URL for each available destination and retain the current filters and sort order in those URLs. For known totals, mark the current page with `aria-current="page"`. Page numbers can be direct children of the navigation or entries in a list.

```html
<nav data-pagination aria-label="Order pages">
  <ul>
    <li><a href="?page=1" rel="prev">Previous</a></li>
    <li><a href="?page=1" aria-label="Page 1">1</a></li>
    <li><a href="?page=2" aria-current="page" aria-label="Page 2">2</a></li>
    <li><a href="?page=3" aria-label="Page 3">3</a></li>
    <li><span aria-hidden="true">…</span></li>
    <li><a href="?page=12" aria-label="Page 12">12</a></li>
    <li><a href="?page=3" rel="next">Next</a></li>
  </ul>
</nav>
```

At a boundary, omit the unavailable destination or render its label without a link. Keyboard users can move between available links with Tab and open them with Enter.

## Page through a submitted query

When the total is unknown, Previous and Next are enough. Put the navigation inside the existing query form, or associate each button with the form using its `form` attribute. The activated button submits its page number with the other form controls. On the first page, disable Previous. Disable Next when the server reports the end of the results.

```html
<nav data-pagination aria-label="Query result pages">
  <button type="submit" form="query" name="page" value="1" disabled>Previous</button>
  <span>Page 1</span>
  <button type="submit" form="query" name="page" value="2">Next</button>
</nav>
```

Use a stable sort order across page requests and reset to page one when the query or filters change. Preserve the submitted query in the request body when using POST. For an example result layout, see the [data table guide](data-table.md).
