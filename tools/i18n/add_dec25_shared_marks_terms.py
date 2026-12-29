"""Dec 25: the switch that shares ★/✕ card marks between all characters (character-settings.js), in all 12 languages.

After this, run tools/i18n/build_bundles.py (the release build does). Existing translations are never overwritten.
Re-running changes nothing.
usage: add_dec25_shared_marks_terms.py"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))
from safe_write import (
    write_text,
)  # a plain write fails while a scanner maps the file (Errno 22)

LANGS = ("de", "es", "fr", "it", "pt", "ja", "ko", "zh", "zh-tw", "ar", "tr", "id")
CTX = "Settings, Gameplay tab, and a character's settings window"
# English: (de, es, fr, it, pt, ja, ko, zh, zh-tw, ar, tr, id)
TERMS = {
    "Same Card Marks for Every Character": (
        "Gleiche Kartenmarkierungen für alle Charaktere",
        "Mismas marcas de cartas para todos los personajes",
        "Mêmes marques de cartes pour tous les personnages",
        "Stessi segni sulle carte per tutti i personaggi",
        "Mesmas marcas de cartas para todos os personagens",
        "全キャラクターで同じカードの印を使う",
        "모든 캐릭터에 같은 카드 표시 사용",
        "所有角色共用卡片标记",
        "所有角色共用卡片標記",
        "علامات البطاقات نفسها لكل الشخصيات",
        "Her Karakter İçin Aynı Kart İşaretleri",
        "Tanda Kartu yang Sama untuk Semua Karakter",
    ),
    "★ and ✕ you set during a run are saved, and every new run starts with them, whichever character you play.": (
        "★ und ✕, die du in einem Durchlauf setzt, werden gespeichert, und jeder neue Durchlauf beginnt mit ihnen, egal mit welchem Charakter du spielst.",
        "Las ★ y ✕ que pongas en una partida se guardan y todas las partidas nuevas empiezan con ellas, juegues con el personaje que juegues.",
        "Les ★ et ✕ posés pendant une partie sont gardés, et chaque nouvelle partie commence avec eux, quel que soit le personnage joué.",
        "I ★ e ✕ messi durante una partita vengono salvati e ogni nuova partita inizia con essi, qualunque personaggio usi.",
        "As ★ e ✕ marcadas numa jornada ficam salvas, e toda jornada nova começa com elas, seja qual for o personagem.",
        "ラン中に付けた★と✕は保存され、どのキャラクターでも新しいランはその印で始まります。",
        "런 중에 설정한 ★와 ✕가 저장되며, 어떤 캐릭터로 하든 새 런은 그 표시로 시작합니다.",
        "冒险中设置的★和✕会被保存，无论使用哪个角色，每次新冒险都会带着这些标记开始。",
        "冒險中設定的★和✕會被儲存，無論使用哪個角色，每次新冒險都會帶著這些標記開始。",
        "تُحفظ علامات ★ و✕ التي تضعها أثناء الجولة، وتبدأ بها كل جولة جديدة أيًا كانت الشخصية التي تلعب بها.",
        "Bir serüvende koyduğun ★ ve ✕ işaretleri kaydedilir ve hangi karakterle oynarsan oyna her yeni serüven onlarla başlar.",
        "★ dan ✕ yang kamu pasang selama Run disimpan, dan setiap Run baru dimulai dengannya, karakter apa pun yang kamu mainkan.",
    ),
    "Every new run starts with these marks. You can still change them during the run.": (
        "Jeder neue Durchlauf beginnt mit diesen Markierungen. Du kannst sie im Durchlauf weiter ändern.",
        "Cada partida nueva empieza con estas marcas. Puedes cambiarlas durante la partida.",
        "Chaque nouvelle partie commence avec ces marques. Vous pouvez toujours les changer en cours de partie.",
        "Ogni nuova partita inizia con questi segni. Puoi comunque cambiarli durante la partita.",
        "Toda jornada nova começa com estas marcas. Você ainda pode mudá-las durante a jornada.",
        "新しいランはすべてこの印で始まります。ラン中にも変更できます。",
        "모든 새 런은 이 표시로 시작합니다. 런 중에도 바꿀 수 있습니다.",
        "每次新冒险都会带着这些标记开始。冒险中仍可修改。",
        "每次新冒險都會帶著這些標記開始。冒險中仍可修改。",
        "كل جولة جديدة تبدأ بهذه العلامات. لا يزال بإمكانك تغييرها أثناء التشغيل.",
        "Her yeni serüven bu işaretlerle başlar. Serüven sırasında bunları yine değiştirebilirsin.",
        "Setiap Run baru dimulai dengan tanda-tanda ini. Kamu tetap dapat mengubahnya selama Run.",
    ),
    "Every character": (
        "Alle Charaktere",
        "Todos los personajes",
        "Tous les personnages",
        "Tutti i personaggi",
        "Todos os personagens",
        "全キャラクター",
        "모든 캐릭터",
        "所有角色",
        "所有角色",
        "كل الشخصيات",
        "Tüm karakterler",
        "Semua karakter",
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
