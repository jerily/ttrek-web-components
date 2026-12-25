import { matchAt, quotedEnd } from "./scanner.js";

const trivia = /\s+|\/\/[^\r\n]*|\/\*[\s\S]*?(?:\*\/|$)/y;
const number = /[+-]?(?:Infinity\b|NaN\b|0[xX][\da-fA-F]+|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)/y;
const name = /[$_\p{ID_Start}][$\u200c\u200d\p{ID_Continue}]*/uy;
const literals = new Set(["true", "false", "null"]);

export function jsonTokens(source) {
  const tokens = [];
  let previous;
  let pos = 0;
  while (pos < source.length) {
    const start = pos;
    const ch = source[pos];
    const skip = matchAt(trivia, source, pos);
    if (skip) {
      pos += skip.length;
      if (ch === "/") tokens.push({ type: "comment", start, end: pos });
      continue;
    }
    let type;
    let value;
    if (ch === '"' || ch === "'") {
      type = "string";
      pos = quotedEnd(source, pos);
    } else if ((value = matchAt(number, source, pos))) {
      type = "number";
      pos += value.length;
    } else if ((value = matchAt(name, source, pos))) {
      type = literals.has(value) ? "literal" : "identifier";
      pos += value.length;
    } else {
      if ("{}[],:".includes(ch)) type = "punctuation";
      if (ch === ":" && ["string", "identifier", "literal"].includes(previous?.type)) {
        previous.type = "property";
      }
      pos++;
    }
    previous = { type, start, end: pos };
    if (type) tokens.push(previous);
  }
  return tokens.filter(token => token.type !== "identifier");
}
