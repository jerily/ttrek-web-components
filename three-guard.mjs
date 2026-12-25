import path from "node:path";
import { walk } from "estree-walker";
import { parseAst } from "rollup/parseAst";

const blockedAPIs = new Set([
  "fetch", "XMLHttpRequest", "WebSocket", "EventSource", "sendBeacon",
  "Worker", "SharedWorker", "importScripts", "WebAssembly", "createObjectURL",
  "require", "eval", "Function"
]);

function property(node) {
  if (node.type !== "MemberExpression") return;
  return node.computed ? node.property.value : node.property.name;
}

// Inspect executable syntax only. Three.js includes example imports in comments
// and GLSL programs in strings. Check resource loading after tree shaking since
// the upstream module also defines the excluded file and image loaders.
export function checkThreeCode(code) {
  walk(parseAst(code), {
    enter(node) {
      if (node.type === "ImportExpression" || node.type === "ImportDeclaration" ||
          node.type === "ExportAllDeclaration" || (node.type === "ExportNamedDeclaration" && node.source)) {
        throw new Error("Three.js must not import or re-export another module at runtime");
      }
      const name = node.type === "Identifier" ? node.name : property(node);
      if (blockedAPIs.has(name)) throw new Error("Three.js cannot use " + name);
      if (node.type === "AssignmentExpression" && ["src", "srcset", "href"].includes(property(node.left))) {
        throw new Error("Three.js cannot assign a resource URL");
      }
      if (node.type !== "CallExpression") return;
      const call = property(node.callee) ?? node.callee.name;
      const tag = node.arguments[call === "createElementNS" ? 1 : 0]?.value;
      if ((["createElement", "createElementNS"].includes(call) && /^(script|link|iframe)$/i.test(tag)) ||
          (call === "setAttribute" && /^(src|srcset|href)$/i.test(tag))) {
        throw new Error("Three.js cannot load a DOM resource");
      }
    }
  });
}

export function threeGuard(workspace, root) {
  const allowed = new Set([
    path.join(workspace, "index.js"), path.join(workspace, "api.js"),
    path.join(root, "build/three.module.js"), path.join(root, "build/three.core.js"),
    path.join(root, "examples/jsm/controls/OrbitControls.js")
  ]);
  return {
    name: "self-contained-three",
    // Reject even unreachable or resolvable imports before Rollup can inline them.
    resolveDynamicImport(_, importer) {
      this.error("Dynamic import in " + importer);
    },
    moduleParsed({ id, importedIds }) {
      for (const file of [id, ...importedIds]) {
        if (!allowed.has(file) || this.getModuleInfo(file)?.isExternal) {
          this.error("Unexpected Three.js dependency: " + file);
        }
      }
    },
    generateBundle(_, bundle) {
      const files = Object.values(bundle);
      const [entry] = files;
      if (files.length !== 1 || entry.type !== "chunk" || !entry.isEntry ||
          entry.imports.length || entry.dynamicImports.length || entry.referencedFiles.length) {
        this.error("Three.js must emit exactly one self-contained JavaScript file");
      }
      const loader = entry.exports.find(name => name.endsWith("Loader"));
      if (loader) this.error("Three.js cannot export " + loader);
      checkThreeCode(entry.code);
    }
  };
}
