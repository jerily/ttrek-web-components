# ttrek-web-components

Use `assetBundles` in an app or mounted package's `app.json` to select `product-carousel`, `markdown-editor` or `stripe-js`. In a Tcl page handler, `asset use markdown-editor` adds its stylesheet and module to the page. A form with a labeled `<textarea name="body" data-markdown-editor></textarea>` acquires the editor when the module loads. English controls are supplied by default. Put localized overrides in the form's existing `[data-editor-copy]` element.

Use `asset resolve name` to get a dictionary with a `module` URL and a list of `css` URLs. For a dialog, add the stylesheet links when opening, import the module and call `setupMarkdownEditor(textarea)`. Call the returned cleanup function when closing. Stripe callers import `loadStripe` and await it with their publishable key. Stripe serves the SDK from its own origin.

Native packages call `::ttrek::web::components::resolve name` and register the component route through `::ttrek::web::core::install_component_routes $router`.

## Product carousel

Declare `product-carousel` in `assetBundles`, call `asset use product-carousel` in the product handler, and include `page-assets.jinja` in the layout’s head. Render one image per slide, in display order.

```html
<ttrek-product-carousel aria-label="Product photos" autorotate_interval_ms="7000">
  <img src="/media/front.jpg" data-thumbnail="/media/front-128.webp" data-full="/media/front-1920.webp" alt="Front of the satchel">
  <img src="/media/back.jpg" data-thumbnail="/media/back-128.webp" data-full="/media/back-1920.webp" alt="Back of the satchel">
</ttrek-product-carousel>
```

The carousel starts with horizontal thumbnails, navigation arrows in both views, and icon-only enlarge and pause/play buttons. Set `show_count="true"` to display the photo position. The guide covers every setting, localized label, and image source. [Product carousel guide](docs/product-carousel.md)

Style the element in the consuming app with `--carousel-accent`, `--carousel-dot`, `--carousel-border`, `--carousel-ink`, `--carousel-surface`, `--carousel-radius`, and `--carousel-aspect-ratio`. The same properties apply inside its dialog. Set them on `ttrek-product-carousel dialog` for a distinct lightbox palette.

## Icons

Use the npm collections by their upstream names, for example `lucide/calendar`, `heroicons/24/outline/pencil-square`, or `heroicons/16/solid/check`. A generated handler can resolve an icon with `asset icon lucide/calendar`. After including `icons.jinja`, `{{ icon_url('lucide/calendar') }}` returns the same URL. Use an empty alt attribute for an image next to visible text.

For CSS masks, select the `lucide-icons` or `heroicons` stylesheet in `assetBundles` and call `asset use` with that bundle name. For example, set `background-color: currentColor` and `mask: var(--icon-lucide-calendar) center / contain no-repeat`. Each icon URL is immutable for the collection version. The browser requests SVGs used on the page.

Use the built-in `icons/inline` widget to render the SVG directly in HTML. Collect a slot with `widget collect {icons/inline {name heroicons/24/outline/pencil-square size 20} edit_icon}`, pass that plan to `render -widgets` using the normal render arguments, and place `{{ widget("edit_icon") }}` after including `widgets.jinja`. An optional `label` names a meaningful icon for assistive technology. Icons beside visible text are decorative by default.

## Bundle manuals

Use `chart-js` to plot the same data you render in a table. Declare it in `assetBundles`, pass its module URL from `asset resolve chart-js` to the template, then import it from the page’s own module. The [Chart.js guide](docs/chart-js.md) covers bar, line, area, pie, doughnut, scatter, bubble, radar, polar area and mixed charts.

Use `three` to embed a 3D preview beside a product description or other page content. Declare it in `assetBundles` and call `asset use three` before registering the page module. Read `globalThis.ttrekThree` in that module. One self-contained file provides the Three.js API and OrbitControls without dynamic imports or resource loaders. The [Three.js guide](docs/three.md) shows how to start rendering when a preview comes into view, keep the page scrollable and support full-canvas apps and games.

Display Tcl, Jinja2 with HTML, JavaScript, JSON, CSS, or Bash source with the `highlighter` bundle. [Syntax highlighter guide](docs/highlighter.md)

Use `tree-view` to browse folders and select a file with a pointer or keyboard. [Tree view guide](docs/tree-view.md)

Load `ui-blocks` for buttons, checkboxes, radio groups with Choice Cards, resizable panel groups, a responsive sidebar, drawer, dialog, accordion, tabs, toast, dropdown menu, or searchable select. [UI blocks guide](docs/ui-blocks.md)

Use a scrollable table to display query results and add page links or form buttons beneath it. [Data table guide](docs/data-table.md) · [Pagination guide](docs/pagination.md)

Add `data-combobox` to a single-select when people need to search a long list, such as countries. The field still submits the selected option’s value. [Combobox guide](docs/ui-blocks.md#combobox)

Place a clipboard button beside the record’s own ID on its detail page. Keep references on boards and in lists as text or links. [Clipboard guide](docs/clipboard.md)

Use `date-fns` when a page recalculates a due date or counts the calendar days between two dates as the user edits a form. [date-fns guide](docs/date-fns.md)

Use `drag-and-drop` for sortable selections, dashboard grids, and forms that move cards between lanes. [Drag and drop guide](docs/drag-and-drop.md)

Use the `ufuzzy` bundle to filter a list of names in the browser. [uFuzzy guide](docs/ufuzzy.md)

Open the pages under `docs/` for usage examples. The generator lists each manual and its authored assets through `package_info ttrek-web-components`.

## Building and installing the catalog

Install this package with ttrek to build the catalog for an application or image. CMake uses Node.js and npm on the build host to install the locked dependencies in a temporary workspace and run Rollup. The package installs the resulting bundles, icon collections, and manifest under `share/ttrek-web-components/` in the installation prefix. Apps read these files at runtime. Give each bundle an npm workspace in `assets/<bundle>/package.json` and declare its dependencies there. Register its entry, stylesheets, and usage manual in `bundles.json`. The builder runs Rollup independently for each JavaScript entry using its workspace and the shared lockfile. Standalone app downloads contain their selected prebuilt assets under `ttrek-export/components/`.

### Verifying the Three.js bundle

The Three.js build accepts only the local entry and API list, the pinned core and WebGL modules, and OrbitControls. It rejects dynamic imports before tree shaking and checks the emitted file for imports, extra chunks and resource loading. Run `npm test` to exercise these checks.

From the source checkout, build a catalog and point `CHROMIUM` at a local Chromium-based browser. The browser test has its own dependencies. It serves only the example page, stylesheet, page script and library, then switches offline before rendering the scene.

```sh
npm ci
npm run build -- build/catalog
npm ci --prefix tests/browser
CHROMIUM=/usr/bin/chromium npm test --prefix tests/browser -- "$PWD/build/catalog"
```

For a standalone download, pass the unpacked `ttrek-export/components` directory in place of the catalog directory.

## Browser assets

The installed `app.json` declares the components catalog. Sync the built modules, stylesheets and individual SVGs from `::ttrek::web::components::cdn_files`. Keep source modules and collection JSON private. A small name index for each family lets the host resolve an icon URL without loading the SVGs. Icon references in CSS resolve beside the stylesheet. The host chooses the active catalog location.
