import { uniqueId } from "./id.js";

const initialized = new WeakSet();

export function setupDropdownMenu(details) {
  if (initialized.has(details)) return;
  const trigger = details.querySelector(":scope > summary");
  const menu = details.querySelector(":scope > [data-menu-items]");
  if (!trigger || !menu) return;
  initialized.add(details);
  const items = Array.from(menu.querySelectorAll("a[href], button"));
  for (const item of items) {
    item.setAttribute("role", "menuitem");
    item.tabIndex = -1;
  }
  if (!menu.id) menu.id = uniqueId(details.ownerDocument);
  if (!trigger.id) trigger.id = uniqueId(details.ownerDocument);
  trigger.setAttribute("aria-haspopup", "menu");
  trigger.setAttribute("aria-controls", menu.id);
  menu.setAttribute("role", "menu");
  menu.setAttribute("aria-labelledby", trigger.id);

  function enabled() {
    return items.filter(item => !item.matches(':disabled, [aria-disabled="true"], [hidden]'));
  }
  function reflect() {
    trigger.setAttribute("aria-expanded", String(details.open));
  }
  function open(last = false) {
    details.open = true;
    const rect = trigger.getBoundingClientRect();
    const view = details.ownerDocument.defaultView;
    menu.classList.toggle("opens-above", view.innerHeight - rect.bottom < menu.offsetHeight && rect.top > view.innerHeight - rect.bottom);
    menu.classList.toggle("align-right", rect.left + menu.offsetWidth > view.innerWidth);
    reflect();
    enabled().at(last ? -1 : 0)?.focus();
  }
  function close() {
    details.open = false;
    reflect();
    trigger.focus();
  }
  trigger.addEventListener("click", event => {
    event.preventDefault();
    if (details.open) close();
    else open();
  });
  trigger.addEventListener("keydown", event => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    open(event.key === "ArrowUp");
  });
  menu.addEventListener("keydown", event => {
    const choices = enabled();
    const index = choices.indexOf(event.target);
    if (index < 0) return;
    let next;
    switch (event.key) {
      case "ArrowDown": next = choices[(index + 1) % choices.length]; break;
      case "ArrowUp": next = choices[(index + choices.length - 1) % choices.length]; break;
      case "Home": next = choices[0]; break;
      case "End": next = choices.at(-1); break;
      case " ": event.preventDefault(); event.target.click(); return;
      default: return;
    }
    event.preventDefault();
    next.focus();
  });
  details.addEventListener("keydown", event => {
    if (event.key === "Escape" && details.open) {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  });
  menu.addEventListener("click", event => {
    const item = event.target.closest('[role="menuitem"]');
    if (!item) return;
    if (enabled().includes(item)) close();
    else event.preventDefault();
  });
  details.addEventListener("focusout", event => {
    if (!details.contains(event.relatedTarget) || event.relatedTarget === trigger) details.open = false;
  });
  details.addEventListener("toggle", reflect);
  reflect();
}
