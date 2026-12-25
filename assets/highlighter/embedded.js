import { matchAt, quotedEnd } from "./scanner.js";

// Scan literal ranges together so syntax such as an attribute string or CSS
// declaration survives interpolation. Clip the result back to those ranges.
export function embeddedTokens(source, ranges, tokenize, emit) {
  if (!ranges.length) return;
  const base = ranges[0].start;
  const pieces = [];
  for (let i = 0; i < ranges.length; i++) {
    const { start, end, placeholder = " " } = ranges[i];
    pieces.push(source.slice(start, end));
    if (i + 1 < ranges.length) {
      pieces.push(placeholder.repeat(ranges[i + 1].start - end));
    }
  }
  const inner = tokenize(pieces.join(""));
  let i = 0;
  for (const range of ranges) {
    while (i < inner.length && inner[i].start + base < range.end) {
      const token = inner[i];
      const start = Math.max(range.start, token.start + base);
      const end = Math.min(range.end, token.end + base);
      if (start < end) emit(token.type, start, end);
      if (token.end + base > range.end) break;
      i++;
    }
  }
}

export function htmlTokens(source, rawText) {
  const tokens = [];
  markup(source, 0, (type, start, end) => {
    if (start < end) tokens.push({ type, start, end });
  }, { rawText });
  return tokens;
}

// Scan one JSX element (including its descendants) or an entire tagged HTML
// template. The caller handles JavaScript expression containers inside JSX.
export function markup(source, pos, emit, { expression, rawText } = {}) {
  let levels = 0;
  let inTag = false;
  let closing = false;
  let tagName;
  while (pos < source.length) {
    const start = pos;
    if (!inTag && source.startsWith("<!--", pos)) {
      const close = source.indexOf("-->", pos + 4);
      pos = close < 0 ? source.length : close + 3;
      emit("comment", start, pos);
    } else if (source[pos] === "{" && expression) {
      pos = expression(pos);
    } else if (!inTag) {
      if (source[pos] !== "<") { pos++; continue; }
      const declaration = matchAt(/<!doctype\b[^>]*(?:>|$)/iy, source, pos);
      if (declaration) {
        pos += declaration.length;
        emit("meta", start, pos);
        continue;
      }
      const tag = matchAt(/<(\/?)(?:[\w.:-]+|(?=>))/y, source, pos);
      if (!tag) { pos++; continue; }
      closing = tag[1] === "/";
      if (!closing) levels++;
      pos += tag.length;
      const name = start + (closing ? 2 : 1);
      tagName = source.slice(name, pos).toLowerCase();
      emit("punctuation", start, name);
      emit("tag", name, pos);
      inTag = true;
    } else if (source[pos] === ">" || source.startsWith("/>", pos)) {
      const selfClosing = source[pos] === "/";
      pos += selfClosing ? 2 : 1;
      emit("punctuation", start, pos);
      if (closing || selfClosing) levels--;
      if (expression && levels === 0) return pos;
      inTag = false;
      if (!closing && !selfClosing && rawText?.has(tagName)) {
        const close = new RegExp("</" + tagName + "(?=[\\s/>])", "ig");
        close.lastIndex = pos;
        const end = close.exec(source)?.index ?? source.length;
        const tokenize = rawText.get(tagName);
        if (tokenize) {
          for (const token of tokenize(source.slice(pos, end))) {
            emit(token.type, pos + token.start, pos + token.end);
          }
        }
        pos = end;
      }
    } else if (!expression && source[pos] === "=") {
      emit("punctuation", pos, ++pos);
      pos += matchAt(/\s+/y, source, pos)?.length ?? 0;
      const value = matchAt(/[^\s"'=<>`]+/y, source, pos);
      if (value) {
        emit("string", pos, pos + value.length);
        pos += value.length;
      }
    } else if (source[pos] === '"' || source[pos] === "'") {
      const close = source.indexOf(source[pos], pos + 1);
      pos = close < 0 ? source.length : close + 1;
      emit("string", start, pos);
    } else {
      const attr = matchAt(/[-\w.:]+/y, source, pos);
      pos += attr?.length ?? 1;
      if (attr) emit("attribute", start, pos);
    }
  }
  return pos;
}

const gqlKeywords = new Set("query mutation subscription type enum directive scalar input interface schema union extend implements fragment on".split(" "));

export function graphqlTokens(source) {
  const tokens = [];
  let pos = 0;
  while (pos < source.length) {
    const start = pos;
    let type;
    if (source.startsWith('"""', pos)) {
      pos += 3;
      while (pos < source.length && !source.startsWith('"""', pos)) {
        pos += source.startsWith('\\"""', pos) ? 4 : 1;
      }
      pos = Math.min(pos + 3, source.length);
      type = "string";
    } else if (source[pos] === '"') {
      type = "string";
      pos = quotedEnd(source, pos);
    } else {
      const word = matchAt(/#[^\n\r]*|[$@]?[_a-zA-Z]\w*|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|\s+/y, source, pos) || source[pos];
      pos += word.length;
      if (word[0] === "#") type = "comment";
      else if (/^[$@]/.test(word)) type = "variable";
      else if (gqlKeywords.has(word)) type = "keyword";
      else if (/^(true|false|null)$/.test(word)) type = "literal";
      else if (/^-?\d/.test(word)) type = "number";
      else if (/^[A-Z]/.test(word)) type = "type";
      else if (/^[_a-z]/.test(word) && matchAt(/\s*:/y, source, pos)) type = "property";
      else if ("{}()[]:!=".includes(word)) type = "punctuation";
    }
    if (type) tokens.push({ type, start, end: pos });
  }
  return tokens;
}
