import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { JSDOM } from "jsdom";

const { window } = new JSDOM("<!doctype html>", { pretendToBeVisual: true, url: "https://shop.example/" });
for (const name of ["document", "HTMLElement", "HTMLImageElement", "customElements", "MutationObserver", "AbortController"]) {
  globalThis[name] = window[name];
}
globalThis.window = window;
const motion = new window.EventTarget();
window.matchMedia = () => motion;
// jsdom supplies dialog elements and focus events but leaves native modal methods to browsers.
window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
window.HTMLDialogElement.prototype.close = function () {
  this.open = false;
  this.dispatchEvent(new window.Event("close"));
};
await import("../assets/product-carousel/index.js");

function gallery(attributes = "", number = 3) {
  const images = Array.from({ length: number }, (_, i) =>
    `<img alt="Photo ${i + 1}" src="/original-${i}" data-thumbnail="/thumb-${i}" data-full="/full-${i}">`);
  document.body.insertAdjacentHTML("beforeend", `<ttrek-product-carousel ${attributes}>${images.join("")}</ttrek-product-carousel>`);
  return document.body.lastElementChild;
}

afterEach(() => {
  document.body.replaceChildren();
  motion.matches = false;
});

test("the switches default on and update independently on a connected gallery", () => {
  const element = gallery();
  assert.deepEqual([element.show_thumbnails, element.enable_autorotate, element.enable_lightbox], [true, true, true]);
  assert.equal(element.autorotate_interval_ms, 5000);
  assert.ok(element.show_dots && element.enable_swipe);
  assert.equal(element.querySelectorAll(".carousel-thumbnail").length, 3);
  element.show_thumbnails = false;
  assert.equal(element.querySelectorAll(".carousel-thumbnail").length, 0);
  assert.equal(element.querySelector(".carousel-enlarge").hidden, false);
  element.setAttribute("enable_autorotate", "false");
  assert.ok(element.querySelector(".carousel-rotation").hidden);
  assert.equal(element.querySelectorAll(".carousel-dot").length, 6);
  element.show_dots = false;
  assert.equal(element.querySelectorAll(".carousel-dot").length, 0);
  element.enable_swipe = false;
  assert.equal(element.hasAttribute("data-swipe"), false);
  element.enable_lightbox = false;
  assert.ok(element.querySelector(".carousel-enlarge").hidden);
  element.removeAttribute("show_thumbnails");
  assert.equal(element.querySelectorAll(".carousel-thumbnail").length, 3);
});

test("empty, single and dynamically populated galleries have the appropriate controls", async () => {
  const element = gallery("", 0);
  assert.ok(element.querySelector(".carousel-enlarge").hidden);
  element.append(document.createElement("img"));
  await Promise.resolve();
  assert.ok(element.querySelector(".carousel-controls").hidden);
  assert.equal(element.querySelector(".carousel-enlarge").hidden, false);
  element.append(document.createElement("img"));
  await Promise.resolve();
  assert.equal(element.querySelectorAll(".carousel-thumbnail").length, 2);
  element.remove();
  assert.equal(element.querySelectorAll("[hidden], button, dialog").length, 0);
  document.body.append(element);
  assert.equal(element.querySelectorAll("dialog").length, 1);
});

test("gallery dots, thumbnails and lightbox dots share selection and keyboard focus follows navigation", () => {
  const element = gallery('enable_autorotate="false" data-label-photo="Voir {number}"');
  const thumbnails = element.querySelectorAll(".carousel-thumbnail");
  const dots = element.querySelectorAll(":scope > .carousel-controls .carousel-dot");
  assert.equal(thumbnails[2].getAttribute("aria-label"), "Voir 3");
  assert.equal(dots[1].getAttribute("aria-label"), "Voir 2");
  dots[1].click();
  assert.equal(thumbnails[1].getAttribute("aria-pressed"), "true");
  thumbnails[2].click();
  const opener = element.querySelector(".carousel-enlarge");
  const dialog = element.querySelector("dialog");
  assert.equal(dialog.querySelector("img").getAttribute("src"), null);
  opener.click();
  assert.ok(dialog.open);
  assert.equal(dialog.querySelector("img").alt, "Photo 3");
  assert.equal(dialog.querySelector("img").getAttribute("src"), "/full-2");
  const modalDots = dialog.querySelectorAll(".carousel-dot");
  assert.equal(modalDots[2].getAttribute("aria-pressed"), "true");
  modalDots[2].dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
  assert.equal(dialog.querySelector("img").getAttribute("src"), "/full-0");
  assert.equal(document.activeElement, modalDots[0]);
  assert.equal(thumbnails[0].getAttribute("aria-pressed"), "true");
  modalDots[1].click();
  assert.equal(dots[1].getAttribute("aria-pressed"), "true");
  modalDots[1].dispatchEvent(new window.KeyboardEvent("keydown", { key: "Home", bubbles: true }));
  dialog.querySelector(".carousel-close").click();
  assert.equal(document.activeElement, opener);
  assert.equal(dialog.querySelector("img").getAttribute("src"), null);
  assert.deepEqual([...element.querySelectorAll(":scope > img")].map(image => image.hidden), [false, true, true]);
});

