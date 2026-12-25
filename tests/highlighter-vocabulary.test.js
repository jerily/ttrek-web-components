import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import * as words from "../assets/highlighter/words.js";
import { tclTokens } from "../assets/highlighter/tcl.js";
import { jinja2Tokens } from "../assets/highlighter/jinja2.js";
import { jsTokens } from "../assets/highlighter/javascript.js";
import { jsonTokens } from "../assets/highlighter/json.js";
import { cssTokens } from "../assets/highlighter/css.js";
import { bashTokens } from "../assets/highlighter/bash.js";

function has(tokenize, source, type, text) {
  assert.ok(tokenize(source).some(t => t.type === type && source.slice(t.start, t.end) === text), type + " in " + source);
}

test("all reference words receive their language-specific style in context", () => {
  // Catch a dropped word even if it also disappears from the loops below.
  // This fingerprint was checked against the lists exported by revision 12c8113.
  const snapshot = Object.entries(words).map(([name, group]) => [name, [...group].sort()]);
  const digest = createHash("sha256").update(JSON.stringify(snapshot)).digest("hex");
  assert.equal(digest, "281bb71c33ed51f4ad52af20cd49a0ab89c523f15bad415012692d96d1a0d9ed");
  for (const word of words.tclCommands) {
    has(tclTokens, word + " argument", "keyword", word);
    has(tclTokens, "set v [::" + word + "]", "keyword", "::" + word);
  }
  for (const [vocabulary, type] of [
    [words.jsKeywords, "keyword"], [words.jsLiterals, "literal"], [words.jsTypes, "type"],
    [words.jsGlobals, "builtin"], [words.jsVariables, "variable"],
  ]) {
    for (const word of vocabulary) has(jsTokens, word, type, word);
  }
  for (const word of words.cssTags) has(cssTokens, word + " {}", "tag", word);
  for (const word of words.cssPseudoClasses) has(cssTokens, "a:" + word + " {}", "pseudo", ":" + word);
  for (const word of words.cssPseudoElements) has(cssTokens, "p::" + word + " {}", "pseudo", "::" + word);
  for (const word of words.cssMedia) has(cssTokens, "@media (" + word + ") {}", "property", word);
  for (const word of words.cssProperties) {
    has(cssTokens, "a { " + word + ": initial }", "property", word);
    has(cssTokens, "@supports (" + word + ": initial) {}", "property", word);
  }
  for (const word of ["true", "false", "null"]) has(jsonTokens, "[" + word + "]", "literal", word);
  for (const [vocabulary, type] of [[words.bashKeywords, "keyword"], [words.bashBuiltins, "builtin"], [words.bashLiterals, "literal"]]) {
    for (const word of vocabulary) has(bashTokens, word + " arg", type, word);
  }
});

test("Jinja2 recognizes the jinja2-tcl 0.2.0 filters, tests and methods in context", () => {
  const filters = "escape e safe urlencode tojson lower upper capitalize title trim replace truncate " +
    "striptags wordcount format attr map select reject selectattr rejectattr default d sort reverse " +
    "unique groupby dictsort length first last list join batch slice int float abs round min max sum";
  const tests = "defined undefined none string number mapping sequence iterable even odd lower upper " +
    "eq equalto ne gt greaterthan ge lt lessthan le";
  const methods = "split join strip trim lower upper replace startswith endswith keys values items get";
  for (const word of filters.split(" ")) has(jinja2Tokens, "{{ x | " + word + " }}", "builtin", word);
  for (const word of tests.split(" ")) has(jinja2Tokens, "{{ x is not " + word + " }}", "builtin", word);
  for (const word of methods.split(" ")) has(jinja2Tokens, "{{ x." + word + "() }}", "builtin", word);
  const other = "{% raw %}{% import 'file' %}{{ x | custom }}{{ x is custom }}{{ x.append(y) }}{{ x.update(z) }}";
  assert.ok(!jinja2Tokens(other).some(t => t.type === "builtin" || t.type === "keyword"));
});

