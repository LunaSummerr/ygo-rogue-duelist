"""Adds the interface texts that still had no entry in some languages on Dec 26 (Mods folder, Deck Editor, the two battle
positions, "Cannot be Special Summoned" and a few card option texts in Japanese and Spanish).

The catalog already lists every one of these strings, so only the dictionaries change. Like the other add_* scripts it
never overwrites an entry a language already has. Usage: python tools/i18n/add_dec26_gap_terms.py
"""

import json
import runpy
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
runpy.run_path(str(ROOT / "tools/safe_write.py"))["install"]()
TERMS = json.loads(
    Path(__file__).with_name("dec26_gap_terms.json").read_text(encoding="utf-8")
)


def main(base=ROOT / "assets/data/i18n"):
    for lang, terms in TERMS.items():
        path = Path(base) / f"ui/{lang}.json"
        table = json.loads(path.read_text(encoding="utf-8-sig"))
        added = {en: local for en, local in terms.items() if en not in table}
        if added:
            table.update(added)
            path.write_text(
                json.dumps(table, ensure_ascii=False, indent=1) + "\n",
                encoding="utf8",
                newline="\n",
            )


if __name__ == "__main__":
    main(*sys.argv[1:])
