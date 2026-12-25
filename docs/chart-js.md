# Charts with Chart.js

Use the `chart-js` bundle to draw a chart on a page's own `<canvas>`. The module exports `Chart` with the built-in chart types, scales and plugins registered. The page chooses the data and appearance. It can import the module when a report opens, even if the rest of the site never uses it.

Start with [orders by weekday](#orders-by-weekday). Use the same setup for each question below.

| What do you want to show? | Choose a chart |
| --- | --- |
| Counts by category | [Vertical bars](#vertical-bars), [horizontal bars](#horizontal-bars), [grouped bars](#grouped-bars) or [stacked bars](#stacked-bars) |
| How a measure changes over time | [Line](#line-charts), [area](#area-charts) or [mixed](#mixed-charts) |
| Shares of a total | [Pie or doughnut](#pie-and-doughnut-charts) |
| A recurring pattern | [Polar area](#polar-area-charts) or [radar](#radar-charts) |
| Relationships between measures | [Scatter](#scatter-charts) or [bubble](#bubble-charts) |

## Orders by weekday

This report draws one bar per day. Its table gives readers the exact values, including when JavaScript is unavailable. The chart and table both use the same ordered rows.

### Register the page assets

Merge these entries into the app's `app.json`. The two files under `public/` belong to this example. The host resolves the Chart.js module separately from the selected component catalog.

```json
{
  "assetBundles": ["chart-js"],
  "cdn": {"files": ["public/orders.css", "public/orders.js"]}
}
```

In the Tcl handler, pass the resolved module URL, the typed rows and a JSON string for the canvas. Replace the sample counts with the result of your query. Use `N` for numbers so the browser receives numeric values.

```tcl
proc ::app::orders {request params user} {
    asset add orders-style /orders.css
    asset add orders-chart /orders.js module
    set rows {}
    foreach {day delivery pickup returns} {
        Mon 22 10 2   Tue 18 12 1   Wed 26 14 3   Thu 24 11 2
        Fri 32 16 4   Sat 38 24 6   Sun 28 20 3
    } {
        lappend rows [list M [dict create day [list S $day] delivery [list N $delivery] \
            pickup [list N $pickup] returns [list N $returns]]]
    }
    set data [list L $rows]
    return [render orders.jinja [dict create \
        chart_module [list S [dict get [asset resolve chart-js] module]] \
        rows $data rows_json [list S [json typed_to_json $data]]]]
}
```

For a native Tcl mount, resolve the URL with `::ttrek::web::components::resolve chart-js` and install the component routes with `::ttrek::web::core::install_component_routes $router`. A mounted package declares its own `assetBundles`.

### Render the canvas and table

Include `{% include "page-assets.jinja" %}` once in the layout head. Put this in the content block of `templates/orders.jinja`. Keep both attributes quoted and let Jinja HTML-escape the strings. The browser decodes the attributes before JavaScript calls `JSON.parse`. Keep callbacks and other executable code in the page module.

```jinja
{% if rows %}
<div class="order-plot" hidden>
  <canvas data-orders data-module="{{ chart_module }}" data-rows="{{ rows_json }}"
          role="img" aria-label="Deliveries by weekday. Counts in the table below."></canvas>
</div>
<table class="order-counts">
  <caption>Orders by weekday</caption>
  <thead>
    <tr><th scope="col">Day</th><th scope="col">Delivery</th>
        <th scope="col">Pickup</th><th scope="col">Returns</th></tr>
  </thead>
  <tbody>
  {% for row in rows %}
    <tr><th scope="row">{{ row.day }}</th><td>{{ row.delivery }}</td>
        <td>{{ row.pickup }}</td><td>{{ row.returns }}</td></tr>
  {% endfor %}
  </tbody>
</table>
{% else %}
<p>No orders in this period.</p>
{% endif %}
```

### Size the chart and choose colors

Give each canvas a dedicated, relatively positioned parent in `public/orders.css`. Chart.js measures this parent on resize. The module sets `maintainAspectRatio: false` so the height follows the CSS. Set the colors in your app's light and dark themes.

```css
.order-plot {
  position: relative;
  min-width: 0;
  height: clamp(14rem, 40vw, 24rem);
  color: #233044;
  background: #fff;
  --grid: #d7dce5;
  --delivery: #2164ae;
  --pickup: #b34a10;
}
.order-counts {
  margin-block: 1rem;
  border-collapse: collapse;
  font-variant-numeric: tabular-nums;
}
.order-counts caption { text-align: start; font-weight: bold; }
.order-counts :is(th, td) {
  padding: .4rem clamp(.25rem, 2vw, 1rem);
  border-bottom: 1px solid #8886;
  text-align: end;
}
.order-counts th:first-child { text-align: start; }
@media (prefers-color-scheme: dark) {
  .order-plot {
    color: #edf2fb;
    background: #182232;
    --grid: #455369;
    --delivery: #79baff;
    --pickup: #ffad79;
  }
}
```

### Vertical bars

Save this module as `public/orders.js`. It loads Chart.js only when the page contains a matching canvas. `asset resolve` supplies the URL for the active version in hosted and standalone apps. Loading a script tag alone leaves the canvas empty until your code creates a chart. The local `order-colors` plugin applies your theme to this chart's axes.

```js
const charts = new WeakMap();

async function draw(canvas) {
  const { Chart } = await import(canvas.dataset.module);
  if (!canvas.isConnected || charts.has(canvas) || !canvas.getContext("2d")) return;
  const rows = JSON.parse(canvas.dataset.rows);
  const labels = rows.map(row => row.day);
  const style = getComputedStyle(canvas.parentElement);
  const blue = style.getPropertyValue("--delivery").trim();
  const orange = style.getPropertyValue("--pickup").trim();
  const delivery = {
    label: "Delivery", data: rows.map(row => row.delivery),
    backgroundColor: blue, borderColor: blue
  };
  const pickup = {
    label: "Pickup", data: rows.map(row => row.pickup),
    backgroundColor: orange, borderColor: orange
  };

  const config = {
    type: "bar",
    data: { labels, datasets: [delivery] },
    options: { scales: { y: { beginAtZero: true } } }
  };

  canvas.parentElement.hidden = false;
  const chart = new Chart(canvas, {
    ...config,
    plugins: [{
      id: "order-colors",
      beforeUpdate(chart) {
        for (const axis of Object.values(chart.options.scales)) {
          axis.ticks.color = style.color;
          axis.ticks.backdropColor = style.backgroundColor;
          axis.grid.color = style.getPropertyValue("--grid").trim();
          axis.title.color = style.color;
          if (axis.pointLabels) axis.pointLabels.color = style.color;
        }
      }
    }],
    options: {
      responsive: true, maintainAspectRatio: false, animation: false,
      color: style.color,
      ...config.options
    }
  });
  charts.set(canvas, chart);
}

for (const canvas of document.querySelectorAll("canvas[data-orders]")) {
  draw(canvas).catch(error => {
    if (canvas.isConnected) canvas.parentElement.hidden = true;
    console.error("Could not draw the orders chart", error);
  });
}
```

The tallest bar should be Saturday with 38 deliveries. Each recipe below replaces the `const config = …` declaration inside `draw`. Keep the rest of the module and update the canvas's accessible name for the new question. Keep the table visible so readers can compare values without relying on colors or hover.

## Bar chart variants

### Horizontal bars

Leave room for long category names by moving the numeric scale to the x-axis.

```js
const config = {
  type: "bar",
  data: { labels, datasets: [delivery] },
  options: { indexAxis: "y", scales: { x: { beginAtZero: true } } }
};
```

### Grouped bars

Compare delivery and pickup side by side for each day. Keep both series in the same order as `labels`.

```js
const config = {
  type: "bar",
  data: { labels, datasets: [delivery, pickup] }
};
```

### Stacked bars

Show daily totals and their composition. Stack both axes and use counts with the same unit. Saturday reaches 62 orders.

```js
const config = {
  type: "bar",
  data: { labels, datasets: [delivery, pickup] },
  options: { scales: { x: { stacked: true }, y: { stacked: true } } }
};
```

## Line charts

Use a line for a trend over ordered categories. A missing measurement can be `null` to leave a gap. Keep a measured zero as `0`.

```js
const config = {
  type: "line",
  data: { labels, datasets: [delivery] }
};
```

For dates, set `day` to successive strings such as `"2026-05-01"`, `"2026-05-02"` and `"2026-05-03"`. The category axis spaces labels evenly. Include every day in the range and use `null` for missing observations to preserve gaps.

For irregular observations, use a linear x-axis and points such as `{ x: Date.parse(row.timestamp), y: row.delivery }`. Supply ISO timestamps with a time zone, sort by time and format the ticks with `new Intl.DateTimeFormat().format(value)`. The `time` and `timeseries` scales require a date adapter. This bundle includes no adapter, and loading `date-fns` alone does not register one.

## Area charts

Shade the space between the line and zero. The example appends an alpha channel to the six-digit hex color defined in the stylesheet.

```js
const config = {
  type: "line",
  data: { labels, datasets: [{ ...delivery, fill: "origin", backgroundColor: blue + "33" }] },
  options: { scales: { y: { beginAtZero: true } } }
};
```

## Mixed charts

Give each dataset its own type. Here the bars show deliveries and the line tracks pickups in the same units. Chart.js draws higher `order` values first, so the line stays visible on top of the bars. For different units, assign the second dataset a distinct `yAxisID` and define that scale under `options.scales` with `position: "right"` and a descriptive title.

```js
const config = {
  data: { labels, datasets: [
    { ...delivery, type: "bar", order: 2 },
    { ...pickup, type: "line", order: 1 }
  ] },
  options: { scales: { y: { beginAtZero: true } } }
};
```

## Pie and doughnut charts

Compare parts of a single total. Sum deliveries and pickups for the week, then give each slice a label and color. The **doughnut** has a center opening. For a solid **pie**, change `type` to `"pie"`. When the total is zero, show an empty message in place of the chart.

```js
const sum = values => values.reduce((total, value) => total + value, 0);
const config = {
  type: "doughnut",
  data: {
    labels: ["Delivery", "Pickup"],
    datasets: [{
      label: "Weekly orders",
      data: [sum(delivery.data), sum(pickup.data)],
      backgroundColor: [blue, orange]
    }]
  }
};
```

## Polar area charts

Each weekday occupies the same angle. The radius shows delivery count. Use bars when a precise ranking matters.

```js
const config = {
  type: "polarArea",
  data: { labels, datasets: [{ ...delivery, backgroundColor: blue + "99" }] },
  options: { scales: { r: { beginAtZero: true, pointLabels: { display: true } } } }
};
```

## Radar charts

Compare two patterns around a cycle. Keep the weekdays in calendar order so Sunday connects back to Monday. A dashed line distinguishes pickups.

```js
const config = {
  type: "radar",
  data: { labels, datasets: [
    { ...delivery, fill: false },
    { ...pickup, fill: false, borderDash: [5, 4] }
  ] },
  options: { scales: { r: { beginAtZero: true } } }
};
```

## Scatter charts

Plot two numeric measures. Each point represents a day. Label the axes so the coordinates have meaning.

```js
const config = {
  type: "scatter",
  data: { datasets: [{
    label: "Orders per day", backgroundColor: blue,
    data: rows.map(row => ({ x: row.delivery, y: row.pickup }))
  }] },
  options: { scales: {
    x: { title: { display: true, text: "Delivery" } },
    y: { title: { display: true, text: "Pickup" } }
  } }
};
```

## Bubble charts

A bubble adds a radius `r` in pixels. Taking the square root makes the circle's area proportional to returns. A day with zero returns has zero radius, so keep its counts in the table.

```js
const config = {
  type: "bubble",
  data: { datasets: [{
    label: "Daily returns", backgroundColor: blue + "99",
    data: rows.map(row => ({ x: row.delivery, y: row.pickup, r: 5 * Math.sqrt(row.returns) }))
  }] },
  options: {
    scales: {
      x: { title: { display: true, text: "Delivery" } },
      y: { title: { display: true, text: "Pickup" } }
    },
    plugins: { tooltip: { callbacks: {
      label: item => {
        const row = rows[item.dataIndex];
        return `${row.day}: ${row.returns} returns`;
      }
    } } }
  }
};
```

## Format values and handle selections

For the vertical bar example, replace the configuration with this version to format whole orders using the page language. A click on a bar highlights its table row. Provide a keyboard-accessible control for any action that changes the report or opens a detail page.

```js
const count = new Intl.NumberFormat(document.documentElement.lang || undefined);
const config = {
  type: "bar",
  data: { labels, datasets: [delivery] },
  options: {
    scales: { y: { beginAtZero: true, ticks: { precision: 0, callback: n => count.format(n) } } },
    plugins: { tooltip: { callbacks: {
      label: item => `${count.format(item.parsed.y)} deliveries`
    } } },
    onClick(event, hits) {
      const table = canvas.parentElement.nextElementSibling;
      Array.from(table.tBodies[0].rows).forEach((row, i) => {
        row.classList.toggle("selected", i === hits[0]?.index);
      });
    }
  }
};
```

Style the selected row in `public/orders.css` with `.order-counts .selected { font-weight: bold; }`. Translate labels, table headings, tooltips and accessible names together.

## Update and remove charts

The page module supports multiple reports. Give each canvas its own container, data, accessible name and table. Call `draw(canvas)` after inserting another report. For a chart first rendered in a hidden panel, call `charts.get(canvas)?.resize()` when the panel opens.

When fresh counts arrive for the same weekdays, update the table and the existing chart together. This function updates the single-series bar example. Pass the new rows in the original order.

```js
function refreshDeliveries(canvas, rows) {
  const chart = charts.get(canvas);
  const table = canvas.parentElement.nextElementSibling;
  rows.forEach((row, i) => {
    const cells = table.tBodies[0].rows[i].cells;
    cells[1].textContent = row.delivery;
    cells[2].textContent = row.pickup;
    cells[3].textContent = row.returns;
  });
  canvas.dataset.rows = JSON.stringify(rows);
  if (chart) {
    chart.data.datasets[0].data = rows.map(row => row.delivery);
    chart.update("none");
  }
}
```

Before removing the report or reusing its canvas, release the chart and remove any page listeners you added. To pick up changed CSS colors after a theme switch, call `removeChart(canvas)` followed by `draw(canvas)`.

```js
function removeChart(canvas) {
  charts.get(canvas)?.destroy();
  charts.delete(canvas);
}
```

Call `update("none")` after changing data or options to redraw immediately. Use `update()` for an animated transition if animations are enabled. If another module created the chart, `Chart.getChart(canvas)` returns the current instance. Call its `destroy()` method before reusing the canvas so Chart.js releases its event listeners and references.
