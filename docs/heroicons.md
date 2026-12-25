# Heroicons icons

Declare `heroicons` in `assetBundles` to include this collection in your download. Include `icons.jinja` to use an icon by name:

```jinja
{% include "icons.jinja" %}
<img src="{{ icon_url('heroicons/24/outline/pencil-square') }}" alt="" width="20" height="20">
```

For a CSS mask, call `asset use heroicons` in the handler and include `page-assets.jinja` in the layout head. Use `mask-image: var(--icon-heroicons-24-outline-pencil-square)` and set a background color.
