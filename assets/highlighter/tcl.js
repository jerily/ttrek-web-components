import { matchAt } from "./scanner.js";

import { tclCommands } from "./words.js";

const variableName = /\$(?:[:]{2,})?[\w\u0080-\uFFFF]+(?:[:]{2,}[\w\u0080-\uFFFF]*)*/y;
const numeric = /^[+-]?(?:0[xX][\da-fA-F]+|0[bB][01]+|0[oO][0-7]+|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)$/;
const expressionWord = /(?:0[xX][\da-fA-F]+|0[bB][01]+|0[oO][0-7]+|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|[\w:]+)/y;
const spaces = /(?:[ \t\v\f]|\\\r?\n)+/y;
const comment = /#(?:\\(?:\r?\n|[^\r\n])|[^\\\r\n]|\\$)*/y;

// Tcl balances unescaped braces in a braced word even inside quotes and comments.
// Index them once so nested script bodies can reuse their exact outer boundaries.
function bracePairs(source) {
  const starts = [];
  const pairs = new Map();
  for (let i = 0; i < source.length; i++) {
    if (source[i] === "\\") i++;
    else if (source[i] === "{") starts.push(i);
    else if (source[i] === "}" && starts.length) pairs.set(starts.pop(), i);
  }
  return pairs;
}

function bracedRole(command, subcommand, index, previous, lastWord, switchSubject) {
  if (!index) return "string";
  switch (command) {
    case "if":
      if (index === 1 || previous === "elseif") return "expression";
      return "script";
    case "while": return index === 1 ? "expression" : "script";
    case "expr": return "expression";
    case "for": return index === 2 ? "expression" : "script";
    case "foreach":
    case "lmap": if (index >= 3 && index % 2 === 1 && lastWord) return "script"; break;
    case "proc": if (index === 3) return "script"; break;
    case "catch":
    case "timerate":
    case "time": if (index === 1) return "script"; break;
    case "try": if (index === 1 || previous === "finally" || index >= 5 && (index - 5) % 4 === 0) return "script"; break;
    case "eval": return "script";
    case "uplevel": if (lastWord) return "script"; break;
    case "after": if (index >= 2 && lastWord) return "script"; break;
    case "namespace": if (index >= 3 && subcommand === "eval") return "script"; break;
    case "apply": if (index === 1) return "lambda"; break;
    case "switch":
      if (switchSubject && index === switchSubject + 1 && lastWord) return "switch-list";
      if (switchSubject && index > switchSubject && (index - switchSubject) % 2 === 0) return "script";
      break;
    case "dict":
      if (lastWord && ["for", "map", "update", "with"].includes(subcommand)) return "script";
      break;
    case "foreachLine":
    case "method": if (index === 3) return "script"; break;
    case "constructor": if (index === 2) return "script"; break;
    case "destructor": if (index === 1) return "script"; break;
    case "oo::define":
    case "oo::objdefine": if (index === 2) return "script"; break;
    case "oo::class":
    case "oo::abstract":
    case "oo::singleton":
    case "oo::configurable":
      if (subcommand === "create" && index === 3 || subcommand === "new" && index === 2) return "script";
      break;
  }
  return "string";
}

