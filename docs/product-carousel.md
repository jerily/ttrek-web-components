# Product carousel

Declare `product-carousel` in your app’s `assetBundles`. Call `asset use product-carousel` in the page handler and include `page-assets.jinja` in the layout head.

```html
<ttrek-product-carousel aria-label="Product photos" show_thumbnails="true">
  <img src="/media/chair-front.jpg" alt="Chair viewed from the front">
  <img src="/media/chair-side.jpg" alt="Chair viewed from the side">
</ttrek-product-carousel>
```

Add `data-thumbnail` and `data-full` to an image to supply separate thumbnail and enlarged photos. Use `enable_autorotate="false"` to stop automatic rotation, or set `autorotate_interval_ms="7000"` to show each slide for seven seconds.
