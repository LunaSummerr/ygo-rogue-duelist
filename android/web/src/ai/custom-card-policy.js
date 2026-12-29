// CPU rule for the custom card Ancient Treasure (190000050, "Receive 50 Coins", a Spell). Used by smart_policy.js
// (activationValue). Tested by tools/test_ancient_treasure.mjs. COIN_HINT is not used by any module at present.
export const CARD = 190000050,
  COIN_HINT = 1900000050;
const FACE_UP = 5; // POS_FACEUP_ATTACK (1) | POS_FACEUP_DEFENSE (4)
const COUNTER_TYPE_MASK = 0xfff; // counter id without the engine's flag bits
const SPELL_COUNTER = 1; // counter type 0x1
const FULL_SPELL_COUNTERS = 3; // Royal Magical Library and the Skilled Magicians use 3 Spell Counters
const BABEL_READY_COUNTERS = 3; // a Spell then puts the 4th counter on Tower of Babel: 3000 damage
const CURSE_OF_DARKNESS_BURN = 1000;
const TOWER_OF_BABEL_BURN = 3000;
const PLAY_VALUE = 60;
// The ids of randomized cards (isRandomId in random-cards.js); their text says all they do.
const FIRST_RANDOMIZED_ID = 196000000;
const LAST_RANDOMIZED_ID = 198999999;
// Texts that cost something or help the opponent: not a plain draw.
const DRAW_DRAWBACK =
  /discard|pay |tribute|banish|each player|your opponent draws|both players|skip|lose/i;
// Score of activating a card that only draws.
export const PLAIN_DRAW_VALUE = 88;
// How many cards a randomized card's text draws for us with nothing to pay, or null when it is not such a card. `held` is
// our hand without the card itself.
export function plainDraws(code, text, held) {
  if (code < FIRST_RANDOMIZED_ID || code > LAST_RANDOMIZED_ID) return null;
  if (DRAW_DRAWBACK.test(text)) return null;
  const until = /\bdraw until you have (\d+) cards in your hand/i.exec(text);
  if (until) return Number(until[1]) - held;
  const cards = /(?:^|[:;.] )draw (\d+) cards?\b/i.exec(text);
  return cards ? Number(cards[1]) : null;
}
// How much the CPU wants to play Ancient Treasure: -1 = do not, 60 = play it. `engine` is the policy's engine view, `seat`
// the CPU's seat, `L` the LOCATION_* constants. It plays only when one of its face-up cards pays off for a Spell activation
// (Spell Counter users, burn on Spell, Spell Absorption) and nothing negates Spells or kills it.
export function coinSpellValue(engine, seat, L) {
  const zone = (side, location) => engine.query(side, location).filter(Boolean);
  const own = [...zone(seat, L.MZONE), ...zone(seat, L.SZONE)];
  // Face-up and not negated.
  const enabled = (card) => card.position & FACE_UP && !card.is_disabled;
  // Number of Spell Counters (counter type 0x1) on the card, whether the engine reports a list or a map.
  const counters = (card) => {
    const raw = card.counters || {};
    return Array.isArray(raw)
      ? raw
          .filter(
            (counter) => (counter.type & COUNTER_TYPE_MASK) === SPELL_COUNTER,
          )
          .reduce((total, counter) => total + counter.count, 0)
      : Number(raw[SPELL_COUNTER] || 0);
  };
  const relics = engine.aiModifiers?.activeRelics?.[seat] || [];
  const benefits = own.some((card) => {
    if (!enabled(card)) return false;
    const name = engine.name(card.code);
    if (card.location === L.MZONE && relics.includes("cursed_iron_silence"))
      return false;
    if (name === "Royal Magical Library")
      return (
        counters(card) < FULL_SPELL_COUNTERS && zone(seat, L.DECK).length > 0
      );
    if (name === "Skilled Dark Magician" || name === "Skilled White Magician")
      return (
        counters(card) < FULL_SPELL_COUNTERS &&
        [L.HAND, L.DECK, L.GRAVE].some((location) =>
          zone(seat, location).some(
            (other) =>
              engine.name(other.code) ===
              (name === "Skilled Dark Magician"
                ? "Dark Magician"
                : "Buster Blader"),
          ),
        )
      );
    if (
      [
        "Magical Marionette",
        "Blast Magician",
        "Legendary Flame Lord",
        "Mythical Beast Cerberus",
        "Des Volstgalph",
        "Rapid-Fire Magician",
      ].includes(name)
    )
      return true;
    return (
      name === "Spell Absorption" && !relics.includes("cursed_zombies_bargain")
    );
  });
  if (!benefits) return -1;
  const field = [
    ...own,
    ...zone(1 - seat, L.MZONE),
    ...zone(1 - seat, L.SZONE),
  ].filter(enabled);
  // Do not spend a card into blanket negation or obvious self-lethal burn.
  if (
    field.some((card) =>
      [
        "Imperial Order",
        "Spell Canceller",
        "Horus the Black Flame Dragon LV8",
      ].includes(engine.name(card.code)),
    )
  )
    return -1;
  const burn = field.reduce(
    (total, card) =>
      total +
      (engine.name(card.code) === "Curse of Darkness"
        ? CURSE_OF_DARKNESS_BURN
        : engine.name(card.code) === "Tower of Babel" &&
            counters(card) >= BABEL_READY_COUNTERS
          ? TOWER_OF_BABEL_BURN
          : 0),
    0,
  );
  return burn >= engine.lp[seat] ? -1 : PLAY_VALUE;
}
