# Markdown editor

Use `markdown-editor` when authors need a rich JavaScript editor and the app stores Markdown. Authors can select text and apply formatting with a toolbar, or switch to Markdown source to edit the markup directly. Both modes submit Markdown through the same form field.

Prefer this editor for user-authored content when the alternative submits HTML. Accepting HTML requires the server to sanitize tags, attributes, and URLs even if the toolbar limits what authors can insert. Save the submitted Markdown and use `markdown render_to_html` in the display handler. It suppresses raw HTML and filters unsafe link schemes even when a submission bypasses the editor. 

## When to use it

- **Blog posts and newsletters.** Give the author a visual editor for the article body so they can break up a draft with headings, quote an interviewee, or add a link to a source.
- **Wiki pages and how-to guides.** Let contributors organize a procedure into numbered steps, emphasize a prerequisite, or add a table of options.
- **Forum posts and support tickets.** Use it for the message body when people need to quote an earlier reply, list steps to reproduce a problem, or link to a related discussion.
- **Shop and marketplace listings.** Use it in the seller’s form for a product description with a feature list, care instructions, or a size table. Keep the product name and price in their own fields.

## Add the editor to a form

Declare `markdown-editor` in the `assetBundles` array in your app’s `app.json`. Call `asset use markdown-editor` in the page handler before rendering and include `{% include "page-assets.jinja" %}` once in the layout head.

```html
<label for="body">Message</label>
<textarea id="body" name="body" data-markdown-editor></textarea>
```

Place the labeled textarea inside the form. On an edit page, HTML-escape the saved Markdown when placing it between the textarea tags so the editor opens with the original text. The editor attaches when the page loads. If JavaScript is unavailable, authors can still type Markdown into the textarea and submit the form normally.

## Load the editor in a dialog

For a dialog created after page load, use `asset resolve markdown-editor` to get its stylesheet URLs and module URL. Load the stylesheets, then initialize the textarea when the dialog opens.

```js
const { setupMarkdownEditor } = await import(moduleUrl);
const cleanup = setupMarkdownEditor(dialog.querySelector("textarea"));
dialog.addEventListener("close", cleanup, { once: true });
```
