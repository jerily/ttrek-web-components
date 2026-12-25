import { uniqueId } from "./id.js";

const initialized = new WeakSet();

export function setupTabs(group) {
  if (initialized.has(group)) return;
  const list = group.querySelector(":scope > [data-tab-list]");
  if (!list) return;
  const tabs = Array.from(list.querySelectorAll('a[href^="#"]'));
  const panels = tabs.map(tab => group.ownerDocument.getElementById(tab.getAttribute("href").slice(1)));
  if (!tabs.length || panels.some(panel => panel?.closest("[data-tabs]") !== group)
      || new Set(panels).size !== panels.length) return;
  initialized.add(group);

  list.setAttribute("role", "tablist");
  tabs.forEach((tab, index) => {
    const panel = panels[index];
    if (!tab.id) tab.id = uniqueId(group.ownerDocument);
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", panel.id);
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", tab.id);
    panel.tabIndex = 0;
  });
  function activate(selected) {
    tabs.forEach((tab, index) => {
      tab.setAttribute("aria-selected", String(tab === selected));
      tab.tabIndex = tab === selected ? 0 : -1;
      panels[index].hidden = tab !== selected;
    });
  }
  const view = group.ownerDocument.defaultView;
  activate(tabs.find(tab => tab.hash === view.location.hash) ?? tabs[0]);
  list.addEventListener("click", event => {
    const tab = event.target.closest("a");
    if (!tabs.includes(tab) || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    activate(tab);
  });
  list.addEventListener("keydown", event => {
    const position = tabs.indexOf(event.target);
    if (position === -1) return;
    const vertical = list.getAttribute("aria-orientation") === "vertical";
    const rtl = view.getComputedStyle(list).direction === "rtl";
    const previousKey = vertical ? "ArrowUp" : rtl ? "ArrowRight" : "ArrowLeft";
    const nextKey = vertical ? "ArrowDown" : rtl ? "ArrowLeft" : "ArrowRight";
    let next;
    switch (event.key) {
      case "Home": next = tabs[0]; break;
      case "End": next = tabs.at(-1); break;
      case previousKey: next = tabs[(position - 1 + tabs.length) % tabs.length]; break;
      case nextKey: next = tabs[(position + 1) % tabs.length]; break;
      case " ": next = tabs[position]; break;
      default: return;
    }
    event.preventDefault();
    activate(next);
    next.focus();
  });
}
