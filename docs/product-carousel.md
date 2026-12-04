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

The optional `data-thumbnail` and `data-full` attributes supply separate images for the thumbnail strip and lightbox. The example keeps rotation off so a shopper can inspect a detail. For a timed showcase, omit `enable_autorotate="false"` and set `autorotate_interval_ms="7000"` to show each slide for seven seconds.
