# ttrek-web-components

Use `assetBundles` in an app or mounted package's `app.json` to select `markdown-editor` or `stripe-js`. In a Tcl page handler, `asset use markdown-editor` adds its stylesheet and module to the page. A form with a labeled `<textarea name="body" data-markdown-editor></textarea>` acquires the editor when the module loads. English controls are supplied by default. Put localized overrides in the form's existing `[data-editor-copy]` element.

Use `asset resolve name` to get a dictionary with a `module` URL and a list of `css` URLs. For a dialog, add the stylesheet links when opening, import the module and call `setupMarkdownEditor(textarea)`. Call the returned cleanup function when closing. Stripe callers import `loadStripe` and await it with their publishable key. Stripe serves the SDK from its own origin.

Native packages call `::ttrek::web::components::resolve name` and register the component route through `::ttrek::web::core::install_component_routes $router`. Legacy editor requests can use `::ttrek::web::components::legacy filename`. Its body is a byte array.

## Building a release

Use `npm ci`, `npm test` and `npm run build` from this directory. Add dependencies with npm and describe each independent entry and its ordered stylesheets in `bundles.json`. License texts from the listed npm packages are included in each JavaScript output. Ship the generated files under `releases/<version>/` with the Tcl package. Node is needed only for development. Keep previously released directories intact and bump the package version for changes to published bundles. Hosts select the release recorded in the app's dependency pin with `::ttrek::web::components::with_version`.
