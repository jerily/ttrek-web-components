import { prepareToastRegion } from "./toast.js";

const initialized = new WeakSet();

function outside(dialog, event) {
  const box = dialog.getBoundingClientRect();
  return event.clientX < box.left || event.clientX >= box.right ||
    event.clientY < box.top || event.clientY >= box.bottom;
}

export function setupModal(dialog) {
  if (initialized.has(dialog)) return;
  initialized.add(dialog);
  let backdropPress = false;
  let drag;

  dialog.addEventListener("pointerdown", event => {
    backdropPress = event.target === dialog && outside(dialog, event);
    const handle = event.target.closest("[data-drawer-handle]");
    if (!handle || handle.closest("dialog") !== dialog || !event.isPrimary || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    handle.setPointerCapture(event.pointerId);
  });
  function dragDistance(event) {
    switch (dialog.dataset.side) {
      case "top": return drag.y - event.clientY;
      case "left": return drag.x - event.clientX;
      case "right": return event.clientX - drag.x;
      default: return event.clientY - drag.y;
    }
  }
  dialog.addEventListener("pointermove", event => {
    if (drag?.id !== event.pointerId) return;
    const distance = Math.max(0, dragDistance(event));
    dialog.style.setProperty("--drawer-drag", distance + "px");
  });
  function endDrag() {
    drag = null;
    dialog.style.removeProperty("--drawer-drag");
  }
  dialog.addEventListener("pointerup", event => {
    if (drag?.id !== event.pointerId) return;
    if (dragDistance(event) >= 56) dialog.close();
    endDrag();
  });
  dialog.addEventListener("lostpointercapture", endDrag);
  dialog.addEventListener("close", endDrag);
  dialog.addEventListener("click", event => {
    if (backdropPress && event.target === dialog && outside(dialog, event)) dialog.close();
    backdropPress = false;
  });
}

export function openModal(dialog, trigger) {
  if (dialog.open) return;
  setupModal(dialog);
  prepareToastRegion(dialog);
  trigger.focus({ preventScroll: true });
  dialog.returnValue = "";
  dialog.showModal();
}
