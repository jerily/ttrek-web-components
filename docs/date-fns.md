# Calendar calculations with date-fns

Use the `date-fns` bundle when a date calculation needs to respond to user input in the browser. For example, a lending form can preview a due date seven calendar days after the selected pickup date. A local day can last 23 or 25 hours when the clocks change. `addDays` advances the calendar date across those changes and across month and year boundaries.

For a fixed due date, render the value in the Tcl handler or template. If the browser only needs to display a timestamp in the reader’s language, its built-in `Intl.DateTimeFormat` is enough.

## Preview a due date

Declare `"date-fns"` in the `assetBundles` array of the app or mounted package that owns the form. In the page handler, pass the resolved module URL to the template.

```tcl
dict set fields date_module [list S [dict get [asset resolve date-fns] module]]
```

```html
<label for="pickup">Pickup date</label>
<input id="pickup" type="date" data-module="{{ date_module }}">
<label for="due">Due date</label>
<output id="due" for="pickup"></output>
```

In the page’s JavaScript module, read the date field as a local calendar date and update the preview each time it changes.

```js
const pickup = document.getElementById("pickup");
const due = document.getElementById("due");
const { addDays, format, parseISO } = await import(pickup.dataset.module);

function updateDueDate() {
  due.value = pickup.value
    ? format(addDays(parseISO(pickup.value), 7), "yyyy-MM-dd")
    : "";
}

pickup.addEventListener("input", updateDueDate);
updateDueDate();
```

For a pickup on October 30, 2026, the preview shows `2026-11-06`, including in New York where the clocks turn back during that week. The bundle exposes the named exports from the main `date-fns` package. To count calendar days, import `differenceInCalendarDays` and pass the later date first. For example, `differenceInCalendarDays(parseISO(due.value), parseISO(pickup.value))` returns `7` for these dates. Check both fields have values before parsing.
