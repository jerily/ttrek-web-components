import { requiresSourceMode, imageSyntax } from "./index.js";
export { setupMarkdownEditor } from "./index.js";

// A catalog keeps compact textareas even after its rich dialog closes.
export function watchCatalogAttachments(form) {
  const picker = form.querySelector('[data-file-selection][name="attachment"]')?.closest("[data-files-picker]");
  const feedback = form.querySelector("[data-image-feedback]");
  const known = new Set();
  function selectedURLs() {
    const selected = new Set();
    for (const row of form.querySelectorAll("[data-attached-file]")) {
      known.add(row.dataset.url);
      if (!row.querySelector('[name="remove_attachment"]')?.checked) selected.add(row.dataset.url);
    }
    for (const file of picker?.getSelectedFiles?.() || []) {
      known.add(file.url);
      selected.add(file.url);
    }
    return selected;
  }
  selectedURLs();
  form.addEventListener("change", () => { selectedURLs(); feedback.hidden = true; });
  form.addEventListener("submit", event => {
    const selected = selectedURLs();
    if (selected.size === known.size) return;
    for (const field of form.querySelectorAll("textarea[data-format]")) {
      if (requiresSourceMode(field.value, known)) continue;
      for (const match of field.value.matchAll(new RegExp(imageSyntax, "g"))) {
        if (known.has(match[2]) && !selected.has(match[2])) {
          event.preventDefault();
          feedback.hidden = false;
          feedback.focus();
          return;
        }
      }
    }
  });
}
