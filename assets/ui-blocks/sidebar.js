import { openModal } from "./modal.js";

const sidebars = new WeakMap();

export function setupSidebar(sidebar) {
  if (sidebars.has(sidebar)) return sidebars.get(sidebar);
  const doc = sidebar.ownerDocument;
  const toggles = Array.from(doc.querySelectorAll("[data-sidebar-toggle][aria-controls]"))
    .filter(button => button.getAttribute("aria-controls") === sidebar.id);
  if (!toggles.length) return;
  const compact = doc.defaultView.matchMedia("(max-width: 47.99rem)");
  const dialog = doc.createElement("dialog");
  dialog.dataset.drawer = "";
  dialog.dataset.side = "left";
  if (sidebar.hasAttribute("aria-labelledby")) dialog.setAttribute("aria-labelledby", sidebar.getAttribute("aria-labelledby"));
  else dialog.setAttribute("aria-label", sidebar.getAttribute("aria-label") || "Navigation");
  const close = doc.createElement("button");
  close.type = "button";
  close.setAttribute("data-ui-close", "");
  close.className = "ttrek-ui-close ttrek-sidebar-close";
  close.setAttribute("aria-label", sidebar.dataset.closeLabel || "Close navigation");
  dialog.append(close);
  sidebar.before(dialog);

  function reflect() {
    const expanded = compact.matches ? dialog.open : !sidebar.hasAttribute("data-collapsed");
    for (const toggle of toggles) toggle.setAttribute("aria-expanded", String(expanded));
  }
  function layout() {
    if (compact.matches) dialog.append(sidebar);
    else {
      if (dialog.open) dialog.close();
      dialog.after(sidebar);
    }
    reflect();
  }
  function toggle(button) {
    if (!compact.matches) sidebar.toggleAttribute("data-collapsed");
    else if (dialog.open) dialog.close();
    else openModal(dialog, button);
    reflect();
  }
  const listeners = new doc.defaultView.AbortController();
  for (const button of toggles) {
    button.addEventListener("click", () => toggle(button), { signal: listeners.signal });
  }
  dialog.addEventListener("close", reflect);
  compact.addEventListener("change", layout);
  layout();

  function cleanup() {
    listeners.abort();
    compact.removeEventListener("change", layout);
    if (dialog.open) dialog.close();
    dialog.after(sidebar);
    dialog.removeEventListener("close", reflect);
    dialog.remove();
    for (const button of toggles) button.removeAttribute("aria-expanded");
    sidebars.delete(sidebar);
  }
  sidebars.set(sidebar, cleanup);
  return cleanup;
}
