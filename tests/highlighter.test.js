import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { bashTokens } from "../assets/highlighter/bash.js";
import { tclTokens } from "../assets/highlighter/tcl.js";
import { jinja2Tokens } from "../assets/highlighter/jinja2.js";
import { jsTokens } from "../assets/highlighter/javascript.js";
import { jsonTokens } from "../assets/highlighter/json.js";
import { cssTokens } from "../assets/highlighter/css.js";

function groups(tokenize, source) {
  const values = {};
  let end = 0;
  for (const token of tokenize(source)) {
    assert.ok(end <= token.start && token.start < token.end && token.end <= source.length);
    end = token.end;
    (values[token.type] ??= []).push(source.slice(token.start, token.end));
  }
  return values;
}

test("Tcl tracks command starts, literal data, expression and script bodies", () => {
  const source = [
    "# continued\\", "still a comment", "proc greet {name} {",
    '  if {$name ne ""} {puts "hi [string toupper $name]"} else {puts #hello}; # done',
    '  foreach x {a b} {tool writefile $x {puts $name; # text}}',
    '  puts $::env($key)\\;literal; set n 12', "}",
  ].join("\n");
  const t = groups(tclTokens, source);
  assert.deepEqual(t.comment, ["# continued\\\nstill a comment", "# done"]);
  assert.deepEqual(t.command, ["tool"]);
  assert.deepEqual(t.keyword, ["proc", "if", "puts", "string", "else", "puts", "foreach", "puts", "set"]);
  assert.deepEqual(t.variable, ["$name", "$name", "$x", "$::env", "(", "$key", ")"]);
  assert.ok(t.string.includes("{puts $name; # text}"));
  assert.deepEqual(t.number, ["12"]);
});

test("Jinja2 preserves HTML around adjacent statements, same-quote calls and unquoted URLs", () => {
  const t = groups(jinja2Tokens, [
    '<!doctype html><input{% if join %} required{% endif %} placeholder="{{ widget("team:code") }}" name="invite">',
    '<a href=/item/{{\n item.id\n }}/edit>{{ item.title | escape }}</a>',
    '<script>const rows = {{ items | tojson }};</script>',
    '<style>.price {color: {{ color }};}</style>',
  ].join("\r\n"));
  assert.deepEqual(t.tag, ["input", "a", "a", "script", "script", "style", "style"]);
  assert.deepEqual(t.attribute, ["required", "placeholder", "name", "href"]);
  assert.deepEqual(t.string, ['"', '"team:code"', '"', '"invite"', "/item/", "/edit"]);
  assert.deepEqual(t.keyword, ["if", "endif", "const"]);
  assert.deepEqual(t.function, ["widget"]);
  assert.deepEqual(t.builtin, ["escape", "tojson"]);
  assert.deepEqual(t.variable, ["join", "item", "item", "items", "color"]);
  assert.deepEqual(t.property, ["id", "title", "color"]);
  assert.deepEqual(t.selector, [".price"]);
});

test("Jinja2 distinguishes object braces, escaped strings, comments and tag delimiters", () => {
  const t = groups(jinja2Tokens, [
    '{#- <b>{{ ignored }}</b>\n{% if hidden %} -#}',
    '{{- {"message": "a \\" }} {{ <hr>", "data": {"v": items[-2:]}}}}<p>Next</p>',
    '{%- if ok -%}{{ (-3) ** 2 // 4 % 2 -}}{% endif %}',
  ].join("\n"));
  assert.deepEqual(t.comment, ['{#- <b>{{ ignored }}</b>\n{% if hidden %} -#}']);
  assert.deepEqual(t.meta, ["{{-", "}}", "{%-", "-%}", "{{", "-}}", "{%", "%}"]);
  assert.deepEqual(t.tag, ["p", "p"]);
  assert.deepEqual(t.string, ['"message"', '"a \\" }} {{ <hr>"', '"data"', '"v"']);
  assert.deepEqual(t.number, ["2", "3", "2", "4", "2"]);
  assert.deepEqual(t.operator, [":", ":", ":", "-", ":", "-", "**", "//", "%"]);
});

test("Jinja2 tracks macro calls, inheritance, filtered loops, captures and test names", () => {
  const t = groups(jinja2Tokens, [
    '{% extends "base.jinja" %}{% block body %}{{ super() }}{% include "widgets.jinja" %}',
    '{% macro names(items) %}{% for k, v in items.items() if v is\n not none %}',
    '{{ loop.index0 }}{{ loop.length }}{{ caller(v) }}{% else %}Empty{% endfor %}{% endmacro %}',
    '{% call(p) names(products) %}{{ p.title if p.stock is ge(1) else "none" }}{% endcall %}',
    '{% set heading | trim | upper %}{{ products |\n map(attribute="title") | join(", ") }}{% endset %}',
    '{{ range(3) if true else [false, null, none] }}{% endblock body %}',
  ].join("\n"));
  assert.deepEqual(t.function, ["body", "names", "names", "body"]);
  assert.deepEqual(t.builtin, ["super", "items", "none", "caller", "ge", "trim", "upper", "map", "join", "range"]);
  assert.deepEqual(t.parameter, ["attribute"]);
  assert.deepEqual(t.constant, ["index0", "length"]);
  assert.deepEqual(t.literal, ["true", "false", "null", "none"]);
  assert.deepEqual(t.keyword, ["extends", "block", "include", "macro", "for", "if", "else", "endfor", "endmacro",
    "call", "if", "else", "endcall", "set", "endset", "if", "else", "endblock"]);
});

