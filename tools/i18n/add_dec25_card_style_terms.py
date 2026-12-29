"""Dec 25 (Discord, "Anime Style Card Art"): the Card Style row in Cosmetics (mobile.js cardStyleSetting,
anime-cards.js) with its two choices and the credit for the frames' artist, in all 12 languages. MOMMOS is a person's
name and stays as it is.

After this, run tools/i18n/build_bundles.py (the release build does). Existing translations are never overwritten.
Re-running changes nothing.
usage: add_dec25_card_style_terms.py"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))
from safe_write import (
    write_text,
)  # a plain write fails while a scanner maps the file (Errno 22)

LANGS = ("de", "es", "fr", "it", "pt", "ja", "ko", "zh", "zh-tw", "ar", "tr", "id")
CTX = "Dec 25, Cosmetics › Card Style: standard or anime style card pictures"
# English: (de, es, fr, it, pt, ja, ko, zh, zh-tw, ar, tr, id)
TERMS = {
    "Card Style": (
        "Kartenstil",
        "Estilo de cartas",
        "Style des cartes",
        "Stile delle carte",
        "Estilo das cartas",
        "カードスタイル",
        "카드 스타일",
        "卡片样式",
        "卡片樣式",
        "نمط البطاقات",
        "Kart Stili",
        "Gaya Kartu",
    ),
    "Standard cards": (
        "Standardkarten",
        "Cartas estándar",
        "Cartes standard",
        "Carte standard",
        "Cartas padrão",
        "通常のカード",
        "일반 카드",
        "标准卡片",
        "標準卡片",
        "بطاقات عادية",
        "Standart kartlar",
        "Kartu standar",
    ),
    "Anime style cards": (
        "Karten im Anime-Stil",
        "Cartas estilo anime",
        "Cartes style anime",
        "Carte in stile anime",
        "Cartas estilo anime",
        "アニメ風のカード",
        "애니메이션 스타일 카드",
        "动画风格卡片",
        "動畫風格卡片",
        "بطاقات بأسلوب الأنمي",
        "Anime tarzı kartlar",
        "Kartu gaya anime",
    ),
    "Anime frames by MOMMOS": (
        "Anime-Rahmen von MOMMOS",
        "Marcos de anime por MOMMOS",
        "Cadres anime par MOMMOS",
        "Cornici anime di MOMMOS",
        "Molduras de anime por MOMMOS",
        "アニメ風フレーム制作：MOMMOS",
        "애니메이션 프레임 제작: MOMMOS",
        "动画卡框制作：MOMMOS",
        "動畫卡框製作：MOMMOS",
        "إطارات الأنمي من تصميم MOMMOS",
        "Anime çerçeveleri: MOMMOS",
        "Bingkai anime oleh MOMMOS",
    ),
}


def add_ui(lang, text):
    """A data/i18n/ui/<lang>.json text with the missing terms added (unchanged if none are missing)."""
    table = json.loads(text)
    index = LANGS.index(lang)
    fresh = {key: values[index] for key, values in TERMS.items() if key not in table}
    if not fresh:
        return text
    table.update(fresh)
    return json.dumps(table, ensure_ascii=False, indent=1) + "\n"


def add_catalog(text):
    """A data/i18n/catalog.json text with the missing rows added (unchanged if none are missing)."""
    rows = json.loads(text)
    known = {r["en"] for r in rows}
    fresh = [key for key in TERMS if key not in known]
    if not fresh:
        return text
    for key in fresh:
        kind = "pattern" if "{0}" in key else "exact"
        rows.append({"group": "ui", "en": key, "kind": kind, "ctx": CTX})
    return json.dumps(rows, ensure_ascii=False, indent=1) + "\n"


def main():
    for values in TERMS.values():
        assert len(values) == len(LANGS), values[0]
    for lang in LANGS:
        path = ROOT / f"assets/data/i18n/ui/{lang}.json"
        old = path.read_text(encoding="utf8")
        new = add_ui(lang, old)
        if new != old:
            write_text(path, new, encoding="utf8", newline="\n")
    path = ROOT / "assets/data/i18n/catalog.json"
    old = path.read_text(encoding="utf8")
    new = add_catalog(old)
    if new != old:
        write_text(path, new, encoding="utf8", newline="\n")
    print("done")


if __name__ == "__main__":
    main()
