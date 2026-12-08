import ClipboardJS from "clipboard";

export { ClipboardJS };

// Keep the server-rendered identifier selectable even before the module loads.
class CopyId extends HTMLElement {
  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "📋";
    const status = document.createElement("span");
    status.setAttribute("role", "status");
    root.append(document.createElement("slot"), " ", button, status);
    this.button = button;
    button.addEventListener("click", async () => {
      const value = this.textContent.trim();
      status.textContent = "";
      try {
        await navigator.clipboard.writeText(value);
        status.textContent = " " + this.message("copied", "Copied", "Copié");
      } catch {
        // clipboard.js selects the visible text and attempts a legacy copy.
        // Leave the selection available if the browser blocks clipboard access.
        ClipboardJS.copy(this);
        status.textContent = " " + this.message("selected", "Selected for copying", "Sélectionné pour la copie");
      }
    });
  }

  message(key, english, french) {
    return this.dataset[key] || (/^fr\b/i.test(document.documentElement.lang) ? french : english);
  }

  connectedCallback() {
    const label = this.message("label", "Copy ID", "Copier l’identifiant");
    this.button.title = label;
    this.button.setAttribute("aria-label", label);
  }
}

if (!customElements.get("ttrek-copy-id")) customElements.define("ttrek-copy-id", CopyId);
