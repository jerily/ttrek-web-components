function parentItem(item) {
  const group = item.parentElement;
  return group.getAttribute("role") === "group" ? group.parentElement : null;
}

function expand(item, open) {
  item.setAttribute("aria-expanded", String(open));
  item.lastElementChild.hidden = !open;
}

function appendIcon(row, icon) {
  if (typeof icon !== "string" || !icon.trim()) return;
  let url;
  try { url = new URL(icon, row.ownerDocument.baseURI); } catch { return; }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return;
  const image = row.ownerDocument.createElement("img");
  image.alt = "";
  image.loading = "lazy";
  image.referrerPolicy = "no-referrer";
  image.addEventListener("error", () => image.remove(), { once: true });
  image.src = url.href;
  row.append(image);
}

function appendNodes(parent, nodes, items, expanded) {
  if (!Array.isArray(nodes)) throw new TypeError("Expected an array of tree nodes");
  const document = parent.ownerDocument;
  for (const { id, label, icon, children } of nodes) {
    if (!id || typeof id !== "string" || items.has(id)) throw new TypeError("Expected a unique tree node ID");
    if (typeof label !== "string" || !label) throw new TypeError("Expected a tree node label");
    const item = document.createElement("div");
    items.set(id, item);
    item.dataset.id = id;
    item.setAttribute("role", "treeitem");
    item.setAttribute("aria-label", label);
    item.tabIndex = -1;
    const row = document.createElement("span");
    row.className = "tree-row";
    row.title = label;
    appendIcon(row, icon);
    const text = document.createElement("span");
    text.textContent = label;
    row.append(text);
    item.append(row);
    if (children === undefined) {
      item.setAttribute("aria-selected", "false");
    } else {
      const group = document.createElement("div");
      group.setAttribute("role", "group");
      item.append(group);
      expand(item, expanded.has(id));
      appendNodes(group, children, items, expanded);
    }
    parent.append(item);
  }
}

class TreeView extends HTMLElement {
  #nodes = [];
  #items = new Map();
  #selected = null;
  #current = null;
  #prefix = "";
  #lastKey = 0;

  constructor() {
    super();
    this.addEventListener("click", event => {
      const item = event.target.closest('[role="treeitem"]');
      if (item && this.contains(item)) this.#activate(item);
    });
    this.addEventListener("keydown", event => this.#navigate(event));
  }

  connectedCallback() {
    this.setAttribute("role", "tree");
    // Apply data assigned before this element was upgraded.
    for (const name of ["nodes", "expandedIds", "selectedId"]) {
      if (!Object.hasOwn(this, name)) continue;
      const value = this[name];
      delete this[name];
      this[name] = value;
    }
  }

  get nodes() { return this.#nodes; }
  set nodes(nodes) {
    const fragment = this.ownerDocument.createDocumentFragment();
    const items = new Map();
    appendNodes(fragment, nodes, items, new Set(this.expandedIds));
    const focused = this.contains(this.ownerDocument.activeElement);
    const current = items.get(this.#current?.dataset.id);
    const selected = items.get(this.selectedId);
    this.#nodes = nodes;
    this.#items = items;
    this.#selected = selected?.hasAttribute("aria-selected") ? selected : null;
    this.#selected?.setAttribute("aria-selected", "true");
    this.replaceChildren(fragment);
    this.#move(current || this.#selected || this.firstElementChild, focused);
  }

  get expandedIds() {
    return [...this.#items.keys()].filter(id => this.#items.get(id).getAttribute("aria-expanded") === "true");
  }
  set expandedIds(ids) {
    const expanded = new Set(ids);
    const focused = this.contains(this.ownerDocument.activeElement);
    for (const [id, item] of this.#items) {
      if (item.hasAttribute("aria-expanded")) expand(item, expanded.has(id));
    }
    this.#move(this.#current, focused);
  }

  get selectedId() { return this.#selected?.dataset.id ?? null; }
  set selectedId(id) {
    const item = this.#items.get(id);
    if (item === this.#selected && item === this.#current) return;
    this.#selected?.setAttribute("aria-selected", "false");
    this.#selected = item?.hasAttribute("aria-selected") ? item : null;
    if (!this.#selected) return;
    item.setAttribute("aria-selected", "true");
    for (let parent = parentItem(item); parent; parent = parentItem(parent)) expand(parent, true);
    this.#move(item, this.contains(this.ownerDocument.activeElement));
  }

  #move(item, focus) {
    // Keep the tab stop visible even when a caller collapses a whole branch.
    while (item?.closest('[role="group"][hidden]')) item = parentItem(item);
    if (item === this.#current && (!focus || item === this.ownerDocument.activeElement)) return;
    if (this.#current) this.#current.tabIndex = -1;
    this.#current = item;
    if (!item) return;
    item.tabIndex = 0;
    if (focus) {
      item.focus({ preventScroll: true });
      item.firstElementChild.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    }
  }

  #activate(item) {
    this.#move(item, true);
    if (item.hasAttribute("aria-expanded")) return this.#toggle(item);
    this.selectedId = item.dataset.id;
    this.dispatchEvent(new CustomEvent("tree-select", { bubbles: true, detail: { id: this.selectedId } }));
  }

  #toggle(item) {
    const expanded = item.getAttribute("aria-expanded") !== "true";
    expand(item, expanded);
    this.dispatchEvent(new CustomEvent("tree-toggle", { bubbles: true, detail: { id: item.dataset.id, expanded } }));
  }

  #navigate(event) {
    const item = event.target;
    if (item.getAttribute("role") !== "treeitem" || event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
    if (event.key.length !== 1 || event.key === " ") this.#prefix = "";
    const visible = [...this.#items.values()].filter(node => !node.closest('[role="group"][hidden]'));
    const index = visible.indexOf(item);
    const open = item.getAttribute("aria-expanded");
    let target;
    switch (event.key) {
      case "Home": target = visible[0]; break;
      case "End": target = visible.at(-1); break;
      case "ArrowUp": target = visible[index - 1]; break;
      case "ArrowDown": target = visible[index + 1]; break;
      case "ArrowRight":
        if (open === "false") this.#toggle(item);
        else if (open === "true") target = item.lastElementChild.firstElementChild;
        break;
      case "ArrowLeft":
        if (open === "true") this.#toggle(item);
        else target = parentItem(item);
        break;
      case "Enter":
      case " ":
        if (!event.repeat) this.#activate(item);
        break;
      default: {
        if (event.key.length !== 1) return;
        const key = event.key.toLocaleLowerCase();
        this.#prefix = event.timeStamp - this.#lastKey < 600 && key !== this.#prefix ? this.#prefix + key : key;
        this.#lastKey = event.timeStamp;
        const order = visible.slice(index + 1).concat(visible.slice(0, index + 1));
        target = order.find(node => node.getAttribute("aria-label").toLocaleLowerCase().startsWith(this.#prefix));
      }
    }
    event.preventDefault();
    if (target) this.#move(target, true);
  }
}

if (!customElements.get("ttrek-tree-view")) customElements.define("ttrek-tree-view", TreeView);