function gesture(target, dx, dy = 0, end = "pointerup", pointerType = "touch") {
  for (const [type, x, y] of [["pointerdown", 150, 100], [end, 150 + dx, 100 + dy]]) {
    const event = new window.MouseEvent(type, { bubbles: true, clientX: x, clientY: y });
    Object.assign(event, { pointerType, pointerId: 1, isPrimary: true });
    target.dispatchEvent(event);
  }
}

test("touch and pen swipes wrap in both views and distinguish taps, scrolling and cancellation", () => {
  const element = gallery();
  const opener = element.querySelector(".carousel-enlarge");
  const dialog = element.querySelector("dialog");
  const count = element.querySelector(".carousel-count");
  gesture(opener, -90);
  assert.equal(count.textContent, "2 / 3");
  assert.equal(element.querySelector(".carousel-rotation").getAttribute("aria-label"), "Play slideshow");
  opener.dispatchEvent(new window.MouseEvent("click", { bubbles: true, detail: 1 }));
  assert.equal(dialog.open, false);
  gesture(opener, 100, 5, "pointerup", "pen");
  assert.equal(count.textContent, "1 / 3");
  for (const args of [[15, 2], [-45, 80], [-100, 0, "pointercancel"], [-100, 0, "pointerup", "mouse"]]) {
    gesture(opener, ...args);
    assert.equal(count.textContent, "1 / 3");
  }
  opener.click();
  const image = dialog.querySelector("img");
  gesture(image, 90);
  assert.equal(image.getAttribute("src"), "/full-2");
  assert.equal(dialog.querySelectorAll(".carousel-dot")[2].getAttribute("aria-pressed"), "true");
  gesture(image, -90);
  assert.equal(image.getAttribute("src"), "/full-0");
  element.enable_swipe = false;
  gesture(image, -90);
  assert.equal(image.getAttribute("src"), "/full-0");
  dialog.close();
  element.enable_lightbox = false;
  element.enable_swipe = true;
  gesture(element.querySelector(":scope > img"), -90);
  assert.equal(count.textContent, "2 / 3");
});

test("a missing slide, thumbnail or large rendition falls back to its original", () => {
  const element = gallery();
  const slide = element.querySelector("img");
  slide.srcset = "/missing 480w";
  slide.dispatchEvent(new window.Event("error"));
  assert.equal(slide.srcset, "");
  const thumbnail = element.querySelector(".carousel-thumbnail img");
  thumbnail.dispatchEvent(new window.Event("error"));
  assert.equal(thumbnail.src, slide.src);
  element.querySelector(".carousel-enlarge").click();
  const large = element.querySelector("dialog img");
  large.dispatchEvent(new window.Event("error"));
  assert.equal(large.src, slide.src);
});

test("rotation wraps, waits during interaction, honors reduced motion and releases timers on removal", t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  motion.matches = true;
  const element = gallery('autorotate_interval_ms="2500"');
  const count = element.querySelector(".carousel-count");
  const rotation = element.querySelector(".carousel-rotation");
  assert.equal(rotation.textContent, "Play slideshow");
  t.mock.timers.tick(2500);
  assert.equal(count.textContent, "1 / 3");
  rotation.click();
  t.mock.timers.tick(2500);
  assert.equal(count.textContent, "2 / 3");
  element.querySelector(".carousel-dot").focus();
  t.mock.timers.tick(2500);
  assert.equal(count.textContent, "2 / 3");
  document.activeElement.blur();
  element.dispatchEvent(new window.Event("pointerenter"));
  t.mock.timers.tick(2500);
  assert.equal(count.textContent, "2 / 3");
  element.dispatchEvent(new window.Event("pointerleave"));
  t.mock.timers.tick(2500);
  assert.equal(count.textContent, "3 / 3");
  t.mock.timers.tick(2500);
  assert.equal(count.textContent, "1 / 3");
  rotation.click();
  t.mock.timers.tick(2500);
  assert.equal(count.textContent, "1 / 3");
  element.remove();
  t.mock.timers.tick(5000);
});
