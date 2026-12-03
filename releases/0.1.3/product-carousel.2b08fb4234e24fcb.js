/*!
*/
// Use the showcase gesture thresholds. The browser handles vertical pans and pinch zoom.
function onSwipe(element, accepts, navigate, signal) {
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

const defaults = {
  choose: "Choose a photo", play: "Play slideshow", pause: "Pause slideshow",
  enlarge: "Enlarge photo", close: "Close", photo: "Show photo {number}", gallery: "Product photos",
};

function button(className, label, action, text = label) {
  const control = document.createElement("button");
  control.type = "button";
  control.className = className;
  control.textContent = text;
  control.setAttribute("aria-label", label);
  control.title = label;
  control.addEventListener("click", action);
  return control;
}

function enabled(element, name) {
  return !["false", "0", "no", "off"].includes(element.getAttribute(name)?.trim().toLowerCase());
}

function dotGroup(label) {
  const group = document.createElement("div");
  group.className = "carousel-dots";
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", label);
  return group;
}

// A rendition may still be queued, especially for an image attached before a release.
function useOriginal(image) {
  const original = image.dataset.original || image.getAttribute("src");
  if (!original) return;
  image.removeAttribute("srcset");
  if (image.getAttribute("src") !== original) image.src = original;
}

class ProductCarousel extends HTMLElement {
  static observedAttributes = ["show_thumbnails", "show_dots", "enable_swipe", "enable_autorotate", "enable_lightbox", "autorotate_interval_ms"];

  get show_thumbnails() { return enabled(this, "show_thumbnails"); }
  set show_thumbnails(value) { this.setAttribute("show_thumbnails", value); }
  get show_dots() { return enabled(this, "show_dots"); }
  set show_dots(value) { this.setAttribute("show_dots", value); }
  get enable_swipe() { return enabled(this, "enable_swipe"); }
  set enable_swipe(value) { this.setAttribute("enable_swipe", value); }
  get enable_autorotate() { return enabled(this, "enable_autorotate"); }
  set enable_autorotate(value) { this.setAttribute("enable_autorotate", value); }
  get enable_lightbox() { return enabled(this, "enable_lightbox"); }
  set enable_lightbox(value) { this.setAttribute("enable_lightbox", value); }
  get autorotate_interval_ms() {
    const delay = Number(this.getAttribute("autorotate_interval_ms"));
    return Number.isInteger(delay) && delay > 0 && delay <= 2147483647 ? delay : 5000;
  }
  set autorotate_interval_ms(value) { this.setAttribute("autorotate_interval_ms", value); }

  label(key) {
    return this.getAttribute("data-label-" + key) || defaults[key];
  }

  connectedCallback() {
    // Apply properties set by the caller before the module registered the element.
    for (const name of ProductCarousel.observedAttributes) {
      if (Object.hasOwn(this, name)) {
        const value = this[name];
        delete this[name];
        this[name] = value;
      }
    }
    this.index = 0;
    this.slides = [];
    this.motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.playing = !this.motion.matches;
    this.playAtControl = false;
    this.hovered = false;
    this.focused = this.matches(":focus-within");
    this.events = new AbortController();
    const options = { signal: this.events.signal };
    if (!this.hasAttribute("role")) this.setAttribute("role", "region");
    if (!this.hasAttribute("aria-label") && !this.hasAttribute("aria-labelledby")) {
      this.setAttribute("aria-label", this.label("gallery"));
    }

    this.controls = document.createElement("div");
    this.controls.className = "carousel-controls";
    this.rotation = button("carousel-rotation", this.label("pause"), () => {
      this.playing = !this.playing;
      this.playAtControl = this.playing;
      this.update();
    });
    this.rotationLabel = document.createElement("span");
    this.rotation.replaceChildren(this.rotationLabel);
    this.count = document.createElement("span");
    this.count.className = "carousel-count";
    this.count.setAttribute("aria-atomic", "true");
    this.dots = dotGroup(this.label("choose"));
    this.controls.append(this.rotation, this.count, this.dots);
    this.thumbnails = document.createElement("div");
    this.thumbnails.className = "carousel-thumbnails";
    this.enlarge = button("carousel-enlarge", this.label("enlarge"), () => {
      this.dialog.showModal();
      this.update();
    });
    const caption = document.createElement("span");
    caption.textContent = this.label("enlarge");
    this.enlarge.replaceChildren(caption);

    this.dialog = document.createElement("dialog");
    this.dialog.setAttribute("aria-label", this.getAttribute("aria-label") || this.label("gallery"));
    this.large = document.createElement("img");
    const bar = document.createElement("div");
    bar.className = "carousel-controls";
    this.largeDots = dotGroup(this.label("choose"));
    this.largeCount = document.createElement("span");
    this.largeCount.className = "carousel-count";
    this.largeCount.setAttribute("aria-live", "polite");
    const close = button("carousel-close", this.label("close"), () => this.dialog.close());
    close.autofocus = true;
    bar.append(this.largeCount, this.largeDots, close);
    this.dialog.append(this.large, bar);
    this.dialog.addEventListener("close", () => {
      this.large.removeAttribute("src");
      if (!this.enlarge.hidden) this.enlarge.focus();
      this.schedule();
    }, options);
    this.append(this.enlarge, this.controls, this.thumbnails, this.dialog);

    this.addEventListener("error", event => {
      if (event.target instanceof HTMLImageElement) useOriginal(event.target);
    }, { capture: true, signal: this.events.signal });
    this.addEventListener("keydown", event => {
      if (event.altKey || event.ctrlKey || event.metaKey || this.slides.length < 2) return;
      const positions = { ArrowLeft: this.index - 1, ArrowRight: this.index + 1, Home: 0, End: this.slides.length - 1 };
      if (!Object.hasOwn(positions, event.key)) return;
      event.preventDefault();
      this.choose(positions[event.key]);
      const group = event.target.closest(".carousel-dots, .carousel-thumbnails");
      group?.children[this.index]?.focus();
    }, options);
    onSwipe(this, target => this.enable_swipe && (this.enlarge.contains(target) || target === this.large || this.slides.includes(target)),
      direction => { if (this.slides.length > 1) this.choose(this.index + direction); }, this.events.signal);
    this.addEventListener("pointerenter", event => {
      this.hovered = event.pointerType !== "touch";
      this.schedule();
    }, options);
    this.addEventListener("pointerleave", () => { this.hovered = false; this.schedule(); }, options);
    this.addEventListener("pointerover", event => {
      if (this.playAtControl && !this.rotation.contains(event.target)) { this.playAtControl = false; this.schedule(); }
    }, options);
    this.addEventListener("focusin", event => {
      this.focused = true;
      if (event.target !== this.rotation) this.playAtControl = false;
      this.schedule();
    }, options);
    this.addEventListener("focusout", event => {
      this.focused = this.contains(event.relatedTarget);
      this.playAtControl = false;
      this.schedule();
    }, options);
    document.addEventListener("visibilitychange", () => this.schedule(), options);
    this.motion.addEventListener("change", () => {
      if (this.motion.matches) this.playing = false;
      this.update();
    }, options);
    this.observer = new MutationObserver(() => this.readSlides());
    this.observer.observe(this, { childList: true });
    this.readSlides();
  }

  disconnectedCallback() {
    this.events.abort();
    this.observer.disconnect();
    clearTimeout(this.timer);
    if (this.dialog.open) this.dialog.close();
    for (const slide of this.slides) slide.hidden = false;
    for (const node of [this.enlarge, this.controls, this.thumbnails, this.dialog]) node.remove();
    this.removeAttribute("data-enhanced");
    this.removeAttribute("data-swipe");
    if (this.addedTabStop) this.removeAttribute("tabindex");
    this.slides = null;
  }

  attributeChangedCallback(name, oldValue, value) {
    if (!this.slides || oldValue === value) return;
    if (name === "show_thumbnails" || name === "show_dots") this.buildSelectors();
    this.update();
  }

  readSlides() {
    const selected = this.slides[this.index];
    this.slides = Array.from(this.querySelectorAll(":scope > img"));
    this.index = Math.max(0, this.slides.indexOf(selected));
    for (const slide of this.slides) {
      if (slide.dataset.srcset) {
        slide.srcset = slide.dataset.srcset;
        delete slide.dataset.srcset;
      } else if (slide.complete && !slide.naturalWidth) {
        useOriginal(slide);
      }
    }
    this.buildSelectors();
    this.setAttribute("data-enhanced", "");
    this.update();
  }

  buildSelectors() {
    for (const group of [this.dots, this.largeDots, this.thumbnails]) group.replaceChildren();
    if (this.slides.length < 2) return;
    this.slides.forEach((slide, index) => {
      const label = this.label("photo").replace("{number}", String(index + 1));
      const choose = () => this.choose(index);
      if (this.show_dots) {
        for (const group of [this.dots, this.largeDots]) group.append(button("carousel-dot", label, choose, ""));
      }
      if (!this.show_thumbnails) return;
      const thumb = button("carousel-thumbnail", label, choose, "");
      const image = document.createElement("img");
      image.alt = "";
      image.loading = "lazy";
      image.referrerPolicy = slide.referrerPolicy;
      image.dataset.original = slide.dataset.original || slide.src;
      image.src = slide.dataset.thumbnail || image.dataset.original;
      thumb.append(image);
      this.thumbnails.append(thumb);
    });
  }

  choose(index) {
    this.playing = false;
    this.show(index);
  }

  show(index) {
    this.index = (index + this.slides.length) % this.slides.length;
    this.update();
  }

  update() {
    const multiple = this.slides.length > 1;
    const selected = this.slides[this.index];
    this.toggleAttribute("data-swipe", multiple && this.enable_swipe);
    // Keep a keyboard entry point when the page disables every visible control.
    const needsTabStop = multiple && !(this.show_dots || this.show_thumbnails || this.enable_autorotate || this.enable_lightbox);
    if (needsTabStop && !this.hasAttribute("tabindex")) {
      this.tabIndex = 0;
      this.addedTabStop = true;
    } else if (!needsTabStop && this.addedTabStop) {
      this.removeAttribute("tabindex");
      this.addedTabStop = false;
    }
    this.slides.forEach((slide, index) => { slide.hidden = index !== this.index; });
    for (const group of [this.dots, this.largeDots, this.thumbnails]) {
      Array.from(group.children).forEach((control, index) => {
        control.setAttribute("aria-pressed", String(index === this.index));
        control.tabIndex = index === this.index ? 0 : -1;
      });
    }
    this.controls.hidden = !multiple;
    this.thumbnails.hidden = !multiple || !this.show_thumbnails;
    this.dots.hidden = this.largeDots.hidden = !multiple || !this.show_dots;
    this.enlarge.hidden = !selected || !this.enable_lightbox;
    this.rotation.hidden = !this.enable_autorotate;
    const rotationLabel = this.label(this.playing ? "pause" : "play");
    this.rotationLabel.textContent = rotationLabel;
    this.rotation.dataset.playing = String(this.playing);
    this.rotation.title = rotationLabel;
    this.rotation.setAttribute("aria-label", rotationLabel);
    this.count.textContent = selected ? `${this.index + 1} / ${this.slides.length}` : "";
    if (this.dialog.open) {
      if (this.enlarge.hidden) {
        this.dialog.close();
      } else {
        const source = selected.dataset.full || selected.currentSrc || selected.src;
        this.large.dataset.original = selected.dataset.original || selected.src;
        this.large.alt = selected.alt;
        this.large.referrerPolicy = selected.referrerPolicy;
        if (this.large.getAttribute("src") !== source) this.large.src = source;
        this.largeCount.hidden = !multiple;
        this.largeCount.textContent = this.count.textContent;
      }
    }
    this.schedule();
  }

  schedule() {
    clearTimeout(this.timer);
    const run = this.slides.length > 1 && this.enable_autorotate && this.playing &&
      (this.playAtControl || (!this.hovered && !this.focused)) && !this.dialog.open && !document.hidden;
    this.count.setAttribute("aria-live", run ? "off" : "polite");
    if (run) this.timer = setTimeout(() => this.show(this.index + 1), this.autorotate_interval_ms);
  }
}

if (!customElements.get("ttrek-product-carousel")) customElements.define("ttrek-product-carousel", ProductCarousel);

export { ProductCarousel };
