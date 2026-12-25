// Use the showcase gesture thresholds. The browser handles vertical pans and pinch zoom.
export function onSwipe(element, accepts, navigate, signal) {
  let start;
  let suppressClick = false;
  element.addEventListener("pointerdown", event => {
    suppressClick = false;
    start = null;
    if (event.isPrimary && ["touch", "pen"].includes(event.pointerType) && accepts(event.target)) {
      start = { id: event.pointerId, x: event.clientX, y: event.clientY };
    }
  }, { signal });
  element.addEventListener("pointercancel", () => { start = null; }, { signal });
  element.addEventListener("pointerup", event => {
    if (!start || event.pointerId !== start.id) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    start = null;
    if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy) * 1.5) return;
    suppressClick = true;
    navigate(dx < 0 ? 1 : -1);
  }, { signal });
  // A swipe on the enlargement button also produces a compatibility click on touch devices.
  element.addEventListener("click", event => {
    if (!suppressClick || !event.detail) return;
    suppressClick = false;
    event.preventDefault();
    event.stopPropagation();
  }, { capture: true, signal });
}
