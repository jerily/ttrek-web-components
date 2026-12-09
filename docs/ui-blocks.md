# UI blocks

Declare `"ui-blocks"` in `assetBundles`, call `asset use ui-blocks` in the page handler, and include `{% include "page-assets.jinja" %}` in the layout head. This loads one stylesheet and one browser module for the shared components. Add only the markup your page uses. Native Tcl pages can use `::ttrek::web::core::page_bundle $fields ui-blocks` with the same template and register the component route when mounting.

## Resizable panels

Wrap two or more panels in `data-resizable`, alternating direct panel and handle children. Sizes are percentages of the space left after the handles. In this example the first divider initially grows Files by shrinking Editor. Once Editor reaches 25%, Preview supplies the remaining space down to its own minimum.

```html
<div data-resizable>
  <aside data-resizable-panel data-initial-size="25" data-min-size="15" aria-label="Files">…</aside>
  <div data-resize-handle data-grip></div>
  <section data-resizable-panel data-initial-size="50" data-min-size="25" aria-label="Editor">…</section>
  <div data-resize-handle data-grip></div>
  <section data-resizable-panel data-min-size="15" aria-label="Preview">…</section>
</div>
```

Omit initial sizes to share the remaining space evenly. Minima default to zero and must sum to at most 100. Use `data-grip` for a visible grip on the divider. Give each panel a meaningful accessible name or label the separator directly. Drag with a mouse or touch, or focus a separator and use the arrow keys to move it by 1 percentage point (Shift for 10). Home and End move to the allowed limits.

For a top/bottom split, set `data-orientation="vertical"` and give the group a definite height. Horizontal groups follow the text direction. Nest another group inside a panel for independent axes. Call the module’s `setupResizable(group)` for a group inserted after page load.

## Data table and pagination

Use `data_table` for tabular results and `pagination` to navigate between pages. Both use native HTML and the shared stylesheet. [Data table](data-table.md) · [Pagination](pagination.md)

## Button

Use `data-button` on a native button for an action or on a link for navigation. The stylesheet supplies all button variants and sizes, including visible keyboard focus. Use one primary action per form and label it with the outcome.

```html
<button type="submit" data-button>Save address</button>
<a href="/addresses" data-button="outline">Back to addresses</a>
<button type="button" data-button="destructive" data-size="sm">Remove address</button>
<button type="button" data-button="ghost" data-size="icon" aria-label="Close" data-ui-close>
  <span aria-hidden="true">×</span>
</button>
```

| Variant | Use |
| --- | --- |
| `default` or bare `data-button` | Main action, filled with the app accent |
| `secondary` | Supporting action on a tinted surface |
| `outline` | Supporting action with a visible border |
| `ghost` | Quiet toolbar action |
| `destructive` | Removal or another destructive action |
| `link` | Action with the appearance of a text link |

Set `data-size` to `xs`, `sm`, `default`, or `lg`. For square icon controls, use `icon-xs`, `icon-sm`, `icon`, or `icon-lg` and provide an accessible name. Use native `disabled` on buttons. For an unavailable link, omit its `href` and set `aria-disabled="true"`. Customize filled button contrast with `--ui-accent` and `--ui-on-accent`, or `--ui-destructive` and `--ui-on-destructive`.

## Checkbox

Use a checkbox for an independent on/off choice. Put `data-checkbox` on a native checkbox input and give it a label.

```html
<label><input type="checkbox" data-checkbox name="email_receipts" value="yes"> Email my receipts</label>
```

The label toggles the control, Space changes its state, and the form submits the value only while checked. Use native `checked`, `required`, and `disabled` as needed. For a “select all” control with a partial selection, set the input’s `indeterminate` JavaScript property to `true`. The control shows a dash until the user toggles it or the app clears the property.

## Radio group

Use `radio_group` for one choice among a few visible alternatives. Mark a fieldset with `data-radio-group`, name it with a legend, and give every radio in that group the same field name. Add `data-orientation="horizontal"` for a wrapping row. The browser handles tab and arrow keys, form reset, validation, and submission.

```html
<fieldset data-radio-group data-orientation="horizontal">
  <legend>Receipt format</legend>
  <label><input type="radio" name="format" value="pdf" checked> PDF</label>
  <label><input type="radio" name="format" value="text"> Plain text</label>
</fieldset>
```

### Choice Cards

