"""Release check: the game still works with tKwNw's "Rogue Duelist All-in-One" mod (user, 2026-12-27).

Downloads the mod's latest GitHub release into temp/mod-compat/<tag>/ (kept, so a second run reads it from disk), then
runs tests/e2e/all-in-one-mod.spec.mjs with the ZIP in YGO_MOD_ZIP: boot, install, new run, French start, uninstall.
It tests a built web game (YGO_WEB_DIR, served as plain files), not the dev server: the mod finds the game's modules in
the built chunks, and the dev server's unbundled files make it fail where players never would. tools/build_release.py
runs this on releases/web-<version> right after build_pwa.py and stops the release on a failure. The ZIP is only ever
read by the game in the test browser: nothing from it is extracted or run here.

    python -B tools/mod_compat_check.py --web releases/web-0.2.70            # latest mod release
    python -B tools/mod_compat_check.py --web DIR --zip PATH                 # a ZIP already on disk
"""

import argparse
import json
import os
import subprocess
import sys
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MOD_REPO = "tKwNw/Rogue-Duelist-All-In-One"
LATEST_RELEASE = f"https://api.github.com/repos/{MOD_REPO}/releases/latest"
CACHE = ROOT / "temp" / "mod-compat"
SPEC = "tests/e2e/all-in-one-mod.spec.mjs"
NODE = ROOT / "runtime" / "ai" / "node.exe"
PLAYWRIGHT_CLI = ROOT / "node_modules" / "@playwright" / "test" / "cli.js"
USER_AGENT = "ygo-rogue-release-check"
DOWNLOAD_CHUNK = 1 << 20  # 1 MB
API_TIMEOUT = 60  # seconds
DOWNLOAD_TIMEOUT = 600  # seconds without data before giving up
# The check normally takes about 3 minutes. Past this limit it is stopped and the release goes on (user, 2026-12-28).
TIME_LIMIT_MINUTES = 20


def _get(url, timeout):
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    return urllib.request.urlopen(request, timeout=timeout)


def latest_zip():
    """The latest release's ZIP on disk, downloaded once per release tag."""
    with _get(LATEST_RELEASE, API_TIMEOUT) as answer:
        release = json.load(answer)
    asset = next(a for a in release["assets"] if a["name"].lower().endswith(".zip"))
    target = CACHE / release["tag_name"] / asset["name"]
    if target.is_file() and target.stat().st_size == asset["size"]:
        print(f"Using {target.relative_to(ROOT)} ({release['tag_name']})")
        return target
    target.parent.mkdir(parents=True, exist_ok=True)
    partial = target.with_suffix(".part")
    print(f"Downloading {asset['name']} ({asset['size'] // DOWNLOAD_CHUNK} MB)")
    with _get(asset["browser_download_url"], DOWNLOAD_TIMEOUT) as answer, partial.open(
        "wb"
    ) as out:
        while chunk := answer.read(DOWNLOAD_CHUNK):
            out.write(chunk)
    if partial.stat().st_size != asset["size"]:
        partial.unlink()
        sys.exit(f"{asset['name']}: the download is incomplete")
    partial.replace(target)
    return target


def cached_or_latest_zip():
    """The latest release; the newest ZIP already downloaded when GitHub cannot be reached."""
    try:
        return latest_zip()
    except OSError as error:
        cached = sorted(CACHE.glob("*/*.zip"), key=lambda path: path.stat().st_mtime)
        if not cached:
            raise
        print(
            f"GitHub could not be reached ({error}); testing {cached[-1].relative_to(ROOT)} from an earlier run."
        )
        return cached[-1]


def run_spec(zip_path, web_dir):
    if not zipfile.is_zipfile(zip_path):
        sys.exit(f"{zip_path} is not a ZIP")
    if not (web_dir / "index.html").is_file():
        sys.exit(
            f"{web_dir} is not a built web game (no index.html); build it with tools/build_pwa.py --output"
        )
    env = {
        **os.environ,
        "YGO_MOD_ZIP": str(zip_path),
        "YGO_WEB_DIR": str(web_dir),
    }
    # No trace: it copies every file the game loads (the whole 360 MB web build) and made the check take 30+ minutes.
    command = [
        str(NODE),
        str(PLAYWRIGHT_CLI),
        "test",
        SPEC,
        "--workers=1",
        "--trace=off",
    ]
    process = subprocess.Popen(command, cwd=ROOT, env=env)
    try:
        return process.wait(timeout=TIME_LIMIT_MINUTES * 60)
    except subprocess.TimeoutExpired:
        stop_with_children(process)
        return None


def stop_with_children(process):
    """Stops the test runner together with the browser and web server it started."""
    if os.name == "nt":
        subprocess.run(
            ["taskkill", "/PID", str(process.pid), "/T", "/F"], capture_output=True
        )
    else:
        process.kill()
    process.wait()


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "--web",
        type=Path,
        required=True,
        help="the built web game to test (build_pwa.py --output)",
    )
    parser.add_argument(
        "--zip",
        type=Path,
        help="test this ZIP instead of downloading the latest release",
    )
    args = parser.parse_args()
    zip_path = args.zip.resolve() if args.zip else cached_or_latest_zip()
    code = run_spec(zip_path, args.web.resolve())
    if code is None:
        print(
            f"WARNING: the All-in-One mod check was stopped after {TIME_LIMIT_MINUTES} minutes, so the mod is UNTESTED."
        )
        return
    if code:
        sys.exit(
            f"The All-in-One mod check failed (exit {code}); see temp/playwright/report."
        )
    print("The All-in-One mod installs, starts a run, starts in French and uninstalls.")


if __name__ == "__main__":
    main()
