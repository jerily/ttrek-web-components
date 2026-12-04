# Markdown editor

Declare `markdown-editor` in `assetBundles`, call `asset use markdown-editor` in the page handler, and include `page-assets.jinja` in your layout head.

```html
<label for="body">Message</label>
<textarea id="body" name="body" data-markdown-editor></textarea>
```

The editor attaches to the textarea when the page loads. Submit the form to receive Markdown in the named field.

For a dialog created after page load, use `asset resolve markdown-editor` to get its stylesheet URLs and module URL. Load the stylesheets, then initialize the textarea when the dialog opens:

```js
const { setupMarkdownEditor } = await import(moduleUrl);
const cleanup = setupMarkdownEditor(dialog.querySelector("textarea"));
dialog.addEventListener("close", cleanup, { once: true });
```
