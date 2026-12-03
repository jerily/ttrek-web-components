# ttrek-web-components

Use `assetBundles` in an app or mounted package's `app.json` to select `product-carousel`, `markdown-editor` or `stripe-js`. In a Tcl page handler, `asset use markdown-editor` adds its stylesheet and module to the page. A form with a labeled `<textarea name="body" data-markdown-editor></textarea>` acquires the editor when the module loads. English controls are supplied by default. Put localized overrides in the form's existing `[data-editor-copy]` element.

Use `asset resolve name` to get a dictionary with a `module` URL and a list of `css` URLs. For a dialog, add the stylesheet links when opening, import the module and call `setupMarkdownEditor(textarea)`. Call the returned cleanup function when closing. Stripe callers import `loadStripe` and await it with their publishable key. Stripe serves the SDK from its own origin.

Native packages call `::ttrek::web::components::resolve name` and register the component route through `::ttrek::web::core::install_component_routes $router`. Legacy editor requests can use `::ttrek::web::components::legacy filename`. Its body is a byte array.

## Product carousel

Declare `product-carousel` in `assetBundles`, call `asset use product-carousel` in the product handler, and include `page-assets.jinja` in the layout’s head. Render one image per slide, in display order.

```html
<ttrek-product-carousel aria-label="Product photos" autorotate_interval_ms="7000">
  <img src="/media/front.jpg" data-thumbnail="/media/front-128.webp" data-full="/media/front-1920.webp" alt="Front of the satchel">
  <img src="/media/back.jpg" data-thumbnail="/media/back-128.webp" data-full="/media/back-1920.webp" alt="Back of the satchel">
</ttrek-product-carousel>
```

`show_thumbnails`, `show_dots`, `enable_swipe`, `enable_autorotate`, and `enable_lightbox` default to `true`. Set an attribute to `"false"` or assign the corresponding boolean property to disable it. Dots and horizontal touch or pen swipes select photos in both the gallery and the lightbox. Manual selection pauses the slideshow. The default rotation interval is 5000 ms. Use ordinary `srcset` and `sizes` for available sizes, or `data-srcset` for renditions that may still be processing. The element uses the original as a fallback and loads the large image when the lightbox opens.

Style the element in the consuming app with `--carousel-accent`, `--carousel-dot`, `--carousel-border`, `--carousel-ink`, `--carousel-surface`, `--carousel-radius`, and `--carousel-aspect-ratio`. The same properties apply inside its dialog. Set them on `ttrek-product-carousel dialog` for a distinct lightbox palette.

## Icons

Use the npm collections by their upstream names, for example `lucide/calendar`, `heroicons/24/outline/pencil-square`, or `heroicons/16/solid/check`. A generated handler can resolve an icon with `asset icon lucide/calendar`. In a generated template, `{{ icons['lucide/calendar'] }}` returns the same URL. Native and generated templates can also include `icons.jinja` and call `{{ icon_url('lucide/' ~ name) }}`. Use an empty alt attribute for an image next to visible text.

For CSS masks, select the `lucide-icons` or `heroicons` stylesheet in `assetBundles` and call `asset use` with that bundle name. For example, set `background-color: currentColor` and `mask: var(--icon-lucide-calendar) center / contain no-repeat`. Each icon URL is immutable for the collection version. The browser requests SVGs used on the page.

Use the built-in `icons/inline` widget to render the SVG directly in HTML. Collect a slot with `widget collect {icons/inline {name heroicons/24/outline/pencil-square size 20} edit_icon}`, pass that plan to `render -widgets` using the normal render arguments, and place `{{ widget("edit_icon") }}` after including `widgets.jinja`. An optional `label` names a meaningful icon for assistive technology. Icons beside visible text are decorative by default.

## Building a release

Document each new component or UI element and its usage example in `ttrek.ai/docs/web-components.md`.

Use `npm ci`, `npm test` and `npm run build` from this directory. Add dependencies with npm and describe each independent entry and its ordered stylesheets in `bundles.json`. License texts from the listed npm packages are included in each JavaScript output. Ship the upstream SVGs and licenses in the shared, fingerprinted `collections/` files and the generated manifest and bundles under `releases/<version>/` with the Tcl package. Node is needed only for development. Keep previously released directories intact and bump the package version for changes to published bundles. Hosts select the release recorded in the app's dependency pin with `::ttrek::web::components::with_version`.
