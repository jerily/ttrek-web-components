const timers = new WeakMap();

export function prepareToastRegion(parent) {
  let region = parent.querySelector(":scope > .ttrek-toasts");
  if (region) return region;
  region = document.createElement("div");
  region.className = "ttrek-toasts";
  region.tabIndex = -1;
  region.setAttribute("aria-live", "polite");
  region.setAttribute("aria-relevant", "additions");

  let hovered = false;
  function update() {
    const expanded = hovered || region.contains(document.activeElement);
    region.toggleAttribute("data-expanded", expanded);
    for (const card of region.children) {
      const timer = timers.get(card);
      if (expanded) timer?.pause();
      else timer?.resume();
    }
  }
  region.addEventListener("pointerenter", event => {
    hovered = event.pointerType !== "touch";
    update();
  });
  region.addEventListener("pointerleave", () => {
    hovered = false;
    update();
  });
  region.addEventListener("pointerup", event => {
    if (event.pointerType === "touch" && !event.target.closest("button")) region.focus({ preventScroll: true });
  });
  region.addEventListener("focusin", update);
  region.addEventListener("focusout", () => queueMicrotask(update));
  parent.append(region);
  return region;
}

export function showToast(message, { description = "", duration = 5000, dismissLabel = "Dismiss notification" } = {}) {
  const previous = document.activeElement;
  const region = prepareToastRegion(previous?.closest("dialog:modal") ?? document.body);
  const toast = document.createElement("div");
  toast.className = "ttrek-toast";
  toast.setAttribute("aria-atomic", "true");
  const surface = document.createElement("div");
  surface.className = "ttrek-toast__surface";
  const body = document.createElement("div");
  body.className = "ttrek-toast__body";
  const content = document.createElement("div");
  const title = document.createElement("strong");
  title.textContent = message;
  content.append(title);
  if (description) {
    const detail = document.createElement("p");
    detail.textContent = description;
    content.append(detail);
  }
  const close = document.createElement("button");
  close.type = "button";
  close.className = "ttrek-ui-close";
  close.setAttribute("aria-label", dismissLabel);
  body.append(content, close);
  surface.append(body);
  toast.append(surface);

  let remaining = duration;
  let timer;
  let started;
  function dismiss() {
    if (!timers.delete(toast)) return;
    clearTimeout(timer);
    const focused = toast.contains(document.activeElement);
    toast.inert = true;
    if (focused && previous?.isConnected) previous.focus({ preventScroll: true });
    const transitions = toast.getAnimations?.() ?? [];
    if (!transitions.length) toast.remove();
    else Promise.allSettled(transitions.map(animation => animation.finished)).then(() => toast.remove());
  }
  function pause() {
    if (timer === undefined) return;
    clearTimeout(timer);
    timer = undefined;
    remaining -= performance.now() - started;
  }
  function resume() {
    if (duration <= 0 || timer !== undefined) return;
    started = performance.now();
    timer = setTimeout(dismiss, Math.max(0, remaining));
  }
  close.addEventListener("click", dismiss);
  timers.set(toast, { pause, resume });
  region.prepend(toast);
  if (!region.hasAttribute("data-expanded")) resume();
  return dismiss;
}
