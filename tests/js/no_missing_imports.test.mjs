// Every client module only reads names it declares, imports or gets from the browser. 0.2.69 shipped mod-loader.js
// calling relicTranslations without importing it: modded games outside English stopped while restoring the campaign
// (Discord, Dec 27). The unit tests import mod-merge.js directly, so only a check like this one finds such a gap.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { parseAst } from "rolldown/parseAst";
import { walk } from "estree-walker";
import { ROOT } from "./helpers/block_duel.mjs";

const SOURCE_DIR = path.join(ROOT, "android/web/src");
const PARSE_TIMEOUT = 120000; // a few hundred modules, on a busy disk

// Names the browser, a Worker or the Android app give every module.
const HOST_NAMES = new Set([
  ...Object.getOwnPropertyNames(globalThis),
  ...`window document navigator location localStorage sessionStorage indexedDB fetch requestAnimationFrame
  cancelAnimationFrame requestIdleCallback cancelIdleCallback getComputedStyle matchMedia performance Image Audio
  HTMLElement HTMLMediaElement HTMLVideoElement HTMLCanvasElement HTMLImageElement HTMLInputElement HTMLDialogElement
  Element Node NodeFilter Event CustomEvent KeyboardEvent MouseEvent PointerEvent TouchEvent ResizeObserver
  IntersectionObserver MutationObserver Blob File FileReader Worker caches crypto alert confirm prompt history screen
  DOMParser XMLSerializer FormData Headers Request Response AbortController CompressionStream DecompressionStream
  OffscreenCanvas ImageBitmap createImageBitmap DocumentFragment CSS CSSMediaRule CSSStyleRule CSSKeyframesRule
  SVGSVGElement visualViewport devicePixelRatio innerWidth innerHeight scrollTo open close self print Storage
  BroadcastChannel WebSocket EventSource Notification AudioContext webkitAudioContext SpeechSynthesisUtterance
  speechSynthesis ClipboardItem DataTransfer FontFace Path2D DOMRect DOMMatrix ShadowRoot CanvasRenderingContext2D
  RTCPeerConnection addEventListener removeEventListener dispatchEvent postMessage onmessage importScripts
  ShadowNative arguments undefined`.split(/\s+/),
]);

function boundNames(pattern, out) {
  if (!pattern) return out;
  if (pattern.type === "Identifier") out.push(pattern.name);
  else if (pattern.type === "ObjectPattern")
    pattern.properties.forEach((p) =>
      boundNames(p.type === "RestElement" ? p.argument : p.value, out),
    );
  else if (pattern.type === "ArrayPattern")
    pattern.elements.forEach((e) => boundNames(e, out));
  else if (pattern.type === "RestElement") boundNames(pattern.argument, out);
  else if (pattern.type === "AssignmentPattern") boundNames(pattern.left, out);
  return out;
}

// Every name the module declares anywhere. Scopes are ignored on purpose: this finds missing imports, not shadowing.
function declaredNames(ast) {
  const declared = new Set();
  const add = (pattern) =>
    boundNames(pattern, []).forEach((n) => declared.add(n));
  walk(ast, {
    enter(node) {
      if (node.type.startsWith("Import") && node.local)
        declared.add(node.local.name);
      else if (node.type === "VariableDeclarator") add(node.id);
      else if (node.type === "CatchClause") add(node.param);
      if (/Function|Class/.test(node.type) && node.id)
        declared.add(node.id.name);
      if (node.type.includes("Function")) node.params.forEach(add);
    },
  });
  return declared;
}

// An identifier here names a property, label or export, not a variable the module reads.
function isNotARead(parent, prop) {
  if (!parent) return false;
  if (parent.type === "MemberExpression")
    return prop === "property" && !parent.computed;
  if (/^(Property|MethodDefinition|PropertyDefinition)$/.test(parent.type))
    return prop === "key" && !parent.computed;
  return /^(LabeledStatement|BreakStatement|ContinueStatement|ExportSpecifier|ImportSpecifier|MetaProperty)$/.test(
    parent.type,
  );
}

function undefinedNames(file) {
  const ast = parseAst(fs.readFileSync(file, "utf8"), { sourceType: "module" });
  const declared = declaredNames(ast);
  const missing = new Set();
  walk(ast, {
    enter(node, parent, prop) {
      if (node.type !== "Identifier" || isNotARead(parent, prop)) return;
      if (!declared.has(node.name) && !HOST_NAMES.has(node.name))
        missing.add(node.name);
    },
  });
  return [...missing];
}

const modules = fs
  .readdirSync(SOURCE_DIR, { recursive: true })
  .filter((f) => f.endsWith(".js"));

describe("client modules", () => {
  it(
    "read no name they never declare or import",
    () => {
      const problems = modules
        .map((f) => [f, undefinedNames(path.join(SOURCE_DIR, f))])
        .filter(([, names]) => names.length)
        .map(([f, names]) => `${f}: ${names.join(", ")}`);
      expect(problems).toEqual([]);
    },
    PARSE_TIMEOUT,
  );
});
