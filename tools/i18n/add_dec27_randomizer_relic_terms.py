"""The randomizer relics picked on 2026-12-27 (game/relics/relics_dec27.py) in the 12 game languages: the names and texts of
Reprint Order, Chimera Cards and Corrupted Ink, Corrupted Ink's shadow relic halves, the Reprint Order windows and the
purchase window's Corrupted Ink line. Translations in dec27_randomizer_relic_terms.json ({lang: {English: text}}).
Never overwrites an existing translation. Pass a folder to write into another copy of data/i18n.
"""

import json
import runpy
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
runpy.run_path(str(ROOT / "tools/safe_write.py"))["install"]()
LANGS = ["ar", "de", "es", "fr", "id", "it", "ja", "ko", "pt", "tr", "zh", "zh-tw"]
TERMS = json.loads(
    Path(__file__)
    .with_name("dec27_randomizer_relic_terms.json")
    .read_text(encoding="utf-8")
)
# The window and result lines; every other string is relic text.
UI = {
    "Choose 1 randomized card in your card pool. Its effect is printed again; it keeps its name, Level, Type, Attribute, ATK and DEF.",
    "Reprint",
    "Old effect",
    "New effect",
    "No new effect could be printed for this card. It keeps its effect.",
    "Corrupted Ink:",
    '"{0}" was replaced by a randomized card.',
}


def group(en):
    """The catalog group of one string."""
    return "ui" if en in UI else "relic"


def main(base=ROOT / "assets/data/i18n"):
    base = Path(base)
    keys = list(TERMS["de"])
    for lang in LANGS:
        assert set(TERMS[lang]) == set(keys), lang
        path = base / f"ui/{lang}.json"
        table = json.loads(path.read_text(encoding="utf-8-sig"))
        added = {en: local for en, local in TERMS[lang].items() if en not in table}
        if added:
            table.update(added)
            path.write_text(
                json.dumps(table, ensure_ascii=False, indent=1) + "\n",
                encoding="utf8",
                newline="\n",
            )
    path = base / "catalog.json"
    rows = json.loads(path.read_text(encoding="utf-8-sig"))
    have = {(r["group"], r["en"]) for r in rows}
    new = [
        {
            "group": group(en),
            "en": en,
            "kind": "pattern" if "{0}" in en else "exact",
            "ctx": "relic (relics_dec27)",
        }
        for en in keys
        if (group(en), en) not in have
    ]
    if new:
        path.write_text(
            json.dumps(rows + new, ensure_ascii=False, indent=1) + "\n",
            encoding="utf8",
            newline="\n",
        )


if __name__ == "__main__":
    main(*sys.argv[1:])
