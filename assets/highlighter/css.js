import { matchAt, quotedEnd } from "./scanner.js";
import { cssMedia, cssProperties, cssPseudoClasses, cssPseudoElements, cssTags } from "./words.js";

const dimension = /[+-]?(?:\d*\.\d+|\d+)(?:[eE][+-]?\d+)?(?:%|[a-zA-Z]+)?/y;
const unicodeRange = /U\+(?:[\da-f?]{1,6})(?:-[\da-f]{1,6})?/iy;
const trivia = /\s+|\/\*[\s\S]*?(?:\*\/|$)/y;
const escape = /\\(?:[\da-f]{1,6}(?:\r\n|[\t\n\f\r ])?|[^\r\n\f])/iy;
const namePart = /[-\w\u0080-\uFFFF]+/y;
const modifiers = new Set(["and", "or", "not", "only"]);

function nameEnd(source, pos) {
  while (pos < source.length) {
    const part = matchAt(namePart, source, pos) || matchAt(escape, source, pos);
    if (!part) break;
    pos += part.length;
  }
  return pos;
}

function cssName(text) {
  return text.replace(/\\([\da-f]{1,6})(?:\r\n|[\t\n\f\r ])?|\\(.)/gi, (_, hex, ch) => {
    if (!hex) return ch;
    const value = parseInt(hex, 16);
    return value > 0 && value <= 0x10ffff ? String.fromCodePoint(value) : "\uFFFD";
  }).toLowerCase();
}

// The delimiter settles the ambiguity between declarations and nested selectors.
function classify(statement, rule, inBlock, tokens) {
  const syntax = statement.filter(token => token.type !== "comment");
  const [first, second] = syntax;
  const atRule = first?.text.startsWith("@");
  const declaration = !rule && second?.text === ":" &&
    (inBlock || cssProperties.has(cssName(first.text)) || first.text.startsWith("--"));
  let index = 0;
  let attribute = false;
  for (const token of statement) {
    let { type, start } = token;
    if (type !== "comment") index++;
    const next = syntax[index];
    const previous = syntax[index - 2];
    const text = token.text;
    if (text === "[") attribute = true;
    if (text === "]") attribute = false;
    if (type === "word") {
      const name = cssName(text);
      if (text.startsWith("@")) type = "keyword";
      else if (name.startsWith("--")) type = "variable";
      else if (declaration && token === first) type = "property";
      else if (declaration && /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/.test(name)) type = "number";
      else if (declaration && text.startsWith("#")) type = undefined;
      else if (declaration) type = next?.text === "(" ? "builtin" : "literal";
      else if ((previous?.text === ":" || previous?.text === "::") && previous.end === start &&
               (cssPseudoClasses.has(name) || cssPseudoElements.has(name))) {
        type = "pseudo";
        start = previous.start;
      } else if (atRule && modifiers.has(name)) type = "keyword";
      else if (atRule && (cssMedia.has(name) || cssProperties.has(name) || next?.text === ":")) type = "property";
      else if (attribute) type = "attribute";
      else if (atRule) type = undefined;
      else if (cssTags.has(name) || name === "from" || name === "to") type = "tag";
      else type = text.startsWith("#") ? "id" : "selector";
    }
    if (type) tokens.push({ type, start, end: token.end });
  }
}

export function cssTokens(source) {
  const tokens = [];
  let statement = [];
  let depth = 0;
  let grouped = 0;
  let pos = 0;
  function add(type, start, end) {
    statement.push({ type, text: source.slice(start, end), start, end });
  }
  while (pos < source.length) {
    const start = pos;
    const ch = source[pos];
    const skip = matchAt(trivia, source, pos);
    if (skip) {
      pos += skip.length;
      if (ch === "/") add("comment", start, pos);
      continue;
    }
    if (!grouped && "{};".includes(ch)) {
      classify(statement, ch === "{", depth > 0, tokens);
      statement = [];
      if (ch === "{") depth++;
      if (ch === "}" && depth > 0) depth--;
      pos++;
      continue;
    }

    let type;
    let value;
    if (ch === "'" || ch === '"') {
      type = "string";
      pos = quotedEnd(source, pos);
    } else if ((value = matchAt(unicodeRange, source, pos) || matchAt(dimension, source, pos))) {
      type = "number";
      pos += value.length;
    } else if ((value = matchAt(/!\s*important\b/iy, source, pos))) {
      type = "meta";
      pos += value.length;
    } else if (/[-\w\\@#.\u0080-\uFFFF]/.test(ch)) {
      const prefix = "@#.".includes(ch) ? 1 : 0;
      pos = nameEnd(source, pos + prefix);
      if (pos > start + prefix) type = "word";
      else pos = start + 1;
      if (source[pos] === "(" && /^(url|data-uri)$/i.test(source.slice(start, pos))) {
        add("builtin", start, pos);
        pos++;
        pos += matchAt(/\s+/y, source, pos)?.length ?? 0;
        const body = pos;
        if (source[pos] === '"' || source[pos] === "'") pos = quotedEnd(source, pos);
        else pos += matchAt(/(?:\\[\s\S]|[^)\\])+/y, source, pos)?.length ?? 0;
        if (pos > body) add("string", body, pos);
        pos += matchAt(/\s+/y, source, pos)?.length ?? 0;
        if (source[pos] === ")") pos++;
        continue;
      }
    } else {
      if (ch === "(" || ch === "[") grouped++;
      if ((ch === ")" || ch === "]") && grouped > 0) grouped--;
      pos += source.startsWith("::", pos) ? 2 : 1;
    }
    add(type, start, pos);
  }
  classify(statement, false, depth > 0, tokens);
  return tokens;
}
