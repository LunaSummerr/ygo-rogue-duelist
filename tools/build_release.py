"""Build supported Android and web releases only.

Every step is timed: the times are printed at the end and added to temp/release-times.log, with a mark on each step
over SLOW_MINUTES, so slow checks are seen and sped up (user, 2026-12-28).
"""

import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TIMES_LOG = ROOT / "temp" / "release-times.log"
SLOW_MINUTES = 20
times = []


def step(script, *arguments):
    """Runs one tool; a failure stops the release."""
    started = time.monotonic()
    try:
        subprocess.run(
            [sys.executable, "-B", str(ROOT / "tools" / script), *map(str, arguments)],
            cwd=ROOT,
            check=True,
        )
    finally:
        minutes = (time.monotonic() - started) / 60
        slow = "  SLOW" if minutes > SLOW_MINUTES else ""
        times.append(f"{minutes:6.1f} min  {script}{slow}")


def report_times(version):
    TIMES_LOG.parent.mkdir(exist_ok=True)
    with TIMES_LOG.open("a", encoding="utf8") as log:
        log.write(f"{version}  {datetime.now():%Y-%m-%d %H:%M}\n")
        log.writelines(f"  {line}\n" for line in times)
    print("Step times:", *times, sep="\n  ")


def main():
    version = (ROOT / "VERSION").read_text().strip()
    web = ROOT / "releases" / f"web-{version}"
    try:
        # The in-game patch notes are drawn inside the game's own CSS; refuse a release whose sheets break there (user,
        # 2026-11-18: v0.2.38's relic and pack sections were pulled into the shop's grid classes).
        step("patch_notes.py", "check")
        step("refresh_fallen_collectors.py")
        # Relic weight document (user, 2026-12-19: "a comprehensive document ... that i'll autoupdate with every game
        # update"): docs/RELIC-WEIGHTS.md from the live weight code; commit it with the release source.
        step("relic_weights_doc.py")
        step("build_android.py")
        step("build_pwa.py", "--output", web)
        # The community's biggest mod must still install, start a run, start in French and uninstall (user, 2026-12-27,
        # after 0.2.69 broke every modded start outside English). It tests the web build just made, as players get it.
        step("mod_compat_check.py", "--web", web)
        print("Built Android and web. Publishing is separate.")
        step("finalize_releases.py")
    finally:
        report_times(version)


if __name__ == "__main__":
    main()
