import { cssTokens } from "./css.js";
import { embeddedTokens, graphqlTokens, htmlTokens, markup } from "./embedded.js";
import { commentTokens, matchAt, quotedEnd } from "./scanner.js";
import { jsGlobals, jsKeywords, jsLiterals, jsTypes, jsVariables } from "./words.js";

const beforeOperand = new Set("await case delete do else in instanceof new of return throw typeof void yield".split(" "));
const beforeCondition = new Set(["catch", "for", "if", "switch", "while", "with"]);
const taggedTemplates = new Map([["html", htmlTokens], ["css", cssTokens], ["gql", graphqlTokens]]);
const identifier = /[$_\p{ID_Start}][$\u200c\u200d\p{ID_Continue}]*/uy;
const number = /(?:0[xX][\da-fA-F](?:_?[\da-fA-F])*n?|0[bB][01](?:_?[01])*n?|0[oO][0-7](?:_?[0-7])*n?|\d(?:_?\d)*n|(?:\d(?:_?\d)*(?:\.(?:\d(?:_?\d)*)?)?|\.\d(?:_?\d)*)(?:[eE][+-]?\d(?:_?\d)*)?)(?![$\w])/y;
const regexLiteral = /\/(?:\\[^\r\n]|\[(?:\\[^\r\n]|[^\]\\\r\n])*\]|[^[/\\\r\n])+\/[a-z]*/iy;
const trivia = /\s+|\/\/[^\r\n\u2028\u2029]*|\/\*[\s\S]*?(?:\*\/|$)/y;

// Classify identifiers after pairing delimiters. This also handles declarations
// whose arrow appears after nested parameter defaults or destructuring.
function classify(syntax) {
  function parameters(open, close) {
    for (let i = open + 1; i < close; i++) {
      const token = syntax[i];
      if (token.kind === "name" && !token.type) token.type = "parameter";
      if (token.text === "=") {
        while (i + 1 < close && syntax[i + 1].text !== ",") {
          i++;
          if (syntax[i].pair > i) i = syntax[i].pair;
        }
      }
    }
  }

  for (let i = 0; i < syntax.length; i++) {
    const token = syntax[i];
    const word = token.text;
    const prev = syntax[i - 1]?.text;
    const next = syntax[i + 1]?.text;
    if (word === "=>") {
      let start = i - 1;
      if (prev === ")" && syntax[start].pair !== undefined) {
        start = syntax[start].pair;
        parameters(start, i - 1);
      } else if (syntax[start]?.kind === "name") syntax[start].type = "parameter";
      if (syntax[start - 1]?.text === "async") start--;
      if (syntax[start - 1]?.text === "=" && syntax[start - 2]?.kind === "name") syntax[start - 2].type = "function";
    }
    if (word === "(" && token.pair !== undefined &&
        (prev === "function" || syntax[token.pair + 1]?.text === "{" && !beforeCondition.has(prev))) {
      parameters(i, token.pair);
    }
    const key = next === ":" && (!prev || ["{", ",", ";", "("].includes(prev));
    if (token.kind === "string" && key) token.type = "property";
    if (token.kind !== "name") continue;
    if (key) token.type = "property";
    else if (prev === "." || prev === "?." || prev === "#") token.type = next === "(" ? "function" : "property";
    else if (prev === "class" || prev === "extends" || prev === "new") token.type = "type";
    else if ((word === "get" || word === "set") && syntax[i + 1]?.kind === "name" && syntax[i + 2]?.text === "(") token.type = "keyword";
    else if (jsKeywords.has(word)) token.type = "keyword";
    else if (jsLiterals.has(word)) token.type = "literal";
    else if (jsVariables.has(word)) token.type = "variable";
    else if (jsTypes.has(word)) token.type = "type";
    else if (jsGlobals.has(word)) token.type = "builtin";
    else if (next === "(" || prev === "function") token.type = "function";
    else if (/^[A-Z][A-Z_0-9]+$/.test(word)) token.type = "constant";
    else if (/^[A-Z].*[a-z]/.test(word)) token.type = "type";
  }
}

function docComment(text, offset, emit) {
  let pos = 0;
  for (const match of text.matchAll(/(@[A-Za-z]+)(?:[ \t]+(\{[^}\n]*\}))?(?:[ \t]+([\w$.-]+)(?=[ \t]*(?:-|[\r\n]))|)/g)) {
    emit("comment", offset + pos, offset + match.index);
    pos = match.index;
    for (const [type, value] of [["meta", match[1]], ["type", match[2]], ["variable", match[3]]]) {
      if (!value) continue;
      const start = text.indexOf(value, pos);
      emit("comment", offset + pos, offset + start);
      pos = start + value.length;
      emit(type, offset + start, offset + pos);
    }
  }
  emit("comment", offset + pos, offset + text.length);
}

