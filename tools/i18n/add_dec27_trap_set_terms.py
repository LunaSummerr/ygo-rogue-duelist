"""Dec 27: the note under a greyed Activate that says when a Trap can be Set (activation-reasons.js), in all 12 languages.

After this, run tools/i18n/build_bundles.py (the release build does). Existing translations are never overwritten.
Re-running changes nothing.
usage: add_dec27_trap_set_terms.py"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))
from safe_write import (
    write_text,
)  # a plain write fails while a scanner maps the file (Errno 22)

LANGS = ("de", "es", "fr", "it", "pt", "ja", "ko", "zh", "zh-tw", "ar", "tr", "id")
CTX = "Dec 27, why a Trap in the hand cannot be Set now"
# English: (de, es, fr, it, pt, ja, ko, zh, zh-tw, ar, tr, id)
TERMS = {
    "Traps can only be Set during your own Main Phase.": (
        "Fallen können nur in deiner eigenen Main Phase gesetzt werden.",
        "Las Trampas solo pueden Colocarse durante tu propia Main Phase.",
        "Les Pièges ne peuvent être Posés que pendant votre propre Main Phase.",
        "Le Trappole possono essere Posizionate solo durante la tua Main Phase.",
        "Armadilhas só podem ser Baixadas durante a sua própria Fase Principal.",
        "罠は自分のメインフェイズにしかセットできません。",
        "함정은 자신의 메인 페이즈에만 세트할 수 있습니다.",
        "陷阱只能在你自己的主要阶段盖放。",
        "陷阱只能在你自己的主要階段蓋放。",
        "لا يمكن وضع الفخاخ مقلوبة إلا في مرحلتك الرئيسية.",
        "Tuzaklar yalnızca kendi Ana Aşamanda Kapalı Konabilir.",
        "Trap hanya dapat di-Set di Main Phase-mu sendiri.",
    ),
}


def add_ui(lang, text, terms):
    """A data/i18n/ui/<lang>.json text with the missing terms added (unchanged if none are missing)."""
    table = json.loads(text)
    index = LANGS.index(lang)
    fresh = {key: values[index] for key, values in terms.items() if key not in table}
    if not fresh:
        return text
    table.update(fresh)
    return json.dumps(table, ensure_ascii=False, indent=1) + "\n"


def add_catalog(text, terms, context):
    """A data/i18n/catalog.json text with the missing rows added (unchanged if none are missing)."""
    rows = json.loads(text)
    known = {r["en"] for r in rows}
    fresh = [key for key in terms if key not in known]
    if not fresh:
        return text
    for key in fresh:
        kind = "pattern" if "{0}" in key else "exact"
        rows.append({"group": "ui", "en": key, "kind": kind, "ctx": context})
    return json.dumps(rows, ensure_ascii=False, indent=1) + "\n"


def add_terms(terms, context):
    """Adds the missing `terms` ({English: 12 translations}) to every language and to the catalog."""
    for values in terms.values():
        assert len(values) == len(LANGS), values[0]
    for lang in LANGS:
        path = ROOT / f"assets/data/i18n/ui/{lang}.json"
        old = path.read_text(encoding="utf8")
        new = add_ui(lang, old, terms)
        if new != old:
            write_text(path, new, encoding="utf8", newline="\n")
    path = ROOT / "assets/data/i18n/catalog.json"
    old = path.read_text(encoding="utf8")
    new = add_catalog(old, terms, context)
    if new != old:
        write_text(path, new, encoding="utf8", newline="\n")
    print("done")


if __name__ == "__main__":
    add_terms(TERMS, CTX)
