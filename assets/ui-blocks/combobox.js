import { uniqueId } from "./id.js";

const instances = new WeakMap();

function folded(text) {
  return text.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

export function setupCombobox(select) {
  if (instances.has(select)) return instances.get(select);
  if (!select.matches("select") || select.multiple || select.size > 1 || select.hidden) return;
  const doc = select.ownerDocument;
  const view = doc.defaultView;
  const listeners = new view.AbortController();
  const events = { signal: listeners.signal };
  const labels = Array.from(select.labels, label => [label, label.getAttribute("for")]);
  const root = doc.createElement("span");
  root.className = "ttrek-combobox";
  const input = doc.createElement("input");
  input.id = uniqueId(doc);
  input.type = "text";
  input.autocomplete = "off";
  input.spellcheck = false;
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list");
  for (const attr of ["form", "tabindex", "aria-label", "aria-labelledby", "aria-describedby"]) {
    if (select.hasAttribute(attr)) input.setAttribute(attr, select.getAttribute(attr));
  }
  const panel = doc.createElement("span");
  panel.className = "ttrek-combobox__panel";
  const list = doc.createElement("span");
  list.id = uniqueId(doc);
  list.setAttribute("role", "listbox");
  input.setAttribute("aria-controls", list.id);
  const status = doc.createElement("span");
  status.setAttribute("role", "status");
  panel.append(list, status);
  root.append(input, panel);

  // Keep the popup outside a wrapping label so its results never become label text.
  (select.closest("label") ?? select).after(root);
  for (const [label] of labels) {
    label.htmlFor = input.id;
    if (!label.id) label.id = uniqueId(doc);
  }
  if (input.hasAttribute("aria-labelledby")) list.setAttribute("aria-labelledby", input.getAttribute("aria-labelledby"));
  else if (input.hasAttribute("aria-label")) list.setAttribute("aria-label", input.getAttribute("aria-label"));
  else if (labels.length) list.setAttribute("aria-labelledby", labels.map(([label]) => label.id).join(" "));
  select.hidden = true;

  let active;
  function highlight(row) {
    active?.classList.remove("is-active");
    active = row;
    if (!row) {
      input.removeAttribute("aria-activedescendant");
      return;
    }
    row.classList.add("is-active");
    input.setAttribute("aria-activedescendant", row.id);
    // Scroll the results without moving the surrounding form.
    if (row.offsetTop < panel.scrollTop) panel.scrollTop = row.offsetTop;
    else if (row.offsetTop + row.offsetHeight > panel.scrollTop + panel.clientHeight) {
      panel.scrollTop = row.offsetTop + row.offsetHeight - panel.clientHeight;
    }
  }

  function close() {
    highlight(null);
    panel.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.disabled = select.disabled;
    input.required = select.required;
    const first = select.options[0];
    const placeholder = first?.value === "" ? first : null;
    input.placeholder = placeholder?.label ?? "";
    const selected = select.options[select.selectedIndex];
    input.value = selected && selected !== placeholder ? selected.label : "";
    input.setCustomValidity(select.validationMessage);
    status.textContent = "";
  }

  function open(query = "") {
    if (select.matches(":disabled")) return;
    const term = folded(query);
    const fragment = doc.createDocumentFragment();
    let preferred;
    for (const option of select.options) {
      if (option.disabled || option.hidden || option.closest("optgroup[disabled], optgroup[hidden]")) continue;
      if (select.required && !option.value && option.index === 0) continue;
      const exactValue = term !== "" && folded(option.value) === term;
      if (!exactValue && !folded(option.label).includes(term)) continue;
      const row = doc.createElement("span");
      row.id = list.id + "-" + option.index;
      row.dataset.index = option.index;
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", String(option.selected));
      row.textContent = option.label;
      fragment.append(row);
      if (exactValue || (!term && option.selected)) preferred = row;
    }
    list.replaceChildren(fragment);
    const bounds = input.getBoundingClientRect();
    const below = view.innerHeight - bounds.bottom;
    panel.classList.toggle("opens-above", below < 240 && bounds.top > below);
    panel.hidden = false;
    input.setAttribute("aria-expanded", "true");
    status.textContent = list.childElementCount ? "" : select.dataset.noResults || "No matches";
    highlight(preferred ?? list.firstElementChild);
  }

  function choose(row) {
    const option = select.options[row.dataset.index];
    if (!option || select.matches(":disabled") || option.matches(":disabled") || option.closest("optgroup[disabled]")) return;
    if (!option.selected) {
      select.selectedIndex = option.index;
      for (const type of ["input", "change"]) select.dispatchEvent(new view.Event(type, { bubbles: true }));
    }
    close();
    input.select();
  }

  input.addEventListener("focus", () => input.select(), events);
  input.addEventListener("click", () => {
    if (panel.hidden) {
      open();
      input.select();
    }
  }, events);
  input.addEventListener("input", () => open(input.value), events);
  input.addEventListener("blur", close, events);
  input.addEventListener("keydown", event => {
    if (event.isComposing) return;
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp":
        event.preventDefault();
        if (panel.hidden) open();
        else if (active) {
          const next = event.key === "ArrowDown" ? active.nextElementSibling : active.previousElementSibling;
          if (next) highlight(next);
        }
        break;
      case "Enter":
        if (panel.hidden) return;
        event.preventDefault();
        if (active) choose(active);
        break;
      case "Escape":
        if (panel.hidden) return;
        event.preventDefault();
        event.stopPropagation();
        close();
        input.select();
        break;
    }
  }, events);
  // Keep focus on the input through a mouse click. Touch scrolling stays native.
  panel.addEventListener("mousedown", event => event.preventDefault(), events);
  list.addEventListener("click", event => {
    const row = event.target.closest('[role="option"]');
    if (row) choose(row);
  }, events);
  select.addEventListener("input", close, events);
  select.addEventListener("change", close, events);
  // The visible input presents the browser's validation message and takes focus.
  select.addEventListener("invalid", event => {
    event.preventDefault();
    input.setCustomValidity(select.validationMessage);
  }, events);
  select.form?.addEventListener("reset", () => queueMicrotask(close), events);
  const observer = new view.MutationObserver(close);
  observer.observe(select, { attributes: true, attributeFilter: ["disabled", "required", "label", "value", "selected", "hidden"],
    childList: true, characterData: true, subtree: true });
  close();

  function cleanup() {
    listeners.abort();
    observer.disconnect();
    root.remove();
    for (const [label, previous] of labels) {
      if (previous === null) label.removeAttribute("for");
      else label.htmlFor = previous;
    }
    select.hidden = false;
    instances.delete(select);
  }
  instances.set(select, cleanup);
  return cleanup;
}
