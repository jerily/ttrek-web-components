import { uniqueId } from "./id.js";

const initialized = new WeakSet();
const sum = values => values.reduce((total, value) => total + value, 0);

// Divide unspecified space evenly, then satisfy minima using the other panels' spare space.
function initialSizes(panels, minima) {
  const preferred = panels.map(panel => panel.hasAttribute("data-initial-size")
    ? Number(panel.dataset.initialSize) : null);
  const missing = preferred.filter(size => size === null).length;
  const remainder = Math.max(0, 100 - sum(preferred));
  const weights = preferred.map(size => size ?? remainder / missing);
  const total = sum(weights);
  const spare = weights.map((weight, i) => Math.max(0, (total ? 100 * weight / total : 100 / panels.length) - minima[i]));
  const available = 100 - sum(minima);
  const totalSpare = sum(spare);
  return minima.map((min, i) => min + (totalSpare ? available * spare[i] / totalSpare : 0));
}

// Shrink panels nearest the separator first and give the moved space to its growing neighbor.
function resize(start, minima, index, delta) {
  const sizes = start.slice();
  const step = delta > 0 ? 1 : -1;
  const growing = delta > 0 ? index : index + 1;
  let remaining = Math.abs(delta);
  for (let i = growing + step; remaining > 0 && i >= 0 && i < sizes.length; i += step) {
    const moved = Math.min(remaining, Math.max(0, sizes[i] - minima[i]));
    sizes[i] -= moved;
    sizes[growing] += moved;
    remaining -= moved;
  }
  return sizes;
}

export function setupResizable(group) {
  if (initialized.has(group)) return;
  const children = [...group.children];
  if (children.length < 3 || children.length % 2 !== 1 || children.some((node, i) =>
    !node.matches(i % 2 ? "[data-resize-handle]" : "[data-resizable-panel]"))) return;
  const panels = children.filter((_, i) => i % 2 === 0);
  const handles = children.filter((_, i) => i % 2 === 1);
  const minima = panels.map(panel => Number(panel.dataset.minSize ?? 0));
  const valid = value => Number.isFinite(value) && value >= 0 && value <= 100;
  if (sum(minima) > 100 || !minima.every(valid) ||
      panels.some(panel => !valid(Number(panel.dataset.initialSize ?? 0)))) return;
  initialized.add(group);
  const vertical = group.dataset.orientation === "vertical";
  const direction = () => !vertical && group.ownerDocument.defaultView.getComputedStyle(group).direction === "rtl" ? -1 : 1;
  const position = event => vertical ? event.clientY : event.clientX;
  let sizes = initialSizes(panels, minima);
  let drag;

  function render() {
    // fr units distribute the space left after the fixed-width separators.
    group.style[vertical ? "gridTemplateRows" : "gridTemplateColumns"] =
      sizes.map(size => `minmax(0, ${size}fr)`).join(" auto ");
    let boundary = 0;
    handles.forEach((handle, i) => {
      boundary += sizes[i];
      handle.setAttribute("aria-valuenow", Number(boundary.toFixed(2)));
    });
  }

  handles.forEach((handle, index) => {
    const panel = panels[index];
    panel.id ||= uniqueId(group.ownerDocument);
    handle.tabIndex = 0;
    handle.setAttribute("role", "separator");
    handle.setAttribute("aria-orientation", vertical ? "horizontal" : "vertical");
    handle.setAttribute("aria-controls", panel.id);
    if (!handle.hasAttribute("aria-label") && !handle.hasAttribute("aria-labelledby")) {
      if (panel.hasAttribute("aria-labelledby")) handle.setAttribute("aria-labelledby", panel.getAttribute("aria-labelledby"));
      else handle.setAttribute("aria-label", panel.getAttribute("aria-label") || `Panel ${index + 1}`);
    }
    handle.setAttribute("aria-valuemin", Number(sum(minima.slice(0, index + 1)).toFixed(2)));
    handle.setAttribute("aria-valuemax", Number((100 - sum(minima.slice(index + 1))).toFixed(2)));

    handle.addEventListener("keydown", event => {
      if (drag || event.altKey || event.ctrlKey || event.metaKey) return;
      const increment = event.shiftKey ? 10 : 1;
      const keys = vertical ? { ArrowDown: increment, ArrowUp: -increment }
        : { ArrowRight: increment * direction(), ArrowLeft: -increment * direction() };
      const delta = { ...keys, Home: -100, End: 100 }[event.key];
      if (typeof delta !== "number") return;
      event.preventDefault();
      sizes = resize(sizes, minima, index, delta);
      render();
    });
    handle.addEventListener("pointerdown", event => {
      if (drag || event.button !== 0 || !event.isPrimary) return;
      const dimension = vertical ? "height" : "width";
      const extent = sum(panels.map(panel => panel.getBoundingClientRect()[dimension]));
      if (!extent) return;
      handle.setPointerCapture(event.pointerId);
      handle.focus({ preventScroll: true });
      drag = { id: event.pointerId, handle, start: position(event), sizes, scale: direction() * 100 / extent };
      event.preventDefault();
    });
    handle.addEventListener("pointermove", event => {
      if (drag?.handle !== handle || event.pointerId !== drag.id) return;
      sizes = resize(drag.sizes, minima, index, (position(event) - drag.start) * drag.scale);
      render();
    });
    function end(event) {
      if (drag?.handle === handle && event.pointerId === drag.id) drag = null;
    }
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
    handle.addEventListener("lostpointercapture", end);
  });
  group.setAttribute("data-resizable-ready", "");
  render();
}
