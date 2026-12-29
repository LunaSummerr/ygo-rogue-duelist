// First letters of card names for the letter bar of Collection › Cards (user, 2026-12-25). Names are the ones on
// screen, so every language gets its own letters: A-Z, Korean consonants, Japanese kana rows, Chinese by pinyin.
import { currentLanguage, currentLocale, localCardText } from "../core/i18n.js";

// Names that start with a digit or a sign, Latin names among other scripts, and Japanese names that start with a kanji.
const OTHER = "#",
  LATIN = "A–Z",
  KANJI = "漢";
const OWN_SCRIPT = ["ja", "ko", "zh", "zh-tw", "ar"];
// The kana that opens each row (the small one comes first in Unicode), and the row's name.
const KANA_STARTS = "ァカサタナハマャラヮ",
  KANA_ROWS = "アカサタナハマヤラワ";
const HIRAGANA_TO_KATAKANA = 0x60;
// Leading consonants in Unicode's order from U+1100; the doubled ones count as their simple one.
const FIRST_CONSONANT = 0x1100,
  CONSONANTS = "ㄱㄱㄴㄷㄷㄹㅁㅂㅂㅅㅅㅇㅈㅈㅊㅋㅌㅍㅎ";
// The first character of each pinyin letter in a pinyin sort; no syllable starts with I, U or V.
const PINYIN_LOCALE = "zh-Hans",
  PINYIN_STARTS = "阿八嚓哒妸发旮哈讥咔垃妈拏噢妑七呥扨它穵夕丫帀",
  PINYIN_LETTERS = "ABCDEFGHJKLMNOPQRSTWXYZ";

const isChinese = (language) => language.startsWith("zh");
const pinyinOrder = new Intl.Collator(PINYIN_LOCALE);
// Index of the last entry of `starts` that does not come after the character.
const rowOf = (starts, before) => [...starts].findLastIndex(before);

function kanaRow(character) {
  const code = character.codePointAt(0),
    katakana = String.fromCodePoint(
      /\p{Script=Hiragana}/u.test(character)
        ? code + HIRAGANA_TO_KATAKANA
        : code,
    );
  return KANA_ROWS[rowOf(KANA_STARTS, (start) => start <= katakana)] || OTHER;
}
const pinyinLetter = (character) =>
  PINYIN_LETTERS[
    rowOf(PINYIN_STARTS, (start) => pinyinOrder.compare(start, character) <= 0)
  ] || OTHER;

// The letter a name is filed under.
export function letterOf(name, language = "en") {
  // NFKD splits accents, voiced kana and Korean syllables off their base letter.
  const first = [...String(name).normalize("NFKD")][0] || "",
    letter = first.toUpperCase();
  if (/[A-Z]/.test(letter))
    return OWN_SCRIPT.includes(language) ? LATIN : letter;
  if (/\p{Script=Hangul}/u.test(first))
    return CONSONANTS[first.codePointAt(0) - FIRST_CONSONANT] || OTHER;
  if (/\p{Script=Hiragana}|\p{Script=Katakana}/u.test(first))
    return kanaRow(first);
  if (/\p{Script=Han}/u.test(first))
    return isChinese(language) ? pinyinLetter(first) : KANJI;
  return /\p{L}/u.test(first) ? letter : OTHER;
}

// The name a card shows in the language in use.
const shownName = (card) => localCardText(card)?.name || card.name;

let cache = null;
// Every card's shown name, place in name order and letter: {name, rank, letter}, each a Map by card id. Sorted once
// per card list and language, so a redraw of the Collection only compares numbers.
export function nameOrder(cards) {
  const language = currentLanguage();
  if (cache?.cards === cards && cache.language === language) return cache;
  const collator = new Intl.Collator(
      isChinese(language) ? PINYIN_LOCALE : currentLocale(),
    ),
    names = cards
      .map((card) => ({ id: card.id, name: shownName(card) }))
      .sort((a, b) => collator.compare(a.name, b.name));
  cache = {
    cards,
    language,
    name: new Map(names.map(({ id, name }) => [id, name])),
    rank: new Map(names.map(({ id }, index) => [id, index])),
    letter: new Map(
      names.map(({ id, name }) => [id, letterOf(name, language)]),
    ),
  };
  return cache;
}

// The letters that have cards among these rows, in name order.
export const lettersOf = (rows, { rank, letter }) => [
  ...new Set(
    [...rows]
      .sort((a, b) => rank.get(a.id) - rank.get(b.id))
      .map((row) => letter.get(row.id)),
  ),
];
