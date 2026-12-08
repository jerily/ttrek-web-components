# Copy a visible ID

Show a clipboard icon beside an identifier someone may need to paste into a support request, billing lookup, or ticket search. Keep the complete reference visible so it can also be read over the phone. Use the same stored value that the receiving lookup accepts, including its prefix and hyphens. Keep decorative labels such as the leading `#` outside the element.

Declare `"clipboard"` in the owning app or package’s `assetBundles`. Call `asset use clipboard` in the page handler when the layout includes `page-assets.jinja`. Wrap the displayed reference in the template.

```html
<span>Billing account #<ttrek-copy-id>{{ support_id }}</ttrek-copy-id></span>
```

The module adds a keyboard-accessible clipboard button and announces feedback. The button uses the browser clipboard API when available. If access fails, clipboard.js selects the visible identifier and attempts a copy, leaving the selection ready for the system copy command. Without JavaScript, the reference remains selectable text. Place the element outside links and drag handles. Keep account references on pages where the viewer already has access to the record.

For layouts that load modules explicitly, pass the `module` URL from `asset resolve clipboard` and load it with a module script. Native Tcl handlers can obtain the same URL with `::ttrek::web::components::resolve clipboard`. Set `data-label`, `data-copied`, and `data-selected` to supply localized button and status text. Applications with custom controls can import the named `ClipboardJS` export from the same URL. [clipboard.js documentation](https://clipboardjs.com/)