test("Tcl colors executable bodies inside lists, dispatch and TclOO", () => {
  const script = '::oo::class create C {method run {} {try {apply {{} {lreverse $items}}} on error {m} {throw X $m}}}';
  for (const word of ["::oo::class", "try", "apply", "lreverse", "throw"]) has(tclTokens, script, "keyword", word);
  has(tclTokens, script, "function", "run");
  for (const code of ['switch -- $x {one {lpop v} default {return}}', 'switch $x one {lpop v} default {return}']) {
    has(tclTokens, code, "keyword", "lpop");
    has(tclTokens, code, "keyword", "return");
  }
  assert.equal(tclTokens("puts {lreverse $v}").filter(t => t.type === "keyword").length, 1);
});

test("JS declarations, JSDoc, JSX and tagged templates keep nested expression context", () => {
  const code = [
    "#!/usr/bin/env node", '"use strict";', "/** @param {Point} x - input */",
    "class Canvas extends Surface { get brush() { return this.value; } }",
    "const render = (x = f(2)) => <><Box title='text'>{/x/.test(x)}</Box></>;",
    "const style = css`a { color: ${color}; width: calc(3px + 2%); }`;",
    "const htmlText = html`<b id='x'>${render(x)}</b>`; const query = gql`query { id }`;",
    "const data = {return: 4}; data.return(); using view = new Canvas();",
  ].join("\n");
  for (const [type, text] of [
    ["meta", "#!/usr/bin/env node"], ["meta", '"use strict"'], ["meta", "@param"], ["type", "{Point}"],
    ["type", "Surface"], ["function", "render"], ["parameter", "x"], ["tag", "Box"], ["attribute", "title"],
    ["regex", "/x/"], ["property", "color"], ["property", "width"], ["builtin", "calc"], ["tag", "b"],
    ["keyword", "query"], ["keyword", "using"], ["property", "return"], ["function", "return"],
  ]) has(jsTokens, code, type, text);
});

test("JSON extensions and CSS value modes match whole lexical units", () => {
  const json = "{key /* note */ : 'text', 'escaped\\'key': +Infinity, n: -0xFF, x: .5}";
  for (const [type, text] of [["property", "key"], ["comment", "/* note */"], ["property", "'escaped\\'key'"],
    ["number", "+Infinity"], ["number", "-0xFF"], ["number", ".5"]]) has(jsonTokens, json, type, text);
  const css = "@media only screen and (forced-colors: active) { .foo\\3A bar:hover[data-x='y'] { " +
    "--key: url(data:image/png;base64,abc); unicode-range: U+4??; color: #aabbccdd !important; } }";
  for (const [type, text] of [["keyword", "and"], ["selector", ".foo\\3A bar"], ["attribute", "data-x"],
    ["string", "data:image/png;base64,abc"], ["variable", "--key"], ["number", "U+4??"], ["meta", "!important"]]) {
    has(cssTokens, css, type, text);
  }
});

test("Bash handles nested substitutions and ordered, quote-sensitive heredocs", () => {
  const source = [
    "#!/usr/bin/env bash", "work() { printf '%s' \"$(dirname \"${file:-$default}\")\"; }",
    "if true; then work --color=auto; fi  # end", "echo path#literal '$unexpanded' $((16#ff + count))",
    "cat <<'RAW' <<-END", "$literal $(echo literal)", "RAW", "\t$name $(printf 'text')", "\tEND", "ls -la",
  ].join("\n");
  for (const [type, text] of [["meta", "#!/usr/bin/env bash"], ["function", "work"], ["keyword", "if"],
    ["builtin", "dirname"], ["literal", "true"], ["attribute", "--color"], ["number", "16#ff"], ["variable", "count"],
    ["variable", "$default"], ["variable", "$name"], ["string", "$literal $(echo literal)\n"], ["builtin", "ls"]]) {
    has(bashTokens, source, type, text);
  }
  const tokens = bashTokens(source);
  assert.deepEqual(tokens.filter(t => t.type === "comment").map(t => source.slice(t.start, t.end)), ["# end"]);
  assert.ok(tokens.every((t, i) => t.end > t.start && (!i || t.start >= tokens[i - 1].end)));
});
