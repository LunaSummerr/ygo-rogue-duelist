// Precompiles the campaign's Python for Pyodide (perf pass option 2, user-approved 2026-12-08; built 2026-12-26).
// tools/build_android.py runs it after writing campaign-files.json:
//   node tools/compile_campaign_pyc.mjs <campaign-files.json> <campaign-pyc.zip>
// The page reads the zip into Pyodide (python-core.js bytecode), so `import mobile_backend` loads bytecode instead of
// compiling about 3 MB of source at every start (1.3-2.0 s -> about 0.5 s in Pyodide on a desktop CPU).
//
// The bytecode is compiled by Pyodide's own Python (3.12), because .pyc files only load in the version that made them,
// with unchecked hashes: Python then never reads the source to validate them. That is safe because the zip carries the
// key build_android.py wrote into campaign-files.json ("game/pyc.key", a hash of every game/*.py text): python-core.js
// uses the bytecode only when the two keys match, so a zip left over from other sources is ignored.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PYODIDE = resolve(ROOT, "android/web/pyodide") + "/";
// Where python-core.js writes the campaign's files; the bytecode records these paths for tracebacks.
const GAME = "/game/";
const KEY_FILE = "game/pyc.key";
const OUT = "/tmp/campaign-pyc.zip";

// Python run inside Pyodide: compile every game/*.py next to itself, then zip the __pycache__ folders and the key.
// Fixed zip dates keep the output the same for the same sources.
const COMPILE = `
import pathlib, py_compile, zipfile
root = pathlib.Path(${JSON.stringify(GAME)})
def entry(name):
    info = zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0))
    info.compress_type = zipfile.ZIP_DEFLATED
    return info
with zipfile.ZipFile(${JSON.stringify(OUT)}, "w") as archive:
    archive.writestr(entry("pyc.key"), key)
    for source in sorted((root / "game").rglob("*.py")):
        cached = py_compile.compile(
            str(source),
            doraise=True,
            invalidation_mode=py_compile.PycInvalidationMode.UNCHECKED_HASH,
        )
        name = pathlib.Path(cached).relative_to(root).as_posix()
        archive.writestr(entry(name), pathlib.Path(cached).read_bytes())
`;

const [filesPath, zipPath] = process.argv.slice(2);
if (!filesPath || !zipPath) {
  console.error(
    "usage: node tools/compile_campaign_pyc.mjs <campaign-files.json> <out.zip>",
  );
  process.exit(2);
}
const files = JSON.parse(readFileSync(filesPath, "utf8"));
if (!files[KEY_FILE]) throw Error(`${filesPath} has no ${KEY_FILE}`);
const { loadPyodide } = await import(
  pathToFileURL(PYODIDE + "pyodide.mjs").href
);
const py = await loadPyodide({ indexURL: PYODIDE });
let count = 0;
for (const [name, text] of Object.entries(files)) {
  if (!name.startsWith("game/") || !name.endsWith(".py")) continue;
  const path = GAME + name;
  py.FS.mkdirTree(path.slice(0, path.lastIndexOf("/")));
  py.FS.writeFile(path, text);
  count++;
}
py.globals.set("key", files[KEY_FILE]);
py.runPython(COMPILE);
const bytes = py.FS.readFile(OUT);
writeFileSync(zipPath, bytes);
console.log(
  `campaign bytecode: ${count} modules, ${(bytes.length / 1048576).toFixed(2)} MB -> ${zipPath}`,
);
