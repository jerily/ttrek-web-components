// Return the first offset after a quoted token, including an optional closing quote.
export function quotedEnd(source, start, multiline = false) {
  const quote = source[start];
  let pos = start + 1;
  while (pos < source.length) {
    const ch = source[pos];
    if (!multiline && (ch === "\n" || ch === "\r")) break;
    pos++;
    if (ch === quote) break;
    if (ch === "\\") {
      if (source.startsWith("\r\n", pos)) pos++;
      if (pos < source.length) pos++;
    }
  }
  return pos;
}

// Sticky patterns only match at the cursor. Unclassified gaps are rendered as text.
export function matchAt(pattern, source, pos) {
  pattern.lastIndex = pos;
  return pattern.exec(source)?.[0];
}

// Keep common documentation markers visible inside ordinary comments.
export function commentTokens(source, start, end, emit) {
  let segment = start;
  const markers = /\b(?:TODO|FIXME|NOTE|BUG|XXX|HACK|OPTIMIZE):/g;
  for (const match of source.slice(start, end).matchAll(markers)) {
    const pos = start + match.index;
    emit("comment", segment, pos);
    segment = pos + match[0].length;
    emit("meta", pos, segment);
  }
  emit("comment", segment, end);
}
