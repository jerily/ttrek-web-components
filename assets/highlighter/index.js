import { tclTokens } from "./tcl.js";
import { jinja2Tokens } from "./jinja2.js";
import { jsTokens } from "./javascript.js";
import { jsonTokens } from "./json.js";
import { bashTokens } from "./bash.js";
import { cssTokens } from "./css.js";

const languages = new Map([
  ["tcl", tclTokens], ["tk", tclTokens],
  ["jinja2", jinja2Tokens], ["jinja", jinja2Tokens], ["j2", jinja2Tokens],
  ["js", jsTokens], ["javascript", jsTokens], ["jsx", jsTokens], ["mjs", jsTokens], ["cjs", jsTokens],
  ["json", jsonTokens], ["jsonc", jsonTokens], ["json5", jsonTokens],
  ["css", cssTokens],
  ["bash", bashTokens], ["sh", bashTokens], ["zsh", bashTokens],
]);

class Highlighter extends HTMLElement {
  static observedAttributes = ["language"];

  connectedCallback() {
    this.observer = new MutationObserver(() => this.render());
    this.render();
  }

  disconnectedCallback() {
    this.observer.disconnect();
  }

  attributeChangedCallback() {
    if (this.isConnected && this.observer) this.render();
  }

  render() {
    this.observer.disconnect();
    const code = this.querySelector(":scope > pre > code");
    if (code) {
      const source = code.textContent;
      const tokenize = languages.get(this.getAttribute("language")?.trim().toLowerCase());
      const fragment = this.ownerDocument.createDocumentFragment();
      let pos = 0;
      for (const { type, start, end } of tokenize?.(source) ?? []) {
        if (pos < start) fragment.append(source.slice(pos, start));
        const span = this.ownerDocument.createElement("span");
        span.className = "hl-" + type;
        span.textContent = source.slice(start, end);
        fragment.append(span);
        pos = end;
      }
      if (pos < source.length) fragment.append(source.slice(pos));
      code.replaceChildren(fragment);
    }
    this.observer.observe(this, { childList: true, subtree: true, characterData: true });
  }
}

if (!customElements.get("ttrek-highlighter")) customElements.define("ttrek-highlighter", Highlighter);