Use `data-layout="cards"` when each option needs a title and an explanation. The entire label selects the option, including the text and padding. The checked card has a tinted surface, accent border, and filled radio indicator. A separate outer ring shows keyboard focus. This follows the whole-label interaction in the [shadcn/ui Choice Card](https://ui.shadcn.com/docs/components/base/radio-group#choice-card).

```html
<fieldset data-radio-group data-layout="cards">
  <legend>Delivery method</legend>
  <label>
    <span><strong id="delivery-standard">Standard delivery</strong>
      <small id="delivery-standard-detail">Arrives in 3–5 working days.</small></span>
    <input type="radio" name="delivery" value="standard" checked
           aria-labelledby="delivery-standard" aria-describedby="delivery-standard-detail">
  </label>
  <label>
    <span><strong id="delivery-express">Express delivery</strong>
      <small id="delivery-express-detail">Arrives the next working day.</small></span>
    <input type="radio" name="delivery" value="express"
           aria-labelledby="delivery-express" aria-describedby="delivery-express-detail">
  </label>
</fieldset>
```

Cards stack vertically by default. Add `data-orientation="horizontal"` to lay them side by side where space permits. Disable an individual choice with `disabled` on its input, or disable all choices with `disabled` on the fieldset. To require an explicit choice, omit `checked` and add `required` to a radio. Keep IDs unique when rendering multiple groups.

## Combobox

Use a combobox when a form accepts one value from a long list and people usually know part of its name. For example, someone entering a delivery address can type `can`, choose Canada, and submit the country code `CA`. The form needs a country from its reference data, so a free-text country field would leave the server to interpret spellings and abbreviations. Keep a native select for a handful of choices people can scan at a glance.

### Add it to a form

Mark each single-select you want to enhance with `data-combobox`. Its existing options supply all the suggestions.

```html
<label for="shipping-country">Country</label>
<select id="shipping-country" name="country" autocomplete="shipping country" required
        data-combobox data-no-results="No matching countries">
  <option value="">Choose a country</option>
  <option value="CA">Canada</option>
  <option value="CI">Côte d’Ivoire</option>
  <option value="JP">Japan</option>
</select>
```

The module also supports a label wrapped around the select. An empty first option supplies the prompt. A server-rendered `selected` option supplies the initial value on edit forms. The select works on its own before the assets load and when JavaScript is disabled.

### Finding and choosing an option

Click the field or press Down Arrow to browse. Type to filter by any part of an option’s label, ignoring case and accents. For example, `cote` finds Côte d’Ivoire. An exact option value, such as `ci`, also highlights the matching country. Matches stay in their original order. Disabled options and disabled option groups are omitted.

Click a result or use Up and Down Arrow and press Enter to choose it. Escape cancels the search. Tabbing or clicking away also restores the last committed label. Only choosing a different option changes the select’s value and fires bubbling `input` and `change` events on it. Form reset restores the default selection. To clear an optional field, choose its empty option.

The browser filters the options already rendered on the page. Multi-selects and visible listboxes keep their native controls. For a select inserted after the module has loaded, import `setupCombobox` from the resolved module URL and call it with the new select. It returns a cleanup function for an enhanced select.

### Styling and localization

The bundled stylesheet includes a focus outline, a scrollable results panel, a highlighted keyboard option, and a checkmark beside the current selection. The panel opens above the field when space below is tight. Set the theme properties on a containing element so they reach both the field and the results.

```css
.shipping-address {
  --combobox-accent: #254637;
  --combobox-surface: #fffdf8;
  --combobox-ink: #252e27;
  --combobox-border: #999e91;
  --combobox-radius: .4rem;
}
```

Translate the field label and options in the template. Use `data-no-results` to override the default “No matches” message, which is also announced to screen readers.

## Sidebar

Use a sidebar for persistent navigation between areas of an application. A header can identify the workspace, navigation links occupy the scrollable middle, and a footer can hold account links. Each link needs a recognizable icon and a text label so it is usable when collapsed.

```html
<div data-sidebar-layout>
  <aside id="workspace-nav" data-sidebar aria-label="Workspace">
    <header><strong data-sidebar-label>Workshop</strong></header>
    <nav aria-label="Workspace pages">
      <a href="/overview" aria-current="page" title="Overview">
        <span aria-hidden="true">⌂</span><span data-sidebar-label>Overview</span>
      </a>
      <a href="/projects" title="Projects">
        <span aria-hidden="true">▤</span><span data-sidebar-label>Projects</span>
      </a>
    </nav>
  </aside>
  <main>
    <button type="button" data-sidebar-toggle aria-controls="workspace-nav">Toggle navigation</button>
    <!-- Page content -->
  </main>
</div>
```

At 48rem and wider, the button toggles an icon rail. Put `data-collapsed` on the sidebar to start in rail mode. On smaller screens the same navigation opens in a left-hand modal drawer. Keep a toggle outside the sidebar so visitors can open it on a phone. Without JavaScript, the links remain on the page. Set `--sidebar-width` on the layout and translate the mobile close button with `data-close-label` on the sidebar.

## Drawer

Use a drawer for contextual content, such as a filter form that opens over the results. A bottom drawer leaves the surrounding page visible. Set `data-side` to `top`, `left`, or `right` to change the opening edge.

```html
<button type="button" data-ui-open aria-haspopup="dialog" aria-controls="filters">Filter results</button>
<dialog id="filters" data-drawer aria-labelledby="filters-title">
  <span data-drawer-handle aria-hidden="true"></span>
  <h2 id="filters-title">Filters</h2>
  <form action="/results">
    <label><input type="checkbox" name="available" value="1"> Available now</label>
    <footer>
      <button type="button" data-ui-close>Cancel</button>
      <button type="submit">Apply filters</button>
    </footer>
  </form>
</dialog>
```

The optional handle supports dragging toward the opening edge to dismiss. Keep a visible close or cancel button for keyboard and pointer users. Both drawers and dialogs use the browser’s modal focus handling, dismiss on Escape or a backdrop click, and return focus to the opener.

## Dialog

Use a centered dialog for a short decision or focused form. Give it a visible title, label its buttons with their actions, and put initial focus on the appropriate control using `autofocus`.

```html
<button type="button" data-ui-open aria-haspopup="dialog" aria-controls="discard">Discard draft</button>
<dialog id="discard" data-dialog aria-labelledby="discard-title" aria-describedby="discard-detail">
  <h2 id="discard-title">Discard this draft?</h2>
  <p id="discard-detail">Your unsaved edits will be lost.</p>
  <form method="dialog">
    <footer>
      <button value="cancel" autofocus>Keep editing</button>
      <button value="discard">Discard draft</button>
    </footer>
  </form>
</dialog>
```

A `method="dialog"` form closes the dialog and sets its native `returnValue`. Run the app’s discard action only on explicit confirmation. Use `type="button" data-ui-close` for simple dismissal.

## Accordion

Use an accordion for independently readable sections such as FAQs. Each summary is a native toggle. Give sibling sections the same unique `name` when opening one should close the previous section. Omit the names to allow several open sections. The Up and Down Arrow keys move focus between headers, and Home and End reach the first and last.

```html
<div data-accordion>
  <details name="delivery-faq" open>
    <summary>When will my order ship?</summary>
    <p>Orders ship within two working days.</p>
  </details>
  <details name="delivery-faq">
    <summary>Can I collect my order?</summary>
    <p>Choose collection at checkout.</p>
  </details>
</div>
```

## Tabs

Use tabs for alternate views of the same subject. Link each tab to the ID of a panel within the same group. Before enhancement all sections are readable and the links jump to them. On load a matching URL fragment selects its panel, otherwise the first tab opens.

```html
<div data-tabs>
  <div data-tab-list aria-label="Order information">
    <a href="#order-details">Details</a>
    <a href="#order-history">History</a>
  </div>
  <section id="order-details">Order contents and delivery address.</section>
  <section id="order-history">Previous changes to this order.</section>
</div>
```

Left and Right Arrow select adjacent tabs. Home and End select the first and last. For a vertical list, set `aria-orientation="vertical"` on the tab list and use Up and Down Arrow.

## Toast

Use a toast for brief feedback after an action, such as saving a record. Keep errors that require a decision or correction next to the relevant field. Import `showToast` from the module URL returned by `asset resolve ui-blocks`.

```js
const { showToast } = await import(moduleUrl);
showToast("Address saved", { description: "You can use it at checkout." });
```

Toasts announce their text politely and leave focus on the current task. Each has a dismiss button. The newest card sits in front, with up to two older card edges visible behind it. Hover over the stack, tab to a dismiss button, or tap the card body on a touchscreen to expand it. All timers pause while the stack is expanded and resume with their remaining time when you leave it. The default duration is five seconds. Pass `duration` in milliseconds, or `0` for persistent feedback. Translate the close button with `dismissLabel`. The returned function dismisses that specific toast.

## Dropdown menu

Use `dropdown_menu` for a short list of commands or destinations related to a record. Render a summary for the trigger, real links for navigation, and buttons for actions. The native disclosure remains usable before the module loads.

```html
<details data-dropdown-menu>
  <summary>Order actions</summary>
  <div data-menu-items>
    <a href="/orders/42/edit">Edit order</a>
    <a href="/orders/42/receipt">View receipt</a>
  </div>
</details>
```

Down Arrow on the trigger opens the first item, Up Arrow opens the last. Within the menu, use either arrow key, Home, or End. Escape closes the menu and focuses its trigger. Choosing an item, clicking outside, or moving focus away closes it.

## Theme and dynamic content

Set `--ui-surface`, `--ui-ink`, `--ui-border`, `--ui-accent`, and `--ui-radius` on a common ancestor to match the application. The combobox also supports control-specific overrides. Panel motion respects the visitor’s reduced-motion preference.

For markup inserted after page load, call the named export `setupCombobox(select)`, `setupSidebar(aside)`, `setupTabs(group)`, or `setupDropdownMenu(details)` on the new element. Insert a sidebar’s external toggle before calling its setup function. Drawer and dialog triggers and accordion keyboard navigation work through document-level events.
