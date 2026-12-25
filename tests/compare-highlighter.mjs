// Run against an unpacked Highlight.js checkout. Only its markup fixtures are read.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { JSDOM } from "jsdom";
import { tclTokens } from "../assets/highlighter/tcl.js";
import { jsTokens } from "../assets/highlighter/javascript.js";
import { jsonTokens } from "../assets/highlighter/json.js";
import { cssTokens } from "../assets/highlighter/css.js";
import { bashTokens } from "../assets/highlighter/bash.js";

if (!process.argv[2]) throw Error("Pass the path to a Highlight.js checkout with test/markup fixtures");

const scopes = {
  keyword: ["keyword"], literal: ["literal"], built_in: ["builtin", "type"], regexp: ["regex"], comment: ["comment"],
  meta: ["meta"], doctag: ["meta"], attr: ["attribute", "property", "variable"], attribute: ["property"],
  string: ["string"], number: ["number"], type: ["type"], symbol: ["property"], property: ["property"],
  "title function_": ["function", "builtin", "type"], "title class_": ["type", "literal"],
  "title class_ inherited__": ["type", "property"], title: ["function"], name: ["tag"],
  variable: ["variable", "parameter"], "variable language_": ["variable"], "variable constant_": ["constant"],
  "selector-tag": ["tag"], "selector-id": ["id"], "selector-class": ["selector"],
  "selector-pseudo": ["pseudo"], "selector-attr": ["attribute"],
};

// These are deliberate differences from the markup fixtures. A Tcl substitution
// inside quotes remains code. JSX expression values use their JavaScript types.
const refinements = {
  tcl: { string: ["variable", "keyword", "command", "function"], number: ["string", "variable"], keyword: ["function"] },
  javascript: { string: ["type", "property"] },
  json: { keyword: ["literal"] },
};

let count = 0;
for (const [language, scan] of Object.entries({ tcl: tclTokens, javascript: jsTokens, json: jsonTokens, css: cssTokens, bash: bashTokens })) {
  const dir = path.join(process.argv[2], "test", "markup", language);
  for (const file of readdirSync(dir).filter(name => name.endsWith(".expect.txt"))) {
    const source = readFileSync(path.join(dir, file.replace(".expect.txt", ".txt")), "utf8").trimEnd();
    const expected = JSDOM.fragment(readFileSync(path.join(dir, file), "utf8").trimEnd());
    const location = language + "/" + file;
    assert.equal(expected.textContent, source, location);
    const types = [];
    let end = 0;
    for (const token of scan(source)) {
      assert.ok(end <= token.start && token.start < token.end && token.end <= source.length, location);
      for (let i = token.start; i < token.end; i++) types[i] = token.type;
      end = token.end;
    }
    let pos = 0;
    function compare(node, scope) {
      if (node.nodeType === 3) {
        const accepted = scopes[scope];
        if (accepted) {
          for (const match of node.data.matchAll(/[\p{L}\d_]+/gu)) {
            const type = types[pos + match.index];
            assert.ok(accepted.includes(type) || refinements[language]?.[scope]?.includes(type),
              location + " at " + (pos + match.index) + " (" + match[0] + "), expected " + scope + ", got " + type);
          }
        }
        pos += node.data.length;
      } else {
        const childScope = node.className?.replace(/^hljs-/, "") || scope;
        for (const child of node.childNodes) compare(child, childScope);
      }
    }
    compare(expected);
    count++;
  }
}
console.log("Compared source ranges and token categories in " + count + " upstream markup fixtures.");
