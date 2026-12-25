import { cssTokens } from "./css.js";
import { embeddedTokens, htmlTokens } from "./embedded.js";
import { jsTokens } from "./javascript.js";
import { matchAt, quotedEnd } from "./scanner.js";

// jinja2-tcl 0.2.0, matching jerily/vscode-jinja2-highlighter.
const words = text => new Set(text.trim().split(/\s+/));
const statements = words("if elif else endif set endset for endfor macro endmacro call endcall block endblock extends include");
const filters = words(`
escape e safe urlencode tojson lower upper capitalize title trim replace truncate striptags wordcount
format attr map select reject selectattr rejectattr default d sort reverse unique groupby dictsort
length first last list join batch slice int float abs round min max sum
`);
const tests = words(`
defined undefined none string number mapping sequence iterable even odd lower upper
eq equalto ne gt greaterthan ge lt lessthan le
`);
const methods = words("split join strip trim lower upper replace startswith endswith keys values items get");
const rawText = new Map([["script", jsTokens], ["style", cssTokens], ["textarea", null], ["title", null]]);

function identifier(word, statement, previous, before, next) {
  if (previous === ".") {
    if (before === "loop" && /^(index0?|length|first|last)$/.test(word)) return "constant";
    return next === "(" && methods.has(word) ? "builtin" : "property";
  }
  if (previous === "|" && filters.has(word)) return "builtin";
  if ((previous === "is" || previous === "not" && before === "is") && tests.has(word)) return "builtin";
  if (statement && /^(macro|block|endblock)$/.test(previous)) return "function";
  if (statement && statements.has(word) || word === "if" || word === "else") return "keyword";
  if (/^(in|and|or|not|is)$/.test(word)) return "operator";
  if (/^(true|false|none|null)$/.test(word)) return "literal";
  if (next === "(") return /^(range|caller|super)$/.test(word) ? "builtin" : "function";
  return next === "=" ? "parameter" : "variable";
}

export function jinja2Tokens(source) {
  const tokens = [];
  const ranges = [];
  let pos = 0;
  function emit(type, start, end) {
    tokens.push({ type, start, end });
  }

  function expression(statement) {
    const close = statement ? "%}" : "}}";
    let braces = 0;
    let previous, before;
    while (pos < source.length) {
      const start = pos;
      const ch = source[pos];
      if (!braces && source.startsWith(close, pos + (ch === "-" ? 1 : 0))) {
        pos += ch === "-" ? 3 : 2;
        emit("meta", start, pos);
        return;
      }
      const space = matchAt(/\s+/y, source, pos);
      if (space) { pos += space.length; continue; }
      let word, type;
      if (ch === "'" || ch === '"') {
        pos = quotedEnd(source, pos, true);
        type = "string";
      } else if ((word = matchAt(/[A-Za-z_]\w*/y, source, pos))) {
        pos += word.length;
        const next = matchAt(/\s*(?:\(|=(?!=))/y, source, pos)?.trim();
        type = identifier(word, statement, previous, before, next);
      } else if ((word = matchAt(/(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?/y, source, pos))) {
        pos += word.length;
        type = "number";
      } else {
        // An object can end directly before the output delimiter, as in {{ {'a':1}}}.
        if (ch === "{") braces++;
        if (ch === "}" && braces) braces--;
        word = matchAt(/==|!=|<=|>=|\*\*|\/\/|[-+*/%~?:=<>|]/y, source, pos);
        if (word) type = "operator";
        else if ("()[]{},.".includes(ch)) type = "punctuation";
        pos += word?.length ?? 1;
      }
      if (type) emit(type, start, pos);
      before = previous;
      previous = word ?? ch;
    }
  }

  // Read template tags before HTML so quotes and angle brackets within a
  // Jinja expression never close an HTML attribute or start a new element.
  const opening = /\{[{%#]-?/g;
  let match;
  while ((match = opening.exec(source))) {
    const start = match.index;
    const kind = source[start + 1];
    // Output can be part of an unquoted URL. Statements can separate attributes.
    ranges.push({ start: pos, end: start, placeholder: kind === "{" ? "x" : " " });
    pos = opening.lastIndex;
    if (kind === "#") {
      const end = source.indexOf("#}", pos);
      pos = end < 0 ? source.length : end + 2;
      emit("comment", start, pos);
    } else {
      emit("meta", start, pos);
      expression(kind === "%");
    }
    opening.lastIndex = pos;
  }
  ranges.push({ start: pos, end: source.length });
  embeddedTokens(source, ranges, body => htmlTokens(body, rawText), emit);
  return tokens.sort((a, b) => a.start - b.start);
}