export function tclTokens(source) {
  const tokens = [];
  const pairs = bracePairs(source);
  let pos = 0;
  const depthLimit = Symbol();

  function emit(type, start, end = pos) {
    if (start < end) tokens.push({ type, start, end });
  }

  function substitution(end, depth) {
    const start = pos;
    if (source[pos] === "[") {
      emit("operator", pos, ++pos);
      script(end, true, depth + 1);
      if (pos < end) emit("operator", pos, ++pos);
      return true;
    }
    if (source[pos] !== "$") return false;
    if (source[pos + 1] === "{") {
      const close = source.indexOf("}", pos + 2);
      pos = close < 0 ? end : Math.min(close + 1, end);
    } else {
      const name = matchAt(variableName, source, pos);
      if (!name) return false;
      pos = Math.min(end, pos + name.length);
    }
    emit("variable", start);
    if (source[start + 1] !== "{" && pos < end && source[pos] === "(") {
      delimited(")", end, depth + 1, "variable");
    }
    return true;
  }

  // Quotes and array indices both permit substitutions inside the surrounding text.
  function delimited(close, end, depth, type) {
    if (depth > 100) throw depthLimit;
    let segment = pos++;
    while (pos < end) {
      const ch = source[pos];
      if (ch === close) { pos++; break; }
      if (ch === "\\") { pos = Math.min(pos + 2, end); continue; }
      if (ch === "[" || ch === "$") {
        emit(type, segment);
        segment = pos;
        if (substitution(end, depth)) { segment = pos; continue; }
      }
      pos++;
    }
    emit(type, segment);
  }

  function expression(end, depth) {
    while (pos < end) {
      const start = pos;
      if (substitution(end, depth)) continue;
      if (source[pos] === '"') { delimited('"', end, depth, "string"); continue; }
      if (source[pos] === "{") {
        pos = Math.min((pairs.get(pos) ?? end) + 1, end);
        emit("string", start);
        continue;
      }
      const word = matchAt(expressionWord, source, pos);
      if (word) {
        pos = Math.min(pos + word.length, end);
        if (numeric.test(word)) emit("number", start);
        else if (/^(true|false|yes|no|on|off)$/.test(word)) emit("literal", start);
        else if (/^(eq|ne|in|ni)$/.test(word)) emit("operator", start);
        else if (source[pos] === "(") emit("command", start);
      } else {
        const op = matchAt(/\*\*|&&|\|\||<<|>>|<=|>=|==|!=|[-+*/%~!<>&|^?:]/y, source, pos);
        if (op) {
          pos = Math.min(end, pos + op.length);
          emit("operator", start);
        } else {
          pos += source[pos] === "\\" && pos + 1 < end ? 2 : 1;
        }
      }
    }
  }

  // A lambda is a list of parameters, body and optional namespace. A switch
  // list alternates patterns and bodies. Substitution occurs when a body runs.
  function scriptList(end, role, depth) {
    let index = 0;
    while (pos < end) {
      if (/\s/.test(source[pos])) { pos++; continue; }
      const start = pos;
      if (source[pos] === "{") {
        const close = Math.min(pairs.get(pos) ?? end, end);
        pos++;
        if (role === "lambda" ? index === 1 : index % 2 === 1) {
          script(close, false, depth + 1);
        } else {
          emit("string", start, Math.min(close + 1, end));
        }
        pos = Math.min(close + 1, end);
      } else {
        const quoted = source[pos] === '"';
        if (quoted) pos++;
        while (pos < end) {
          if (source[pos] === "\\") { pos = Math.min(pos + 2, end); continue; }
          if (quoted && source[pos] === '"') { pos++; break; }
          if (!quoted && /\s/.test(source[pos])) break;
          pos++;
        }
        emit("string", start);
      }
      index++;
    }
  }

  function script(end, bracket, depth) {
    if (depth > 100) throw depthLimit;
    let index = 0;
    let switchSubject = 0;
    let command = "";
    let subcommand = "";
    let previous = "";
    while (pos < end) {
      let ch = source[pos];
      if (bracket && ch === "]") break;
      const space = matchAt(spaces, source, pos);
      if (space) { pos = Math.min(end, pos + space.length); continue; }
      if (";\r\n".includes(ch)) { pos++; index = 0; continue; }
      const wordStart = pos;
      // The argument expansion prefix is part of the word that follows it.
      if (source.startsWith("{*}", pos) && pos + 3 < end &&
          !/[\s;]/.test(source[pos + 3]) && !(bracket && source[pos + 3] === "]")) {
        emit("operator", pos, pos + 3);
        pos += 3;
        ch = source[pos];
      }
      const start = pos;
      if (index === 0 && wordStart === pos && ch === "#") {
        pos = Math.min(end, pos + matchAt(comment, source, pos).length);
        emit("comment", start);
        continue;
      }
      if (ch === "{") {
        const close = Math.min(pairs.get(pos) ?? end, end);
        const after = close + 1;
        const next = after + (matchAt(spaces, source, after)?.length ?? 0);
        const lastWord = next >= end || ";\r\n".includes(source[next]) || (bracket && source[next] === "]");
        const role = bracedRole(command, subcommand, index, previous, lastWord, switchSubject);
        pos++;
        if (role === "script") script(close, false, depth + 1);
        if (role === "expression") expression(close, depth + 1);
        if (role === "lambda" || role === "switch-list") scriptList(close, role, depth);
        pos = Math.min(after, end);
        if (role === "string") emit("string", start);
      } else if (ch === '"') {
        delimited('"', end, depth, "string");
      } else {
        let plain = true;
        while (pos < end && !/[\s;]/.test(source[pos]) && !(bracket && source[pos] === "]")) {
          if (source[pos] === "\\") {
            if (source[pos + 1] === "\n" || source.startsWith("\\\r\n", pos)) break;
            pos = Math.min(pos + 2, end);
            plain = false;
          } else if (substitution(end, depth)) {
            plain = false;
          } else {
            pos++;
          }
        }
        if (start === pos) { pos++; continue; } // Other Unicode whitespace.
        if (plain) {
          const word = source.slice(start, pos);
          if (!index) emit(tclCommands.has(word.replace(/^::/, "")) ? "keyword" : "command", start);
          else if ((command === "proc" || command === "method") && index === 1) emit("function", start);
          else if (numeric.test(word)) emit("number", start);
          else if (command === "if" && /^(then|elseif|else)$/.test(word)) emit("keyword", start);
          else if (command === "try" && (previous === "on" || /^(finally|trap|on)$/.test(word))) emit("keyword", start);
          else if (index === 1 && ["my", "dict", "string", "array", "namespace", "tcl::process"].includes(command)) emit("function", start);
        }
      }
      const word = source.slice(start, pos);
      if (index === 0) {
        command = wordStart === start ? word.replace(/^::/, "") : "";
        switchSubject = 0;
      } else if (command === "switch" && !switchSubject &&
                 (previous === "--" || (!word.startsWith("-") && !["-matchvar", "-indexvar"].includes(previous)))) {
        switchSubject = index;
      }
      previous = word;
      if (index === 1) subcommand = previous;
      // These commands forward their remaining words as another command.
      if ((["coroutine", "coroinject"].includes(command) && index === 1) || (command === "tailcall" && index === 0) ||
          (["oo::define", "oo::objdefine"].includes(command) && index === 1 && !matchAt(/[ \t]*\{/y, source, pos))) {
        index = 0;
      } else {
        index++;
      }
    }
  }

  try {
    script(source.length, false, 0);
  } catch (error) {
    // Leave the tail of exceptionally deep, unfinished substitutions as plain text.
    if (error !== depthLimit) throw error;
  }
  return tokens;
}
