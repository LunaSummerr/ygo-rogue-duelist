// ATK a Fusion Monster gives itself once it is on the field. Its printed ATK alone kept it in the Extra Deck: Dark Paladin
// (2900) waited three turns under a 3500 ATK Dragon although three Dragons made it 4400 (flag c3e6bf6a, Dec 28).
const GAIN_PER_DRAGON = 500;

/**
 * The ATK the Fusion Monster called `fusionName` gains from the Dragons it counts.
 * own, enemy: the face-up monsters on each side; graves: the cards in both GYs; isDragon(card): its Type is Dragon.
 */
export function fusionGain(fusionName, { own, enemy, graves, isDragon }) {
  const dragons = (list) => list.filter(isDragon).length;
  if (fusionName === "Dark Paladin")
    return GAIN_PER_DRAGON * dragons([...own, ...enemy, ...graves]);
  if (fusionName === "Dragon Master Knight")
    return GAIN_PER_DRAGON * dragons(own);
  return 0;
}
