import { setupResizable } from "./resizable.js";
import { setupCombobox } from "./combobox.js";
import { setupDropdownMenu } from "./dropdown-menu.js";
import { openModal } from "./modal.js";
import { setupSidebar } from "./sidebar.js";
import { setupTabs } from "./tabs.js";
import { prepareToastRegion } from "./toast.js";

export { setupResizable, setupCombobox, setupSidebar, setupTabs, setupDropdownMenu };
export { showToast } from "./toast.js";

document.addEventListener("click", event => {
  const button = event.target.closest("[data-ui-open], [data-ui-close]");
  if (!button) return;
  if (button.hasAttribute("data-ui-close")) button.closest("dialog:is([data-drawer], [data-dialog])")?.close();
  else {
    const dialog = document.getElementById(button.getAttribute("aria-controls"));
    if (dialog?.matches("dialog:is([data-drawer], [data-dialog])")) openModal(dialog, button);
  }
});

// Native details handles activation. The additional keys move between section headers.
document.addEventListener("keydown", event => {
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
  const summary = event.target;
  if (!summary.matches("[data-accordion] > details > summary")) return;
  const headers = Array.from(summary.closest("[data-accordion]").querySelectorAll(":scope > details:not([hidden]) > summary"));
  const current = headers.indexOf(summary);
  if (current < 0) return;
  event.preventDefault();
  let next;
  if (event.key === "Home") next = 0;
  else if (event.key === "End") next = headers.length - 1;
  else next = (current + (event.key === "ArrowDown" ? 1 : -1) + headers.length) % headers.length;
  headers[next].focus();
});

document.addEventListener("pointerdown", event => {
  for (const menu of document.querySelectorAll("details[data-dropdown-menu][open]")) {
    if (!menu.contains(event.target)) menu.open = false;
  }
});

function enhance() {
  document.querySelectorAll("[data-resizable]").forEach(setupResizable);
  prepareToastRegion(document.body);
  document.querySelectorAll("details[data-dropdown-menu]").forEach(setupDropdownMenu);
  document.querySelectorAll("select[data-combobox]").forEach(setupCombobox);
  document.querySelectorAll("[data-tabs]").forEach(setupTabs);
  document.querySelectorAll("[data-sidebar][id]").forEach(setupSidebar);
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", enhance, { once: true });
else enhance();
