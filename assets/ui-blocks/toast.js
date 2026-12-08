export function prepareToastRegion(parent) {
  let region = parent.querySelector(":scope > .ttrek-toasts");
  if (!region) {
    region = document.createElement("div");
    region.className = "ttrek-toasts";
    region.setAttribute("aria-live", "polite");
    region.setAttribute("aria-relevant", "additions");
    parent.append(region);
  }
  return region;
}

export function showToast(message, { description = "", duration = 5000, dismissLabel = "Dismiss notification" } = {}) {
  // Keep the notification and dismiss button accessible while a modal is open.
  const region = prepareToastRegion(document.activeElement?.closest("dialog:modal") ?? document.body);
  const toast = document.createElement("div");
  toast.className = "ttrek-toast";
  toast.setAttribute("aria-atomic", "true");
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
  toast.append(content, close);
  const previous = document.activeElement;
  let remaining = duration;
  let timer;
  let started;
  function dismiss() {
    clearTimeout(timer);
    const focused = toast.contains(document.activeElement);
    toast.remove();
    if (focused && previous?.isConnected) previous.focus({ preventScroll: true });
  }
  function pause() {
    if (timer === undefined) return;
    clearTimeout(timer);
    timer = undefined;
    remaining -= performance.now() - started;
  }
  function resume() {
    if (!toast.isConnected || duration <= 0 || timer !== undefined || toast.matches(":hover, :focus-within")) return;
    started = performance.now();
    timer = setTimeout(dismiss, Math.max(0, remaining));
  }
  toast.addEventListener("pointerenter", pause);
  toast.addEventListener("pointerleave", resume);
  toast.addEventListener("focusin", pause);
  toast.addEventListener("focusout", () => queueMicrotask(resume));
  close.addEventListener("click", dismiss);
  region.append(toast);
  resume();
  return dismiss;
}
