# Product carousel

Use `product-carousel` when visitors want to explore one subject through a series of photos. It shows one photo at a time, lets visitors choose a view by thumbnail or swipe, and opens the selected photo in a lightbox for closer inspection.

## When to use it

- **Shop product pages.** Lead with a photo of the whole item, then show alternate angles, a close-up of the material, and the item in use. A shopper can jump straight to the detail that matters to them.
- **Marketplace and rental listings.** Group photos of one listing together. For a furnished apartment, a visitor can move from the exterior to individual rooms and enlarge the floor plan.
- **Portfolio and project showcases.** Open with the finished work, then show process photos or details. For a restoration project, put the before and after photos next to each other in the sequence and turn off automatic rotation so visitors can study each one.
- **Photo galleries and event recaps.** Arrange a photo essay or an exhibition walkthrough in viewing order. Keep automatic rotation for a slideshow, or let readers advance at their own pace.

On a shop’s catalog page, use linked cards when the visitor is choosing among products. Use the carousel on the detail page when the visitor is choosing among *views of the same product*. It also works with a single photo when enlargement is useful.

## Add a gallery to a page

Declare `product-carousel` in the `assetBundles` array in your app’s `app.json`. Call `asset use product-carousel` in the page handler before rendering and include `{% include "page-assets.jinja" %}` once in the layout head.

Give the gallery a descriptive name. Place one direct `<img>` child per slide in viewing order, starting with the photo visitors should see first. Use alt text to describe what each view reveals.

```html
<ttrek-product-carousel aria-label="Oak chair photos" enable_autorotate="false">
  <img src="/media/chair-front.jpg" alt="Chair viewed from the front">
  <img src="/media/chair-side.jpg" alt="Chair viewed from the side">
  <img src="/media/chair-seat.jpg" alt="Close-up of the woven rush seat"
       data-thumbnail="/media/chair-seat-thumb.jpg" data-full="/media/chair-seat-large.jpg">
</ttrek-product-carousel>
```

The chair gallery stays on the selected view while the shopper inspects it. To turn it into a timed showcase, remove `enable_autorotate="false"` and add `autorotate_interval_ms="7000"` for seven seconds per photo.

## Carousel settings

Set these attributes on `<ttrek-product-carousel>`. Omitting an attribute uses its default. For switches, a bare attribute or `"true"` turns it on. The values `"false"`, `"0"`, `"no"`, and `"off"` turn it off.

| Setting | Default | Behavior |
| --- | --- | --- |
| `show_thumbnails` | `true` | Show a thumbnail for each photo in the main gallery. Selecting one jumps directly to that photo. |
| `thumbnail_orientation` | `horizontal` | `horizontal` lays out thumbnails in rows below the image. `vertical` uses a scrollable column beside the image when the gallery is at least 32rem wide. Below that width the thumbnails return to rows. Applies when thumbnails are visible. Unrecognized values use `horizontal`. |
| `show_dots` | `true` | Show one navigation dot per photo in both views. The highlighted dot identifies the current photo. |
| `show_count` | `false` | Display the current position, such as `2 / 5`, in the main gallery and lightbox. Screen readers can announce manual slide changes with either setting. |
| `show_arrows` | `true` | Place previous and next buttons over both image views. They wrap from the last photo to the first and from the first to the last. Turning them off leaves keyboard navigation available. |
| `enable_swipe` | `true` | A horizontal touch or pen swipe on the main or enlarged image changes photos. Visitors can still scroll the page vertically or pinch to zoom. |
| `enable_lightbox` | `true` | Make the main photo clickable and show the expand icon. Opening it displays the selected photo in a modal. Escape or Close returns focus to the photo’s enlarge button. |
| `show_enlarge_text` | `false` | Add the localized “Enlarge photo” label beside the expand icon. By default the icon appears on its own and the button keeps its accessible name. Applies when the lightbox is enabled. |
| `enable_autorotate` | `true` | Advance through the photos automatically and show an icon-only pause/play button below the main image. Manual navigation pauses rotation until the visitor presses Play. With reduced motion enabled, the slideshow starts paused. |
| `autorotate_interval_ms` | `5000` | Milliseconds between automatic advances. Accepts whole numbers from 1 through 2147483647. An invalid value uses 5000. Applies when automatic rotation is enabled. |

With one photo, the gallery offers enlargement and hides the navigation, counter, and slideshow controls. With several photos, arrow keys move between them and Home and End select the first and last. Up and Down also work when focus is in a vertical thumbnail column. Opening the lightbox suspends automatic advances and keeps the selected photo in sync with the main gallery.

Each setting is also a JavaScript property with the same name. Changes take effect on the current photo, including while the lightbox is open.

```js
const gallery = document.querySelector("ttrek-product-carousel");
gallery.thumbnail_orientation = "vertical";
gallery.show_count = true;
gallery.removeAttribute("show_count"); // Restore the default.
```

## Image sources

Give each direct `<img>` child a `src` and descriptive `alt`. Use `srcset` and `sizes` for responsive main images. Use `data-srcset` to defer those candidates until the carousel initializes, for example when renditions are still being generated.

| Image attribute | Purpose |
| --- | --- |
| `data-thumbnail` | Small rendition for the thumbnail button. Defaults to the original image. |
| `data-full` | Large rendition loaded when the lightbox opens. Defaults to the main image’s selected source. |
| `data-original` | Fallback URL if a rendition fails to load. Defaults to `src`. |

## Labels and styling

Use `aria-label` or `aria-labelledby` to name the gallery. To translate the controls, set the following attributes on the carousel in the page markup. Icon buttons use their labels for accessible names and tooltips.

| Attribute | Default text | Used for |
| --- | --- | --- |
| `data-label-gallery` | Product photos | Fallback gallery and lightbox name. |
| `data-label-choose` | Choose a photo | Dot navigation groups. |
| `data-label-photo` | Show photo {number} | Each dot and thumbnail. Keep `{number}` in the translation for the one-based photo number. |
| `data-label-previous`, `data-label-next` | Previous photo, Next photo | Navigation arrows in both views. |
| `data-label-enlarge` | Enlarge photo | Enlarge button and its optional visible text. |
| `data-label-close` | Close | Lightbox close button. |
| `data-label-play`, `data-label-pause` | Play slideshow, Pause slideshow | The action available on the rotation button. |

Set `--carousel-aspect-ratio` on the carousel to change the main image frame from its default of `4 / 3`. Use `--carousel-accent` for selected controls and focus outlines, `--carousel-dot` for inactive dots, `--carousel-border` for outlines, `--carousel-surface` for backgrounds, `--carousel-ink` for text, and `--carousel-radius` for the image frame and dialog corners. These properties also apply inside the lightbox.
