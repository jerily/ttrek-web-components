import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";

test("copy the chosen reference and keep it selected when clipboard access fails", async () => {
  const { window } = new JSDOM('<html lang="fr-CA"><ttrek-copy-id>ACCT-123-456-789</ttrek-copy-id><ttrek-copy-id>T-1234</ttrek-copy-id></html>');
  for (const key of ["window", "document", "HTMLElement", "HTMLInputElement", "customElements"]) {
    globalThis[key] = window[key];
  }
  await import("../assets/clipboard/index.js");
  const references = document.querySelectorAll("ttrek-copy-id");
  const button = references[1].shadowRoot.querySelector("button");
  assert.equal(button.type, "button");
  assert.equal(button.getAttribute("aria-label"), "Copier l’identifiant");
  let copied;
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: window.navigator });
  navigator.clipboard = { writeText: async value => { copied = value; } };
  button.click();
  await Promise.resolve();
  assert.equal(copied, "T-1234");
  assert.match(references[1].shadowRoot.textContent, /Copié/);

  delete navigator.clipboard;
  document.execCommand = command => {
    assert.equal(command, "copy");
    copied = window.getSelection().toString();
    return true;
  };
  references[0].shadowRoot.querySelector("button").click();
  assert.equal(copied, "ACCT-123-456-789");
  assert.equal(window.getSelection().toString(), copied);
});
