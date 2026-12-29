"""Dec 26 (user, "3 UI improvement ideas per window"): every new text of the reworked screens and of the How to Play
page, in all 12 languages. The texts are in dec26_ui_ideas_terms.json: English -> {"ctx": where it is shown,
"<lang>": translation}.

After this, run tools/i18n/build_bundles.py (the release build does). Existing translations are never overwritten.
Re-running changes nothing.
usage: add_dec26_ui_ideas_terms.py"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))
from safe_write import (
    write_text,
)  # a plain write fails while a scanner maps the file (Errno 22)

LANGS = ("de", "es", "fr", "it", "pt", "ja", "ko", "zh", "zh-tw", "ar", "tr", "id")
TERMS = json.loads(
    (ROOT / "tools/i18n/dec26_ui_ideas_terms.json").read_text(encoding="utf8")
)


def add_ui(lang, text):
    """A data/i18n/ui/<lang>.json text with the missing terms added (unchanged if none are missing)."""
    table = json.loads(text)
    fresh = {en: term[lang] for en, term in TERMS.items() if en not in table}
    if not fresh:
        return text
    table.update(fresh)
    return json.dumps(table, ensure_ascii=False, indent=1) + "\n"


def add_catalog(text):
    """A data/i18n/catalog.json text with the missing rows added (unchanged if none are missing)."""
    rows = json.loads(text)
    known = {row["en"] for row in rows}
    fresh = [en for en in TERMS if en not in known]
    if not fresh:
        return text
    for en in fresh:
        kind = "pattern" if "{0}" in en else "exact"
        rows.append({"group": "ui", "en": en, "kind": kind, "ctx": TERMS[en]["ctx"]})
    return json.dumps(rows, ensure_ascii=False, indent=1) + "\n"


def main():
    for en, term in TERMS.items():
        missing = [lang for lang in LANGS if not term.get(lang)]
        assert not missing, (en, missing)
    changes = [
        (
            ROOT / f"assets/data/i18n/ui/{lang}.json",
            lambda old, lang=lang: add_ui(lang, old),
        )
        for lang in LANGS
    ] + [(ROOT / "assets/data/i18n/catalog.json", add_catalog)]
    for path, add in changes:
        old = path.read_text(encoding="utf8")
        new = add(old)
        if new != old:
            write_text(path, new, encoding="utf8", newline="\n")
    print("done")


if __name__ == "__main__":
    main()
