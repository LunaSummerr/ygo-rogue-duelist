// The few cards that tell one deck from another, for the deck tiles of Saved decks (deck-slots.js) and Collection ›
// My decks (collection-decks.js). User, 2026-12-25.
import { forcedUltra } from "../packs/ultra-rarity.js";

const TYPE_MONSTER = 1; // EDOPro card type bit
// Extra ATK a monster counts for when it has the Type most of the deck's monsters have, so a Warrior deck shows its
// Warriors before one borrowed large monster.
const MAIN_TYPE_BONUS = 700;

const isMonster = (card) => !!(Number(card?.data?.type) & TYPE_MONSTER);

// The Type (race bits) most monsters of the deck have.
function mainType(monsters) {
  const counts = new Map();
  for (const card of monsters)
    counts.set(card.data.race, (counts.get(card.data.race) || 0) + 1);
  let best;
  for (const [race, count] of counts)
    if (best === undefined || count > counts.get(best)) best = race;
  return best;
}

// Up to `count` different card ids of a deck: its strongest monsters of its own Type first, then one Spell/Trap (an
// Ultra one if there is any). A deck short of monsters or of Spells/Traps gets more of the other. lookup(id) gives a card.
export function keyCards(ids, lookup, count) {
  const cards = ids.map(lookup).filter(Boolean),
    type = mainType(cards.filter(isMonster)),
    different = [...new Map(cards.map((card) => [card.id, card])).values()];
  const strength = (card) =>
    Math.max(0, Number(card.data.attack) || 0) +
    (card.data.race === type ? MAIN_TYPE_BONUS : 0);
  const monsters = different
      .filter(isMonster)
      .sort((a, b) => strength(b) - strength(a)),
    others = different
      .filter((card) => !isMonster(card))
      .sort((a, b) => forcedUltra.has(b.id) - forcedUltra.has(a.id));
  const spells = Math.min(others.length, Math.max(1, count - monsters.length));
  return [...monsters.slice(0, count - spells), ...others.slice(0, spells)].map(
    (card) => card.id,
  );
}
