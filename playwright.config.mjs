// Playwright: browser tests for the web client in tests/e2e (npm run test:e2e). They run against the Vite dev server,
// reusing one that is already running (npm run dev) or starting it. Run `python -B tools/build_android.py --sync-only`
// first: the client needs the synced data in android/web/public.
import { defineConfig, devices } from "@playwright/test";

const DEV_PORT = 5173;
// YGO_WEB_DIR: a built web game (tools/build_pwa.py --output) to test instead of the dev server, served as plain files
// like players get it (tools/mod_compat_check.py: mods find the game's modules in the built chunks). Its own port, so a
// dev server already running is never reused for it.
const BUILT = process.env.YGO_WEB_DIR;
const BUILT_PORT = 5174;
const PORT = BUILT ? BUILT_PORT : DEV_PORT;

export default defineConfig({
  testDir: "tests/e2e",
  outputDir: "temp/playwright/results",
  // The client boots Pyodide and the duel engine: the first load takes a while.
  timeout: 120_000,
  expect: { timeout: 60_000 },
  fullyParallel: true,
  retries: 0,
  reporter: [
    ["list"],
    ["html", { outputFolder: "temp/playwright/report", open: "never" }],
  ],
  use: {
    baseURL: `http://localhost:${PORT}/`,
    trace: "retain-on-failure",
  },
  // The installed Edge, like tools/patch_notes.py: no separate Playwright browser download is needed.
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], channel: "msedge" },
    },
  ],
  webServer: BUILT
    ? {
        // Vite's preview server: correct types for .mjs (Pyodide), which a plain file server sends as text.
        command: `"${process.execPath}" node_modules/vite/bin/vite.js preview --outDir "${BUILT}" --port ${PORT} --strictPort`,
        url: `http://localhost:${PORT}/`,
        reuseExistingServer: false,
        timeout: 60_000,
      }
    : {
        // The Node that runs Playwright also runs Vite: `npx` would pick whatever node is first on PATH, which can be too old.
        command: `"${process.execPath}" node_modules/vite/bin/vite.js --port ${PORT} --strictPort`,
        url: `http://localhost:${PORT}/`,
        reuseExistingServer: true,
        timeout: 180_000, // a cold Vite start on a busy disk
      },
});
