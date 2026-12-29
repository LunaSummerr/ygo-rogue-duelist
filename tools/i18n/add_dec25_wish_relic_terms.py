"""The 150K poll's wish shadow relics (game/relics/relics_dec25.py; user, 2026-12-25) in the 12 game languages: the names,
texts and shadow relic halves of You're Getting Triggered, Spin to Win, Mass Confusion and Kamikaze Attack, the next
opponent's curse texts and the Spin to Win slot machine (src/rewards/spin-to-win.js). Translations in
dec25_wish_relic_terms.json ({lang: {English: text}}). Never overwrites an existing translation. Pass a folder to write
into another copy of data/i18n."""

import json
import runpy
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
runpy.run_path(str(ROOT / "tools/safe_write.py"))["install"]()
LANGS = ["ar", "de", "es", "fr", "id", "it", "ja", "ko", "pt", "tr", "zh", "zh-tw"]
TERMS = json.loads(
    Path(__file__).with_name("dec25_wish_relic_terms.json").read_text(encoding="utf-8")
)
# The slot machine's labels and the payout and game over lines; every other string is relic or curse text.
UI = {
    "Spin to Win loss",
    "The Spin to Win slot machine took your run.",
    "Nothing",
    "+{0}% coins",
    "Heal {0} LP",
    "Lose {0} LP",
    "A Deck card turns shiny",
    "Curse your next opponent",
    "1 free shop reroll",
    "+1 copy of a Deck card",
    "Lose {0} coins",
    "Lose {0}% of your coins",
    "+1 card in your next opening hand",
    "+1 card in your next opponent's opening hand",
    "Gain a random relic",
    "Lose a random relic",
    "Lose the run",
    "Shop {0}% cheaper",
    "Shop {0}% more expensive",
}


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
            "group": "ui" if en in UI else "relic",
            "en": en,
            "kind": "pattern" if "{0}" in en else "exact",
            "ctx": "spin to win" if en in UI else "relic (relics_dec25)",
        }
        for en in keys
        if ("ui" if en in UI else "relic", en) not in have
    ]
    if new:
        path.write_text(
            json.dumps(rows + new, ensure_ascii=False, indent=1) + "\n",
            encoding="utf8",
            newline="\n",
        )


if __name__ == "__main__":
    main(*sys.argv[1:])
