"""Clown relic texts reworded for Name Changer's new "Clown" choice (Discord, ripidion; review Dec 25b): Send in the
Clowns, Safety Net and Clown Party now say '"Clown" monsters' (the "Clown" archetype: "Clown" in the name, or Name
Changer's pick) instead of 'with "Clown" in their original names'. Translations in dec25b_clown_terms.json ({lang:
{English: text}}). The three old English texts are removed from every language table and the catalog.
tests/python/test_relic_translations.py checks every relic text."""

import json
import runpy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
write_text = runpy.run_path(str(ROOT / "tools/safe_write.py"))["write_text"]
I18N = ROOT / "assets/data/i18n"
TERMS = json.loads(
    Path(__file__).with_name("dec25b_clown_terms.json").read_text(encoding="utf8")
)
CONTEXT = "relic (relics_dec24)"
OLD_TEXTS = {
    'Monsters you control with "Clown" in their original names gain 500 ATK/DEF.',
    'Once per turn, if a monster you control with "Clown" in its original name would be destroyed by battle, it is not destroyed.',
    'Monsters you control with "Clown" in their original names gain 600 ATK/DEF. Once per turn, if one of those monsters would be destroyed by battle or card effect, it is not destroyed. Once per Duel, during your Standby Phase, if you have a monster with "Clown" in its original name in your Deck: Add up to 3 of them to your hand at random.',
}


def save(path, data):
    """Writes a translation file in the layout the others use."""
    text = json.dumps(data, ensure_ascii=False, indent=1) + "\n"
    write_text(path, text, encoding="utf8", newline="\n")


def main():
    for lang, terms in TERMS.items():
        path = I18N / f"ui/{lang}.json"
        table = json.loads(path.read_text(encoding="utf-8-sig"))
        kept = {en: local for en, local in table.items() if en not in OLD_TEXTS}
        save(path, kept | terms)
    path = I18N / "catalog.json"
    rows = json.loads(path.read_text(encoding="utf-8-sig"))
    rows = [row for row in rows if row["en"] not in OLD_TEXTS]
    known = {row["en"] for row in rows}
    english = dict.fromkeys(en for terms in TERMS.values() for en in terms)
    fresh = [
        {"group": "relic", "en": en, "kind": "exact", "ctx": CONTEXT}
        for en in english
        if en not in known
    ]
    save(path, rows + fresh)


if __name__ == "__main__":
    main()
