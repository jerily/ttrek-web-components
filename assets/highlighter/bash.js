import { commentTokens, matchAt } from "./scanner.js";
import { bashBuiltins, bashKeywords, bashLiterals } from "./words.js";

const parameter = /\$(?:[a-zA-Z_]\w*|[0-9@*#?$!_-])/y;
const boundary = /[\t \r\n;&|<>()]/;
const control = /;;&|;;|;&|&&|\|\||\|&|[;&|()]/y;
const redirects = /(?:\d+|&)?(?:<<<|>>|<>|>&|<&|>\||[<>])/y;
const nextCommand = new Set("if then else elif while until do time coproc ! {".split(" "));

export function bashTokens(source) {
  const tokens = [];
  let pos = 0;
  const depthLimit = Symbol();
  function emit(type, start, end = pos) {
    if (start < end) tokens.push({ type, start, end });
  }

  function expansion(end, depth) {
    if (depth > 100) throw depthLimit;
    const start = pos;
    const ch = source[pos];
    if (source.startsWith("$((", pos)) {
      pos += 3;
      emit("operator", start);
      arithmetic(end, depth + 1);
    } else if (source.startsWith("$(", pos) || ch === "`") {
      const close = ch === "`" ? "`" : ")";
      pos += ch === "`" ? 1 : 2;
      emit("operator", start);
      shell(close, end, depth + 1);
    } else if (source.startsWith("${", pos)) {
      pos += 2;
      const name = matchAt(/[#!]?(?:[a-zA-Z_]\w*|\d+|[@*#?$!_-])/y, source, pos);
      pos += name?.length ?? 0;
      emit("variable", start);
      expandedText("}", end, depth + 1, "variable");
    } else {
      const name = matchAt(parameter, source, pos);
      if (!name) return false;
      pos += name.length;
      emit("variable", start);
    }
    return true;
  }

  // Double quotes, parameter defaults and unquoted heredocs admit expansions.
  // Single quotes in an ordinary double-quoted word remain literal.
  function expandedText(close, end, depth, type, start = pos) {
    let segment = start;
    while (pos < end) {
      const ch = source[pos];
      if (ch === close) { pos++; break; }
      if (ch === "\\") { pos = Math.min(end, pos + 2); continue; }
      if (close === "}" && (ch === '"' || ch === "'")) {
        emit(type, segment);
        segment = pos++;
        if (ch === '"') expandedText('"', end, depth, "string", segment);
        else {
          const quote = source.indexOf("'", pos);
          pos = quote < 0 ? end : Math.min(end, quote + 1);
          emit("string", segment);
        }
        segment = pos;
        continue;
      }
      if (ch === "$" || ch === "`") {
        emit(type, segment);
        segment = pos;
        if (expansion(end, depth)) { segment = pos; continue; }
      }
      pos++;
    }
    emit(type, segment);
  }

  function arithmetic(end, depth) {
    let groups = 0;
    while (pos < end) {
      const start = pos;
      if (!groups && source.startsWith("))", pos)) {
        pos += 2;
        emit("operator", start);
        break;
      }
      if (expansion(end, depth)) continue;
      const value = matchAt(/\d+#[\w@]+|0[xX][\da-fA-F]+|\d+/y, source, pos);
      if (value) { pos += value.length; emit("number", start); continue; }
      const name = matchAt(/[a-zA-Z_]\w*/y, source, pos);
      if (name) { pos += name.length; emit("variable", start); continue; }
      if (source[pos] === "(") groups++;
      if (source[pos] === ")" && groups) groups--;
      pos++;
    }
  }

  function delimiter(end) {
    const start = pos;
    let quote = "";
    let text = "";
    let quoted = false;
    while (pos < end) {
      const ch = source[pos];
      if (!quote && boundary.test(ch)) break;
      pos++;
      if (ch === quote) { quote = ""; continue; }
      if (!quote && (ch === '"' || ch === "'")) { quoted = true; quote = ch; continue; }
      if (ch === "\\" && quote !== "'" && pos < end) {
        quoted = true;
        if (quote !== '"' || /["`$\\\n]/.test(source[pos])) {
          text += source[pos++];
          continue;
        }
      }
      text += ch;
    }
    if (start === pos) return;
    emit("string", start);
    return { text, quoted };
  }

  function heredoc(doc, end, depth) {
    let line = pos;
    let after = end;
    while (line < end) {
      const newline = source.indexOf("\n", line);
      const stop = newline < 0 ? end : Math.min(newline, end);
      let text = source.slice(line, stop);
      if (text.endsWith("\r")) text = text.slice(0, -1);
      if (doc.stripTabs) text = text.replace(/^\t+/, "");
      if (text === doc.text) { after = Math.min(end, stop + 1); break; }
      line = Math.min(end, stop + 1);
    }
    if (doc.quoted) emit("string", pos, line);
    else expandedText("", line, depth, "string");
    pos = after;
    emit("string", line, after);
  }

  function shell(close, end, depth) {
    if (depth > 100) throw depthLimit;
    const pending = [];
    const cases = [];
    let command = true;
    let expectIn = false;
    let functionName = false;
    let target = false;
    while (pos < end) {
      const start = pos;
      const ch = source[pos];
      const pattern = cases.at(-1) === "pattern";
      if (pattern && (ch === "(" || ch === ")" || ch === "|")) {
        pos++;
        emit("operator", start);
        if (ch === ")") { cases[cases.length - 1] = "body"; command = true; }
        continue;
      }
      if (ch === close) { pos++; emit("operator", start); return; }
      if (ch === "\n") {
        pos++;
        for (const doc of pending) heredoc(doc, end, depth);
        pending.length = 0;
        command = true;
        target = false;
        continue;
      }
      if (/[ \t\r]/.test(ch)) { pos++; continue; }
      if (source.startsWith("\\\n", pos)) { pos += 2; continue; }
      if (ch === "$" && command && /[ \t]/.test(source[pos + 1])) {
        pos++; // A shell prompt in a transcribed command line.
        continue;
      }
      if (ch === "#") {
        const nl = source.indexOf("\n", pos);
        pos = nl < 0 ? end : Math.min(nl, end);
        if (!start && source[1] === "!") emit("meta", start);
        else commentTokens(source, start, pos, emit);
        continue;
      }
      if (source.startsWith("((", pos)) {
        pos += 2;
        emit("operator", start);
        arithmetic(end, depth + 1);
        command = false;
        continue;
      }
      if (ch === "(" || source.startsWith("<(", pos) || source.startsWith(">(", pos)) {
        pos += ch === "(" ? 1 : 2;
        emit("operator", start);
        shell(")", end, depth + 1);
        command = false;
        continue;
      }
      const here = matchAt(/(?:\d+)?<<-?(?!<)[ \t]*/y, source, pos);
      if (here) {
        pos += here.length;
        emit("operator", start);
        const doc = delimiter(end);
        if (doc) pending.push({ ...doc, stripTabs: here.includes("-") });
        continue;
      }
      const redirect = matchAt(redirects, source, pos);
      if (redirect) {
        pos += redirect.length;
        emit("operator", start);
        target = true;
        continue;
      }
      const op = matchAt(control, source, pos);
      if (op) {
        if (cases.length && [";;", ";&", ";;&"].includes(op)) cases[cases.length - 1] = "pattern";
        pos += op.length;
        emit("operator", start);
        command = true;
        target = false;
        continue;
      }

      let plain = true;
      const assignment = matchAt(/[A-Za-z_]\w*(?=\+?=)/y, source, pos);
      if (assignment) {
        emit("variable", pos, pos + assignment.length);
        pos += assignment.length;
        plain = false;
      }
      while (pos < end && !boundary.test(source[pos]) && source[pos] !== close) {
        const wordStart = pos;
        const c = source[pos];
        if (c === "'" || source.startsWith("$'", pos)) {
          const ansi = c === "$";
          pos += ansi ? 2 : 1;
          while (pos < end) {
            if (source[pos++] === "'") break;
            if (ansi && source[pos - 1] === "\\" && pos < end) pos++;
          }
          emit("string", wordStart);
        } else if (c === '"') {
          pos++;
          expandedText('"', end, depth, "string", wordStart);
        } else if (c === "\\") {
          pos = Math.min(pos + 2, end);
        } else if (!expansion(end, depth)) {
          pos++;
          continue;
        }
        plain = false;
      }
      const word = source.slice(start, pos);
      let type;
      const keyword = plain && !target && (!pattern || word === "esac") &&
        (command || (expectIn && word === "in")) && bashKeywords.has(word);
      if (plain && !target) {
        if (keyword) type = "keyword";
        else if (functionName || (command && matchAt(/[ \t]*\([ \t]*\)/y, source, pos))) type = "function";
        else if (command && bashLiterals.has(word)) type = "literal";
        else if (command && bashBuiltins.has(word)) type = "builtin";
        else if (/^--?[\w-]/.test(word)) {
          const flag = word.split("=", 1)[0];
          emit("attribute", start, start + flag.length);
        } else if (command && /^[\w.-]+$/.test(word)) type = "command";
      }
      if (type) emit(type, start);
      if (keyword && ["for", "select", "case"].includes(word)) expectIn = true;
      if (keyword && word === "case") cases.push("subject");
      if (keyword && word === "esac") cases.pop();
      if (keyword && word === "in") {
        if (cases.at(-1) === "subject") cases[cases.length - 1] = "pattern";
        expectIn = false;
      }
      const signature = type === "function" && matchAt(/[ \t]*\([ \t]*\)/y, source, pos);
      if (signature) pos += signature.length;
      functionName = keyword && word === "function";
      if (!target && !assignment) command = type === "function" || nextCommand.has(word) && (keyword || command);
      target = false;
    }
  }
  try { shell("", source.length, 0); } catch (error) { if (error !== depthLimit) throw error; }
  return tokens;
}
