// Compiles android/web/styles/*.scss into the stylesheets the game loads (android/web/mobile.css).
//
//   runtime/ai/node.exe tools/build_styles.mjs [--check]
//
// tools/build_android.py runs it with every sync, and the dev server (vite.config.mjs) on every change. The .css is
// generated: edit the .scss. --check only says whether the .css is up to date.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as sass from "sass";

const WEB = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../android/web",
);
export const STYLES = path.join(WEB, "styles");
const NOTE = (name) =>
  `/* Generated from styles/${name}.scss by tools/build_styles.mjs: edit that instead. */\n`;

// Old Android WebViews (Chrome before 108; pending input 2026-12-27, item 58) do not know the dvh/svh/lvh units and drop
// the whole declaration, so a window lost its 88dvh height limit and ran off the screen. Each one-line declaration with
// such a unit gets a copy in plain vh/vw just before it: newer WebViews take the second, older ones keep the first.
const DYNAMIC_VIEWPORT = /(\d)[dsl]v([hw])\b/g;
const DECLARATION = /^(\s*)([a-z-]+:[^;{}]*\d[dsl]v[hw]\b[^;{}]*;)$/gm;
export function withViewportFallbacks(css) {
  return css.replace(
    DECLARATION,
    (line, indent, declaration) =>
      `${indent}${declaration.replace(DYNAMIC_VIEWPORT, "$1v$2")}\n${line}`,
  );
}
// Every styles/<name>.scss that isn't a partial becomes <name>.css beside index.html, where its url(assets/...) are right.
export function buildStyles({ check = false } = {}) {
  const stale = [];
  for (const file of fs.readdirSync(STYLES)) {
    if (!file.endsWith(".scss") || file.startsWith("_")) continue;
    const name = file.slice(0, -5);
    const { css } = sass.compile(path.join(STYLES, file), {
      charset: false,
      style: "expanded",
    });
    const out = path.join(WEB, `${name}.css`);
    const text = NOTE(name) + withViewportFallbacks(css) + "\n";
    if (fs.existsSync(out) && fs.readFileSync(out, "utf8") === text) continue;
    stale.push(`${name}.css`);
    if (!check) fs.writeFileSync(out, text);
  }
  return stale;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const check = process.argv.includes("--check");
  const stale = buildStyles({ check });
  console.log(
    stale.length
      ? `${check ? "Out of date" : "Compiled"}: ${stale.join(", ")}`
      : "Stylesheets are up to date.",
  );
  if (check && stale.length) process.exitCode = 1;
}