export function jsTokens(source) {
  const tokens = [];
  let pos = 0;
  const depthLimit = Symbol();

  function emit(type, start, end) {
    const token = { type, start, end };
    if (end > start) tokens.push(token);
    return token;
  }

  function interpolation(depth) {
    emit("operator", pos, pos + 1);
    pos++;
    code(depth + 1);
    if (source[pos] === "}") emit("operator", pos, ++pos);
    return pos;
  }

  function template(tag, depth) {
    const ranges = [];
    const nested = taggedTemplates.get(tag);
    emit("string", pos, ++pos);
    let start = pos;
    while (pos < source.length) {
      if (source[pos] === "\\") { pos = Math.min(pos + 2, source.length); continue; }
      if (source[pos] !== "`" && !source.startsWith("${", pos)) { pos++; continue; }
      if (nested) ranges.push({ start, end: pos, placeholder: tag === "html" ? "x" : " " });
      else emit("string", start, pos);
      if (source[pos] === "`") {
        emit("string", pos, ++pos);
        if (nested) embeddedTokens(source, ranges, nested, emit);
        return;
      }
      emit("operator", pos, ++pos);
      interpolation(depth);
      start = pos;
    }
    if (nested) embeddedTokens(source, [...ranges, { start, end: pos }], nested, emit);
    else emit("string", start, pos);
  }

  function code(depth) {
    if (depth > 100) throw depthLimit;
    const syntax = [];
    const opens = [];
    let braces = 0;
    let expectOperand = true;
    while (pos < source.length) {
      const start = pos;
      const ch = source[pos];
      if (depth && ch === "}" && !braces) break;
      const skip = matchAt(trivia, source, pos);
      if (skip) {
        pos += skip.length;
        if (skip.startsWith("/**")) docComment(skip, start, emit);
        else if (ch === "/") commentTokens(source, start, pos, emit);
        continue;
      }
      const prev = syntax.at(-1)?.text;
      let text = ch;
      let kind;
      let type;
      let token;
      if (ch === "#" && !pos && source[1] === "!") {
        pos += matchAt(/#![^\r\n]*/y, source, pos).length;
        emit("meta", start, pos);
        continue;
      } else if (ch === "`") {
        template(prev, depth);
        expectOperand = false;
      } else if (ch === "'" || ch === '"') {
        kind = "string";
        pos = quotedEnd(source, pos);
        text = source.slice(start, pos);
        type = /^(['"])use (strict|asm)\1$/.test(text) && (!prev || prev === "{" || prev === ";") ? "meta" : "string";
        expectOperand = false;
      } else if (ch === "<" && expectOperand && matchAt(/<(?:>|[\w.:-]+(?=[\s/>])(?!\s*(?:=|extends\b)))/y, source, pos)) {
        pos = markup(source, pos, emit, { expression(start) { pos = start; return interpolation(depth); } });
        expectOperand = false;
      } else if ((text = matchAt(identifier, source, pos))) {
        kind = "name";
        pos += text.length;
        expectOperand = beforeOperand.has(text) && prev !== "." && prev !== "?.";
      } else if ((text = matchAt(number, source, pos))) {
        pos += text.length;
        type = "number";
        expectOperand = false;
      } else if (ch === "/" && expectOperand && (text = matchAt(regexLiteral, source, pos))) {
        pos += text.length;
        type = "regex";
        expectOperand = false;
      } else {
        text = matchAt(/=>|\?\.|\+\+|--|\.\.\./y, source, pos) || ch;
        pos += text.length;
        if (ch === "{") braces++;
        if (ch === "}") braces--;
        if (text !== "++" && text !== "--") expectOperand = ![".", "?.", ")", "]", "}"].includes(text);
      }

      if (type || kind) token = emit(type, start, pos);
      else token = {};
      token.text = text;
      token.kind = kind;
      if (["(", "[", "{"].includes(text)) opens.push(syntax.length);
      else if ([")", "]", "}"].includes(text) && opens.length) {
        const open = opens.pop();
        syntax[open].pair = syntax.length;
        token.pair = open;
        if (text === ")") expectOperand = beforeCondition.has(syntax[open - 1]?.text);
      }
      syntax.push(token);
    }
    classify(syntax);
  }

  try { code(0); } catch (error) { if (error !== depthLimit) throw error; }
  return tokens.filter(token => token.type).sort((a, b) => a.start - b.start);
}
