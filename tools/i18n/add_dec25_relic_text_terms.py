"""Relic texts the 12 game languages still showed in English (Discord #中文, 云洛; review Dec 25): the benefit and drawback
lines of 8 shadow relics, the 5 Bounty List objectives with their reward line, and two relic names. The lines are cut from
the relics' own translated texts, so both read the same. Translations in dec25_relic_text_terms.json ({lang: {English:
text}}); a language only lists what it lacked. Never overwrites an existing translation.
tests/python/test_relic_translations.py checks every relic, curse and bounty text."""

import json
import runpy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
write_text = runpy.run_path(str(ROOT / "tools/safe_write.py"))["write_text"]
I18N = ROOT / "assets/data/i18n"
TERMS = json.loads(
    Path(__file__).with_name("dec25_relic_text_terms.json").read_text(encoding="utf8")
)
CONTEXT = "relic (shadow relic halves, Bounty List)"


def save(path, data):
    """Writes a translation file in the layout the others use."""
    text = json.dumps(data, ensure_ascii=False, indent=1) + "\n"
    write_text(path, text, encoding="utf8", newline="\n")


def main():
    for lang, terms in TERMS.items():
        path = I18N / f"ui/{lang}.json"
        table = json.loads(path.read_text(encoding="utf-8-sig"))
        fresh = {en: local for en, local in terms.items() if en not in table}
        if fresh:
            save(path, table | fresh)
    path = I18N / "catalog.json"
    rows = json.loads(path.read_text(encoding="utf-8-sig"))
    known = {row["en"] for row in rows}
    english = dict.fromkeys(en for terms in TERMS.values() for en in terms)
    fresh = [
        {
            "group": "relic",
            "en": en,
            "kind": "pattern" if "{0}" in en else "exact",
            "ctx": CONTEXT,
        }
        for en in english
        if en not in known
    ]
    if fresh:
        save(path, rows + fresh)


if __name__ == "__main__":
    main()
