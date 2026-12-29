"""Dec 27: the redesigned Spin to Win slot machine's new Reel 3 results and labels (src/rewards/spin-to-win.js,
game/relics/relics_dec25.py), in all 12 languages.

After this, run tools/i18n/build_bundles.py (the release build does). Existing translations are never overwritten.
Re-running changes nothing.
usage: add_dec27_spin_slot_terms.py"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))
from safe_write import (
    write_text,
)  # a plain write fails while a scanner maps the file (Errno 22)

LANGS = ("de", "es", "fr", "it", "pt", "ja", "ko", "zh", "zh-tw", "ar", "tr", "id")
CTX = "Dec 27, Spin to Win slot machine: Reel 3 results and the label under Reel 2"
# English: (de, es, fr, it, pt, ja, ko, zh, zh-tw, ar, tr, id)
TERMS = {
    "A random curse on you in your next Duel": (
        "Ein zufälliger Fluch auf dich im nächsten Duell",
        "Una maldición al azar sobre ti en tu próximo Duelo",
        "Une malédiction au hasard sur vous au prochain Duel",
        "Una maledizione casuale su di te nel prossimo Duello",
        "Uma maldição aleatória em você no próximo Duelo",
        "次のデュエルで自分にランダムな呪い",
        "다음 듀얼에서 나에게 무작위 저주",
        "下一场决斗中你受到一个随机诅咒",
        "下一場決鬥中你受到一個隨機詛咒",
        "لعنة عشوائية عليك في مبارزتك التالية",
        "Sonraki Düelloda sana rastgele bir lanet",
        "Kutukan acak padamu di Duel berikutnya",
    ),
    "Gain a random staple": (
        "Zufällige Staple-Karte erhalten",
        "Gana una carta básica al azar",
        "Une carte incontournable au hasard gagnée",
        "Ottieni una carta staple casuale",
        "Ganhe uma carta essencial aleatória",
        "ランダムな汎用カード1枚獲得",
        "무작위 범용 카드 획득",
        "获得一张随机泛用卡",
        "獲得一張隨機泛用卡",
        "اكسب بطاقة أساسية عشوائية",
        "Rastgele temel kart kazan",
        "Dapat kartu staple acak",
    ),
    "Lose all your coins": (
        "Verliere alle Münzen",
        "Pierde todas tus monedas",
        "Perdez toutes vos pièces",
        "Perdi tutte le monete",
        "Perca todas as suas moedas",
        "コインをすべて失う",
        "코인 전부 상실",
        "失去全部金币",
        "失去全部金幣",
        "اخسر كل عملاتك",
        "Tüm altınını kaybet",
        "Hilang semua Koinmu",
    ),
    "Start your next Duel with 1 LP": (
        "Beginne dein nächstes Duell mit 1 LP",
        "Empieza tu próximo Duelo con 1 LP",
        "Commencez votre prochain Duel avec 1 LP",
        "Inizia il prossimo Duello con 1 LP",
        "Comece seu próximo Duelo com 1 LP",
        "次のデュエルをLP1で開始",
        "다음 듀얼을 LP 1로 시작",
        "下一场决斗以1基本分开始",
        "下一場決鬥以1基本分開始",
        "ابدأ مبارزتك التالية بنقطة حياة واحدة",
        "Sonraki Düelloya 1 LP ile başla",
        "Mulai Duel berikutnya dengan 1 LP",
    ),
    "Multiply by {0}": (
        "Mal {0}",
        "Multiplica por {0}",
        "Multipliez par {0}",
        "Moltiplica per {0}",
        "Multiplique por {0}",
        "{0}倍",
        "{0}배",
        "乘以{0}",
        "乘以{0}",
        "اضرب في {0}",
        "{0} ile çarp",
        "Kalikan {0}",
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
