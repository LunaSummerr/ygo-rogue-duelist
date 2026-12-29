"""Dec 27 (b): the line with Name Changer's or DNA Rewrite's choice (feedback-ui.js relicChoiceMarkup) and the star of a pack
that is every character's favourite (pack-favourites.js), in all 12 languages.

After this, run tools/i18n/build_bundles.py (the release build does). Re-running changes nothing.
usage: add_dec27b_terms.py"""

from add_dec27_trap_set_terms import add_terms

CTX = "Dec 27 (b), relic choice line and favourite pack of every character"
# English: (de, es, fr, it, pt, ja, ko, zh, zh-tw, ar, tr, id)
TERMS = {
    "Your choice: {0}": (
        "Deine Wahl: {0}",
        "Tu elección: {0}",
        "Votre choix : {0}",
        "La tua scelta: {0}",
        "Sua escolha: {0}",
        "あなたの選択：{0}",
        "선택한 항목: {0}",
        "你的选择：{0}",
        "你的選擇：{0}",
        "اختيارك: {0}",
        "Seçimin: {0}",
        "Pilihanmu: {0}",
    ),
    "Favourite pack of every character": (
        "Lieblingspack aller Charaktere",
        "Sobre favorito de todos los personajes",
        "Booster favori de tous les personnages",
        "Busta preferita di tutti i personaggi",
        "Pacote favorito de todos os personagens",
        "全キャラクターのお気に入りパック",
        "모든 캐릭터의 즐겨찾는 팩",
        "所有角色收藏的卡包",
        "所有角色收藏的卡包",
        "الحزمة المفضلة لكل الشخصيات",
        "Tüm karakterlerin favori paketi",
        "Pack favorit semua karakter",
    ),
}

if __name__ == "__main__":
    add_terms(TERMS, CTX)
