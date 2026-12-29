// Dec 26 (perf pass option 2): the campaign's precompiled bytecode. tools/compile_campaign_pyc.mjs zips unchecked-hash
// .pyc files made by Pyodide's own Python; python-core.js loadBytecode uses them only when their key matches the one in
// campaign-files.json, so bytecode left over from other sources never runs.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";

const ROOT = resolve(import.meta.dirname, "../..");
const PYODIDE = join(ROOT, "android/web/pyodide") + "/";
// A campaign of two modules; the module's text is what the bytecode was made from.
const CAMPAIGN = {
  "game/game_path.py": "FOLDERS = ()\n",
  "game/core/answer.py": "VALUE = 'from source'\n",
  "game/pyc.key": "key-1",
};
const STALE_SOURCE = "VALUE = 'edited after the build'\n";

let zip, loadPyodide, loadBytecode;
beforeAll(async () => {
  const folder = mkdtempSync(join(tmpdir(), "campaign-pyc-")),
    files = join(folder, "campaign-files.json"),
    out = join(folder, "campaign-pyc.zip");
  writeFileSync(files, JSON.stringify(CAMPAIGN));
  execFileSync(
    process.execPath,
    [join(ROOT, "tools/compile_campaign_pyc.mjs"), files, out],
    { cwd: ROOT },
  );
  zip = new Uint8Array(readFileSync(out));
  ({ loadPyodide } = await import(pathToFileURL(PYODIDE + "pyodide.mjs").href));
  ({ loadBytecode } =
    await import("../../android/web/src/python/python-core.js"));
}, 180_000);

// A fresh Pyodide holding the campaign files as python-core.js files() writes them; `source` replaces answer.py's text.
async function campaignPython(key, source = CAMPAIGN["game/core/answer.py"]) {
  const py = await loadPyodide({ indexURL: PYODIDE });
  const files = {
    ...CAMPAIGN,
    "game/core/answer.py": source,
    "game/pyc.key": key,
  };
  for (const [name, text] of Object.entries(files)) {
    const path = "/game/" + name;
    py.FS.mkdirTree(path.slice(0, path.lastIndexOf("/")));
    py.FS.writeFile(path, text);
  }
  return py;
}
const answer = (py) =>
  py.runPython(
    "import sys\nsys.path[:0]=['/game/game/core']\nimport answer\nanswer.VALUE",
  );

describe("campaign bytecode", () => {
  it("is used when its key matches, without reading the source again", async () => {
    // The source changed after the build but the key did not: unchecked bytecode runs as built.
    const py = await campaignPython("key-1", STALE_SOURCE);
    expect(loadBytecode(py, zip)).toBe(true);
    expect(py.FS.analyzePath("/game/game/core/__pycache__").exists).toBe(true);
    expect(answer(py)).toBe("from source");
  }, 120_000);

  it("is ignored when the key is another build's", async () => {
    const py = await campaignPython("key-2", STALE_SOURCE);
    expect(loadBytecode(py, zip)).toBe(false);
    expect(py.FS.analyzePath("/game/game/core/__pycache__").exists).toBe(false);
    expect(answer(py)).toBe("edited after the build");
  }, 120_000);

  it("is skipped when the zip did not load", async () => {
    const py = await campaignPython("key-1");
    expect(loadBytecode(py, null)).toBe(false);
    expect(answer(py)).toBe("from source");
  }, 120_000);
});
