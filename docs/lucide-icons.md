# Lucide icons

Declare `lucide-icons` in `assetBundles` to include this collection in your download. Include `icons.jinja` to use an icon by name:

```jinja
{% include "icons.jinja" %}
<img src="{{ icon_url('lucide/calendar') }}" alt="" width="20" height="20">
```

For a CSS mask, call `asset use lucide-icons` in the handler and include `page-assets.jinja` in the layout head. Use `mask-image: var(--icon-lucide-calendar)` and set a background color.
