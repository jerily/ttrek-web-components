# Highlight source code

Declare `"highlighter"` in the app’s `assetBundles` and call `asset use highlighter` in the page handler. The layout loads the stylesheet and module through `page-assets.jinja`. Wrap one preformatted code block and set its language to `tcl`, `jinja2`, `js`, `json`, `css`, or `bash`.

```html
<ttrek-highlighter language="tcl"><pre><code>{{ script }}</code></pre></ttrek-highlighter>
```

Use normal HTML escaping for the template value. In JavaScript, assign the source to the code element’s `textContent`. Indentation, newlines, and characters such as `<` and `&` are preserved for selection and copying. The component also updates when the code text or language changes. An unrecognized language displays plain text.

To display a Jinja2 template, pass its source as a string in `template_source`. The component highlights the jinja2-tcl 0.2.0 syntax alongside HTML, including expressions inside attributes, conditional attributes, and template tags in inline JavaScript and CSS. The aliases `jinja` and `j2` select the same language.

```html
<ttrek-highlighter language="jinja2"><pre><code>{{ template_source }}</code></pre></ttrek-highlighter>
```

For a dialog that loads assets on demand, use `asset resolve highlighter` (or `::ttrek::web::components::resolve highlighter` in a native handler). Add the returned `css` URLs as stylesheet links and import the `module` URL. Existing elements upgrade in place.

Tcl highlighting recognizes command positions, substitutions, and braced script or expression arguments of common commands such as `proc`, `foreach`, and `if`. A braced argument to an application-defined command is displayed as literal text. JavaScript recognizes regex literals, functions, classes, JSDoc, JSX expressions, and substitutions in tagged templates.

JSON highlighting also handles comments, single-quoted strings, and JSON5 numeric forms. CSS recognizes HTML and SVG selectors, pseudo-classes, pseudo-elements, custom properties, and media features. Bash distinguishes quoted and expanding heredocs and highlights shell commands, parameter expansions, command substitutions, and arithmetic.

The bundled scanners and renderer run locally. The `language` attribute also accepts `tk` for Tcl, `javascript`, `jsx`, `mjs` or `cjs` for JavaScript, `jsonc` or `json5` for JSON, and `sh` or `zsh` for Bash.

To check a grammar change, run `npm test`. Jinja2 follows the grammar in `jerily/vscode-jinja2-highlighter`. The five other languages use vocabulary from Highlight.js revision `12c8113`. With a checkout of that revision, run `node tests/compare-highlighter.mjs /path/to/highlight.js` to compare their token categories against its markup fixtures.