test("JS distinguishes regex from division and resumes nested templates", () => {
  const html = groups(jsTokens, 'html`<a href=${url} title="Open">Link</a>`');
  assert.deepEqual(html.attribute, ["href", "title"]);
  const source = "const ratio = a / b / 2; // ratio\nif (ratio) /[a-z/]+/gi.test('a'); " +
    "return `outer ${`inner ${ratio / 2}`} end`; /* ok */ true";
  const t = groups(jsTokens, source);
  assert.deepEqual(t.regex, ["/[a-z/]+/gi"]);
  assert.deepEqual(t.comment, ["// ratio", "/* ok */"]);
  assert.deepEqual(t.number, ["2", "2"]);
  assert.deepEqual(t.keyword, ["const", "if", "return"]);
  assert.deepEqual(t.literal, ["true"]);
  assert.ok(t.string.includes(" end"));
});

test("JSON recognizes escaped keys, string values, literals and exponents", () => {
  const t = groups(jsonTokens, '{"say\\"hi" : "<b>&", "a":[-2.5e+4,true,false,null]}');
  assert.deepEqual(t.punctuation, ["{", ":", ",", ":", "[", ",", ",", ",", "]", "}"]);
  delete t.punctuation;
  assert.deepEqual(t, {
    property: ['"say\\"hi"', '"a"'], string: ['"<b>&"'], number: ["-2.5e+4"],
    literal: ["true", "false", "null"],
  });
});

test("CSS distinguishes selectors from colors in nested rules", () => {
  const t = groups(cssTokens, '@media screen { #abc:hover { /* ink */ color: #abc; & .tip { content: "x;y"; width: calc(3px + 2%); } } }');
  assert.deepEqual(t.keyword, ["@media"]);
  assert.deepEqual(t.selector, [".tip"]);
  assert.deepEqual(t.id, ["#abc"]);
  assert.deepEqual(t.pseudo, [":hover"]);
  assert.deepEqual(t.property, ["color", "content", "width"]);
  assert.deepEqual(t.number, ["#abc", "3px", "2%"]);
  assert.deepEqual(t.comment, ["/* ink */"]);
  assert.deepEqual(t.string, ['"x;y"']);
});

test("the element upgrades, updates and reconnects without changing source text", async () => {
  const { window } = new JSDOM('<ttrek-highlighter language="tcl"><pre><code>puts &lt;b&gt;</code></pre></ttrek-highlighter>');
  for (const key of ["document", "HTMLElement", "customElements", "MutationObserver"]) globalThis[key] = window[key];
  await import("../assets/highlighter/index.js");
  const element = document.querySelector("ttrek-highlighter");
  const code = element.querySelector("code");
  assert.equal(code.querySelector(".hl-keyword").textContent, "puts");
  for (const [language, source] of [
    ["tcl", '\tputs "<b> & 雪 $foo [broken\r\n'],
    ["jinja2", '<b title="{{ widget("雪") }}">{{ user.name|escape }}</b>'],
    ["jinja", '<b>{{ "unfinished\\'],
    ["j2", '<b>{{ value }}</b>{# unfinished'],
    ["js", 'const s = `<b> & 雪 ${2\n'],
    ["json", '{"雪":"<b> &\\'],
    ["bash", 'echo "<b> & 雪 $value'],
    ["css", 'b::before { content: "<b> & 雪'],
  ]) {
    element.setAttribute("language", language);
    code.textContent = source;
    await Promise.resolve();
    assert.equal(code.textContent, source);
    assert.ok(code.querySelector("span"));
    assert.equal(code.querySelector("b"), null);
    if (["jinja2", "jinja", "j2"].includes(language)) {
      assert.equal(code.querySelector(".hl-tag").textContent, "b");
      assert.equal(code.querySelector(".hl-meta").textContent, "{{");
    }
  }
  element.remove();
  code.textContent = "puts " + "[".repeat(2000) + "incomplete";
  element.setAttribute("language", "tcl");
  const original = code.textContent;
  document.body.append(element);
  assert.equal(code.textContent, original);
  assert.equal(code.querySelector(".hl-keyword").textContent, "puts");
  element.setAttribute("language", "unknown");
  assert.equal(code.textContent, original);
  assert.equal(code.children.length, 0);
  window.close();
});
